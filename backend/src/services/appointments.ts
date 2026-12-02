// Yozuvlar: yaratish, status o'tishlari, DTO. Qoidalar: docs/03-QUEUE-BOOKING.md
import type { Appointment, AppointmentStatus } from '@as/shared';
import { db, tx, type Db } from '../db.ts';
import { bad, conflict, forbidden, notFound } from '../errors.ts';
import { MIN } from '../domain/schedule.ts';
import { localDate } from '../domain/tz.ts';
import { etaFor, loadSched } from './schedule.ts';
import { fmtDateTime, fmtTime, notifyUser, publish, publishQueue } from './notify.ts';

const SELECT = `
  select a.*, s.display_name as staff_name, s.avatar_url as staff_avatar, s.user_id as staff_user_id,
    b.name as business_name, b.address as business_address, b.phone as business_phone, b.lat, b.lng, b.timezone,
    u.name as client_name, u.phone as client_phone,
    coalesce((select json_agg(json_build_object('name', x.name, 'price', x.price, 'durationMin', x.duration_min) order by x.id)
              from appointment_services x where x.appointment_id = a.id), '[]'::json) as services,
    exists(select 1 from reviews r where r.appointment_id = a.id) as has_review
  from appointments a
  join staff_members s on s.id = a.staff_id
  join businesses b on b.id = a.business_id
  left join users u on u.id = a.client_user_id`;

export type ApptRow = Record<string, any>;

export async function getRow(d: Db, id: string): Promise<ApptRow> {
  const row = await d.one(`${SELECT} where a.id = $1`, [id]);
  if (!row) throw notFound('Yozuv topilmadi');
  return row;
}

export async function queryRows(d: Db, where: string, params: unknown[], tail = 'order by a.scheduled_start'): Promise<ApptRow[]> {
  return d.q(`${SELECT} where ${where} ${tail}`, params);
}

export const isActive = (s: string) => s === 'pending' || s === 'confirmed' || s === 'in_progress';
export const clientLabel = (r: ApptRow) => r.client_name || r.guest_name || 'Mijoz';

/** Satrlarni DTO ga aylantiradi; faol yozuvlarga jonli taxmin va "oldinda nechta" qo'shiladi */
export async function toDtos(d: Db, rows: ApptRow[], opts: { forBusiness?: boolean } = {}): Promise<Appointment[]> {
  const now = Date.now();
  const activeStaff = [...new Set(rows.filter((r) => isActive(r.status)).map((r) => r.staff_id as string))];
  const scheds = await loadSched(d, activeStaff, now - 12 * 60 * MIN, now + 36 * 60 * MIN);
  const etaByStaff = new Map(activeStaff.map((id) => [id, scheds.get(id) ? etaFor(scheds.get(id)!, now) : []]));

  let noShows = new Map<string, number>();
  if (opts.forBusiness) {
    const ids = [...new Set(rows.map((r) => r.client_user_id).filter(Boolean))];
    if (ids.length) {
      const rs = await d.q(`select client_user_id, count(*)::int n from appointments
        where client_user_id = any($1) and status = 'no_show' and scheduled_start > now() - interval '60 days' group by 1`, [ids]);
      noShows = new Map(rs.map((x) => [x.client_user_id, x.n]));
    }
  }

  return rows.map((r) => {
    let estimatedStart: string | null = null; let aheadCount: number | null = null;
    if (isActive(r.status)) {
      const eta = etaByStaff.get(r.staff_id) ?? [];
      const mine = eta.find((e) => e.id === r.id);
      if (mine) {
        estimatedStart = new Date(mine.estimatedStart).toISOString();
        const today = localDate(now, r.timezone) === localDate(Date.parse(r.scheduled_start), r.timezone);
        if (today && r.status !== 'in_progress') aheadCount = eta.filter((e) => e.id !== r.id && e.estimatedStart < mine.estimatedStart).length;
      } else estimatedStart = r.scheduled_start;
    }
    const dto: Appointment = {
      id: r.id, status: r.status, source: r.source,
      staffId: r.staff_id, staffName: r.staff_name, staffAvatarUrl: r.staff_avatar,
      businessId: r.business_id, businessName: r.business_name, businessAddress: r.business_address, businessPhone: r.business_phone,
      lat: r.lat, lng: r.lng,
      scheduledStart: r.scheduled_start, scheduledEnd: r.scheduled_end, estimatedStart,
      actualStart: r.actual_start, actualEnd: r.actual_end, arrivedAt: r.arrived_at,
      services: r.services, totalPrice: r.total_price, totalDurationMin: r.total_duration_min,
      finalAmount: r.final_amount, paymentMethod: r.payment_method, clientNote: r.client_note,
      attendance: r.attendance, aheadCount, cancelReason: r.cancel_reason, hasReview: r.has_review, createdAt: r.created_at,
    };
    if (opts.forBusiness) {
      dto.clientName = clientLabel(r);
      dto.clientPhone = r.client_phone ?? r.guest_phone ?? null;
      dto.clientNoShows = r.client_user_id ? noShows.get(r.client_user_id) ?? 0 : 0;
    }
    return dto;
  });
}

export async function toDto(d: Db, row: ApptRow, opts: { forBusiness?: boolean } = {}) {
  return (await toDtos(d, [row], opts))[0];
}

export interface NewAppt {
  businessId: string; staffId: string; clientUserId: string | null;
  guestName?: string; guestPhone?: string | null;
  source: 'client_app' | 'staff_walk_in' | 'staff_manual';
  status: 'pending' | 'confirmed' | 'in_progress';
  start: number; durationMin: number; totalPrice: number;
  items: { serviceId: string | null; name: string; price: number; durationMin: number }[];
  note?: string; createdBy: string; idempotencyKey?: string | null;
  arrived?: boolean;
  /** Keyingi yozuvga tegmasligi uchun qisqartirilgan reja tugashi (docs/03, 12-bolim) */
  scheduledEnd?: number;
}

/** Yozuvni bazaga qo'shadi. Vaqt kesishsa PostgreSQL constraint SLOT_TAKEN xatosini beradi. */
export async function insertAppointment(n: NewAppt): Promise<string> {
  if (n.idempotencyKey) {
    const ex = await db.one(`select id from appointments where created_by = $1 and idempotency_key = $2`, [n.createdBy, n.idempotencyKey]);
    if (ex) return ex.id;
  }
  try {
    return await tx(async (d) => {
      const now = new Date();
      const row = await d.one(
        `insert into appointments (business_id, staff_id, client_user_id, guest_name, guest_phone, source, status,
           scheduled_start, scheduled_end, actual_start, arrived_at, total_price, total_duration_min, client_note, created_by, idempotency_key)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) returning id`,
        [n.businessId, n.staffId, n.clientUserId, n.guestName ?? '', n.guestPhone ?? null, n.source, n.status,
          new Date(n.start), new Date(n.scheduledEnd ?? n.start + n.durationMin * MIN),
          n.status === 'in_progress' ? now : null, n.arrived ? now : null,
          n.totalPrice, n.durationMin, n.note ?? '', n.createdBy, n.idempotencyKey ?? null]);
      for (const it of n.items) {
        await d.q(`insert into appointment_services (appointment_id, service_id, name, price, duration_min) values ($1,$2,$3,$4,$5)`,
          [row.id, it.serviceId, it.name, it.price, it.durationMin]);
      }
      await d.q(`insert into appointment_events (appointment_id, type, to_status, actor_id, actor_role, payload) values ($1,'created',$2,$3,$4,$5)`,
        [row.id, n.status, n.createdBy, n.source === 'client_app' ? 'client' : 'staff', JSON.stringify({ source: n.source })]);
      return row.id as string;
    });
  } catch (e: any) {
    throw mapDbError(e);
  }
}

export function mapDbError(e: any): Error {
  if (e?.code === '23P01') return conflict('SLOT_TAKEN', 'Bu vaqt band. Boshqa vaqt tanlang.');
  if (e?.code === '23505' && String(e.constraint).includes('one_in_progress')) return conflict('ALREADY_IN_PROGRESS', 'Avval joriy mijozni tugating.');
  return e;
}

/** Status o'zgarishini tekshirib bajaradi va jurnalga yozadi */
export async function transition(
  d: Db, row: ApptRow, to: AppointmentStatus, allowedFrom: AppointmentStatus[],
  actor: { id: string | null; role: 'client' | 'staff' | 'system' | 'admin' },
  set: Record<string, unknown> = {},
) {
  if (!allowedFrom.includes(row.status)) throw conflict('BAD_STATUS', 'Yozuv holati bu amalga mos emas. Sahifani yangilang.');
  const cols = Object.keys(set);
  const sql = `update appointments set status = $2${cols.map((c, i) => `, ${c} = $${i + 4}`).join('')} where id = $1 and status = $3`;
  try {
    await d.q(sql, [row.id, to, row.status, ...cols.map((c) => set[c])]);
  } catch (e) { throw mapDbError(e); }
  await d.q(`insert into appointment_events (appointment_id, type, from_status, to_status, actor_id, actor_role, payload) values ($1,'status_changed',$2,$3,$4,$5,$6)`,
    [row.id, row.status, to, actor.id, actor.role, JSON.stringify(set)]);
}

export function announce(row: ApptRow) {
  publishQueue(row.staff_id);
  if (row.client_user_id) publish(`user:${row.client_user_id}`, { type: 'appointment', appointmentId: row.id });
  publish(`user:${row.staff_user_id}`, { type: 'appointment', appointmentId: row.id });
}

export const msgParams = (r: ApptRow) => ({
  name: clientLabel(r), staff: r.staff_name, time: fmtDateTime(r.scheduled_start, r.timezone),
  services: (r.services as { name: string }[]).map((s) => s.name).join(', '),
});

// ---- Mijoz va tizim uchun umumiy amallar

export async function cancelByClient(row: ApptRow, userId: string, viaAttendance = false) {
  if (row.client_user_id !== userId) throw forbidden();
  await transition(db, row, 'cancelled_by_client', ['pending', 'confirmed'], { id: userId, role: 'client' },
    viaAttendance ? { attendance: 'no' } : {});
  await notifyUser(db, row.staff_user_id, viaAttendance ? 'attendance_no' : 'cancelled_by_client', msgParams(row), { appointmentId: row.id });
  announce(row);
}

export async function touchStaff(staffId: string) {
  await db.q(`update staff_members set last_activity_at = now() where id = $1`, [staffId]);
}

export async function recalcRating(d: Db, staffId: string, businessId: string) {
  await d.q(`update staff_members s set
      rating_avg = coalesce((select round(avg(rating)::numeric, 2) from reviews where staff_id = s.id and status = 'published'), 0),
      rating_count = (select count(*) from reviews where staff_id = s.id and status = 'published') where s.id = $1`, [staffId]);
  await d.q(`update businesses b set
      rating_avg = coalesce((select round(avg(rating)::numeric, 2) from reviews where business_id = b.id and status = 'published'), 0),
      rating_count = (select count(*) from reviews where business_id = b.id and status = 'published') where b.id = $1`, [businessId]);
}

export { fmtTime, bad };
