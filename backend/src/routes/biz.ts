import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { BizDay, BusinessSelf, Membership, RentRow, Report, StaffSelf, TeamMember, TimeOff } from '@as/shared';
import { db, tx, type Db } from '../db.ts';
import { bad, conflict, forbidden, notFound } from '../errors.ts';
import { findMember, normalizePhone, requireMember, requireOwner, requireUser, type MemberRow } from '../auth.ts';
import { MIN } from '../domain/schedule.ts';
import { addDays, isDate, localDate, localMidnight } from '../domain/tz.ts';
import { computeLive, findNearest, loadOne, slotsFor } from '../services/schedule.ts';
import {
  announce, getRow, insertAppointment, mapDbError, msgParams, queryRows, toDto, toDtos, touchStaff, transition, type ApptRow,
} from '../services/appointments.ts';
import { fmtDateTime, notifyUser, publishQueue } from '../services/notify.ts';
import { pickServices, REVIEW_SELECT, reviewDto } from './client.ts';

const uuid = z.string().uuid();
const idParam = (req: FastifyRequest) => z.object({ id: uuid }).parse(req.params).id;
const DAY = 24 * 60 * MIN;

const staffSelf = (m: MemberRow): StaffSelf => ({
  id: m.id, role: m.role, providesServices: m.provides_services, displayName: m.display_name, bio: m.bio,
  avatarUrl: m.avatar_url, experienceYears: m.experience_years, status: m.status as StaffSelf['status'],
  rentAmount: m.rent_amount, ratingAvg: m.rating_avg, ratingCount: m.rating_count,
  slotStepMin: m.slot_step_min, bufferMin: m.buffer_min, maxAdvanceDays: m.max_advance_days,
  autoConfirm: m.auto_confirm, acceptsOnline: m.accepts_online, autoNoShow: m.auto_no_show,
});
export const businessSelf = (b: any): BusinessSelf => ({
  id: b.id, name: b.name, description: b.description, phone: b.phone, address: b.address, landmark: b.landmark,
  lat: b.lat, lng: b.lng, coverUrl: b.cover_url, photos: b.photos, status: b.status,
  rejectionReason: b.rejection_reason, financeMode: b.finance_mode,
});

async function membership(userId: string): Promise<Membership | null> {
  const m = await findMember(userId);
  if (!m) return null;
  const b = await db.one(`select * from businesses where id = $1`, [m.business_id]);
  return { staff: staffSelf(m), business: businessSelf(b) };
}

/** Yozuvni boshqarish huquqi: o'ziniki yoki (ega + umumiy moliya rejimi) */
async function ownRow(member: MemberRow, id: string): Promise<ApptRow> {
  const row = await getRow(db, id);
  const ok = row.staff_id === member.id || (member.role === 'owner' && member.finance_mode === 'shared' && row.business_id === member.business_id);
  if (!ok) throw forbidden('Bu yozuv sizga tegishli emas');
  return row;
}

async function defaultHours(d: Db, staffId: string) {
  for (let wd = 1; wd <= 7; wd++) {
    await d.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,$2,$3,$4)`, [staffId, wd, 9 * 60, 21 * 60]);
  }
}
async function addTemplates(d: Db, staffId: string, templateIds: string[], locale: string) {
  if (!templateIds.length) return;
  await d.q(`insert into services (staff_id, name, price, duration_min, sort)
    select $1, case when $3 = 'ru' then name_ru else name_uz end, price, duration_min, sort from service_templates where id = any($2)`,
    [staffId, templateIds, locale]);
}

export async function bizRoutes(app: FastifyInstance) {
  app.get('/biz/me', async (req) => {
    const user = await requireUser(req);
    return { membership: await membership(user.id) };
  });

  app.get('/biz/templates', async (req) => {
    const user = await requireUser(req);
    const rows = await db.q(`select * from service_templates order by sort`);
    return rows.map((t) => ({ id: t.id, name: user.locale === 'ru' ? t.name_ru : t.name_uz, price: t.price, durationMin: t.duration_min }));
  });

  // ---- Onboarding
  app.post('/biz/businesses', async (req) => {
    const user = await requireUser(req);
    if (await findMember(user.id)) throw conflict('ALREADY_MEMBER', 'Siz allaqachon salonga ulangansiz');
    const b = z.object({
      name: z.string().trim().min(2).max(80), address: z.string().trim().min(3).max(200), landmark: z.string().trim().max(200).default(''),
      phone: z.string().default(''), description: z.string().trim().max(1000).default(''),
      lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
      financeMode: z.enum(['shared', 'rent', 'private']), displayName: z.string().trim().min(2).max(60),
      providesServices: z.boolean().default(true), templateIds: z.array(uuid).max(30).default([]),
    }).parse(req.body);
    const phone = normalizePhone(b.phone) ?? user.phone;
    await tx(async (d) => {
      const biz = await d.one(`insert into businesses (name, description, phone, address, landmark, lat, lng, finance_mode, created_by)
        values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`, [b.name, b.description, phone, b.address, b.landmark, b.lat, b.lng, b.financeMode, user.id]);
      const s = await d.one(`insert into staff_members (user_id, business_id, role, provides_services, display_name) values ($1,$2,'owner',$3,$4) returning id`,
        [user.id, biz.id, b.providesServices, b.displayName]);
      await defaultHours(d, s.id);
      await addTemplates(d, s.id, b.templateIds, user.locale);
      if (!user.name) await d.q(`update users set name = $2 where id = $1`, [user.id, b.displayName]);
    });
    return { membership: await membership(user.id) };
  });

  app.post('/biz/join', async (req) => {
    const user = await requireUser(req);
    if (await findMember(user.id)) throw conflict('ALREADY_MEMBER', 'Siz allaqachon salonga ulangansiz');
    const b = z.object({ code: z.string().trim().min(4).max(12), displayName: z.string().trim().min(2).max(60), templateIds: z.array(uuid).max(30).default([]) }).parse(req.body);
    const inv = await db.one(`select * from staff_invites where code = $1 and used_at is null and expires_at > now()`, [b.code.toUpperCase()]);
    if (!inv) throw bad('BAD_INVITE', 'Taklif kodi noto\'g\'ri yoki muddati tugagan');
    await tx(async (d) => {
      // Avval chiqarilgan usta qayta qo'shilsa — eski yozuv tiklanadi
      const old = await d.one(`select id from staff_members where user_id = $1 and business_id = $2`, [user.id, inv.business_id]);
      let staffId: string;
      if (old) {
        staffId = old.id;
        await d.q(`update staff_members set status = 'active', display_name = $2 where id = $1`, [staffId, b.displayName]);
      } else {
        staffId = (await d.one(`insert into staff_members (user_id, business_id, role, display_name) values ($1,$2,'staff',$3) returning id`, [user.id, inv.business_id, b.displayName])).id;
        await defaultHours(d, staffId);
        await addTemplates(d, staffId, b.templateIds, user.locale);
      }
      await d.q(`update staff_invites set used_by = $2, used_at = now() where id = $1`, [inv.id, user.id]);
      if (!user.name) await d.q(`update users set name = $2 where id = $1`, [user.id, b.displayName]);
      await notifyUser(d, inv.created_by, 'staff_joined', { name: b.displayName });
    });
    return { membership: await membership(user.id) };
  });

  // ---- Salon (ega)
  app.patch('/biz/business', async (req) => {
    const { user, member } = await requireOwner(req);
    const b = z.object({
      name: z.string().trim().min(2).max(80), description: z.string().trim().max(1000), phone: z.string(),
      address: z.string().trim().min(3).max(200), landmark: z.string().trim().max(200),
      lat: z.number(), lng: z.number(), coverUrl: z.string().max(300).nullable(), photos: z.array(z.string().max(300)).max(12),
      financeMode: z.enum(['shared', 'rent', 'private']),
    }).partial().parse(req.body);
    const cur = await db.one(`select * from businesses where id = $1`, [member.business_id]);
    const phone = b.phone !== undefined ? normalizePhone(b.phone) ?? cur.phone : cur.phone;
    await db.q(`update businesses set name=$2, description=$3, phone=$4, address=$5, landmark=$6, lat=$7, lng=$8, cover_url=$9, photos=$10, finance_mode=$11,
        status = case when status = 'rejected' then 'pending_review' else status end,
        rejection_reason = case when status = 'rejected' then null else rejection_reason end where id=$1`,
      [cur.id, b.name ?? cur.name, b.description ?? cur.description, phone, b.address ?? cur.address, b.landmark ?? cur.landmark,
        b.lat ?? cur.lat, b.lng ?? cur.lng, b.coverUrl === undefined ? cur.cover_url : b.coverUrl,
        JSON.stringify(b.photos ?? cur.photos), b.financeMode ?? cur.finance_mode]);
    return { membership: await membership(user.id) };
  });

  // ---- Usta profili va bron sozlamalari
  app.patch('/biz/profile', async (req) => {
    const { user, member } = await requireMember(req);
    const b = z.object({
      displayName: z.string().trim().min(2).max(60), bio: z.string().trim().max(500), avatarUrl: z.string().max(300).nullable(),
      experienceYears: z.number().int().min(0).max(70).nullable(), providesServices: z.boolean(),
      slotStepMin: z.number().int().min(5).max(240), bufferMin: z.number().int().min(0).max(60), maxAdvanceDays: z.number().int().min(0).max(90),
      autoConfirm: z.boolean(), acceptsOnline: z.boolean(), autoNoShow: z.boolean(),
    }).partial().parse(req.body);
    await db.q(`update staff_members set display_name=$2, bio=$3, avatar_url=$4, experience_years=$5, provides_services=$6,
        slot_step_min=$7, buffer_min=$8, max_advance_days=$9, auto_confirm=$10, accepts_online=$11, auto_no_show=$12, last_activity_at=now() where id=$1`,
      [member.id, b.displayName ?? member.display_name, b.bio ?? member.bio, b.avatarUrl === undefined ? member.avatar_url : b.avatarUrl,
        b.experienceYears === undefined ? member.experience_years : b.experienceYears, b.providesServices ?? member.provides_services,
        b.slotStepMin ?? member.slot_step_min, b.bufferMin ?? member.buffer_min, b.maxAdvanceDays ?? member.max_advance_days,
        b.autoConfirm ?? member.auto_confirm, b.acceptsOnline ?? member.accepts_online, b.autoNoShow ?? member.auto_no_show]);
    publishQueue(member.id);
    return { membership: await membership(user.id) };
  });

  // ---- Xizmatlar
  const svcDto = (s: any) => ({ id: s.id, name: s.name, price: s.price, durationMin: s.duration_min, isActive: s.is_active, sort: s.sort });
  const svcBody = z.object({ name: z.string().trim().min(1).max(80), price: z.number().int().min(0).max(100_000_000), durationMin: z.number().int().min(5).max(600), isActive: z.boolean().default(true) });
  app.get('/biz/services', async (req) => {
    const { member } = await requireMember(req);
    return (await db.q(`select * from services where staff_id = $1 order by sort, created_at`, [member.id])).map(svcDto);
  });
  app.post('/biz/services', async (req) => {
    const { member } = await requireMember(req);
    const b = svcBody.parse(req.body);
    const s = await db.one(`insert into services (staff_id, name, price, duration_min, is_active, sort)
      values ($1,$2,$3,$4,$5, (select coalesce(max(sort), 0) + 1 from services where staff_id = $1)) returning *`, [member.id, b.name, b.price, b.durationMin, b.isActive]);
    return svcDto(s);
  });
  app.patch('/biz/services/:id', async (req) => {
    const { member } = await requireMember(req);
    const b = svcBody.parse(req.body);
    const s = await db.one(`update services set name=$3, price=$4, duration_min=$5, is_active=$6 where id=$1 and staff_id=$2 returning *`,
      [idParam(req), member.id, b.name, b.price, b.durationMin, b.isActive]);
    if (!s) throw notFound();
    return svcDto(s);
  });
  app.delete('/biz/services/:id', async (req) => {
    const { member } = await requireMember(req);
    await db.q(`delete from services where id = $1 and staff_id = $2`, [idParam(req), member.id]);
    return { ok: true };
  });

  // ---- Ish jadvali
  app.get('/biz/hours', async (req) => {
    const { member } = await requireMember(req);
    return (await db.q(`select weekday, start_min, end_min from working_hours where staff_id = $1 order by weekday, start_min`, [member.id]))
      .map((h) => ({ weekday: h.weekday, startMin: h.start_min, endMin: h.end_min }));
  });
  app.put('/biz/hours', async (req) => {
    const { member } = await requireMember(req);
    const list = z.array(z.object({ weekday: z.number().int().min(1).max(7), startMin: z.number().int().min(0).max(1439), endMin: z.number().int().min(1).max(1560) })
      .refine((h) => h.endMin > h.startMin)).max(28).parse(req.body);
    await tx(async (d) => {
      await d.q(`delete from working_hours where staff_id = $1`, [member.id]);
      for (const h of list) await d.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,$2,$3,$4)`, [member.id, h.weekday, h.startMin, h.endMin]);
    });
    await touchStaff(member.id); publishQueue(member.id);
    return { ok: true };
  });

  // ---- Tanaffus, dam olish, vaqtni bloklash, "bugun tugatdim"
  app.post('/biz/time-off', async (req) => {
    const { member } = await requireMember(req);
    const b = z.object({
      kind: z.enum(['break', 'day_off', 'blocked', 'finished']), minutes: z.number().int().min(5).max(480).optional(),
      startsAt: z.string().optional(), endsAt: z.string().optional(), date: z.string().refine(isDate).optional(),
      note: z.string().max(120).default(''), force: z.boolean().default(false),
    }).parse(req.body);
    const now = Date.now(); const tz = member.timezone;
    let start: number, end: number;
    if (b.kind === 'break' && b.minutes) { start = now; end = now + b.minutes * MIN; }
    else if (b.kind === 'finished') { start = now; end = localMidnight(addDays(localDate(now, tz), 1), tz) + 5 * 60 * MIN; }
    else if (b.kind === 'day_off' && b.date) { start = localMidnight(b.date, tz); end = start + DAY; }
    else if (b.startsAt && b.endsAt) { start = Date.parse(b.startsAt); end = Date.parse(b.endsAt); }
    else throw bad('BAD_TIME_OFF', 'Vaqt oralig\'i ko\'rsatilmagan');
    if (!(end > start)) throw bad('BAD_TIME_OFF', 'Vaqt oralig\'i noto\'g\'ri');
    const clash = await db.q(`select id from appointments where staff_id = $1 and status in ('pending','confirmed')
      and scheduled_start < $3 and scheduled_end > $2`, [member.id, new Date(start), new Date(end)]);
    if (clash.length && !b.force) throw conflict('HAS_APPOINTMENTS', `Bu vaqtda ${clash.length} ta yozuv bor. Avval ularni ko'chiring yoki bekor qiling.`);
    const row = await db.one(`insert into time_off (staff_id, starts_at, ends_at, kind, note) values ($1,$2,$3,$4,$5) returning id`,
      [member.id, new Date(start), new Date(end), b.kind, b.note]);
    await touchStaff(member.id); publishQueue(member.id);
    return { id: row.id };
  });
  app.delete('/biz/time-off/:id', async (req) => {
    const { member } = await requireMember(req);
    // Davom etayotgan tanaffus hozir tugatiladi (tarix saqlanadi); endi boshlangan yoki kelajakdagisi o'chiriladi
    const id = idParam(req);
    await db.q(`delete from time_off where id = $1 and staff_id = $2 and starts_at > now() - interval '1 minute'`, [id, member.id]);
    await db.q(`update time_off set ends_at = now() where id = $1 and staff_id = $2 and ends_at > now()`, [id, member.id]);
    await touchStaff(member.id); publishQueue(member.id);
    return { ok: true };
  });

  // ---- Kun ko'rinishi
  app.get('/biz/day', async (req): Promise<BizDay> => {
    const { member } = await requireMember(req);
    const q = z.object({ date: z.string().refine(isDate).optional() }).parse(req.query);
    const now = Date.now(); const tz = member.timezone;
    const date = q.date ?? localDate(now, tz);
    const from = localMidnight(date, tz), to = from + DAY + 5 * 60 * MIN;
    const sched = (await loadOne(db, member.id, now - DAY, now + 3 * DAY))!;
    const rows = await queryRows(db, `a.staff_id = $1 and a.scheduled_start >= $2 and a.scheduled_start < $3`, [member.id, new Date(from), new Date(from + DAY)]);
    const off = await db.q(`select * from time_off where staff_id = $1 and ends_at > $2 and starts_at < $3 order by starts_at`, [member.id, new Date(from), new Date(to)]);
    await touchStaff(member.id);
    return {
      date, live: computeLive(sched, now), appointments: await toDtos(db, rows, { forBusiness: true }),
      timeOff: off.map((o): TimeOff => ({ id: o.id, startsAt: o.starts_at, endsAt: o.ends_at, kind: o.kind, note: o.note })),
      workingHours: sched.hours,
    };
  });

  app.get('/biz/slots', async (req) => {
    const { member } = await requireMember(req);
    const q = z.object({ date: z.string().refine(isDate), durationMin: z.coerce.number().int().min(5).max(600), excludeId: uuid.optional() }).parse(req.query);
    const now = Date.now();
    const sched = (await loadOne(db, member.id, now - DAY, now + 92 * DAY))!;
    return { slots: slotsFor(sched, q.date, q.durationMin, now, { leadMin: 0, excludeApptId: q.excludeId }).map((t) => new Date(t).toISOString()) };
  });

  // ---- Yozuv qo'shish (ko'chadan kirgan yoki qo'ng'iroq qilgan mijoz)
  app.post('/biz/appointments', async (req) => {
    const { user, member } = await requireMember(req);
    const b = z.object({
      serviceIds: z.array(uuid).max(6).default([]), durationMin: z.number().int().min(5).max(600).optional(),
      price: z.number().int().min(0).max(100_000_000).optional(), title: z.string().trim().max(80).optional(),
      start: z.string(), guestName: z.string().trim().max(60).default(''), guestPhone: z.string().optional(),
      squeeze: z.boolean().default(false),
    }).parse(req.body);

    let items: { serviceId: string | null; name: string; price: number; durationMin: number }[];
    if (b.serviceIds.length) items = (await pickServices(member.id, b.serviceIds)).items;
    else if (b.durationMin) items = [{ serviceId: null, name: b.title || 'Xizmat', price: b.price ?? 0, durationMin: b.durationMin }];
    else throw bad('NO_SERVICES', 'Xizmat tanlang yoki davomiylikni kiriting');
    // Maxsus holat: shu mijoz uchun davomiylik/narxni o'zgartirish
    const durationMin = b.durationMin ?? items.reduce((a, x) => a + x.durationMin, 0);
    const totalPrice = b.price ?? items.reduce((a, x) => a + x.price, 0);

    const now = Date.now();
    const sched = (await loadOne(db, member.id, now - DAY, now + 92 * DAY))!;
    let start: number; let status: 'confirmed' | 'in_progress' = 'confirmed'; let source: 'staff_walk_in' | 'staff_manual' = 'staff_walk_in';
    if (b.start === 'now') {
      if (sched.appts.some((a) => a.status === 'in_progress')) throw conflict('ALREADY_IN_PROGRESS', 'Avval joriy mijozni tugating');
      start = Math.floor(now / MIN) * MIN; status = 'in_progress';
    } else if (b.start === 'nearest') {
      // Ish vaqtidan tashqarida ham qo'shish mumkin: bo'sh joy topilmasa — oxirgi yozuvdan keyin
      const tail = sched.appts.filter((a) => a.end > now).map((a) => a.end);
      start = findNearest(sched, durationMin, now, 0, 1) ?? Math.ceil(Math.max(now, ...tail) / (5 * MIN)) * 5 * MIN;
    } else {
      start = Date.parse(b.start); source = 'staff_manual';
      if (Number.isNaN(start) || start < now - 10 * MIN) throw bad('BAD_START', 'Vaqt noto\'g\'ri yoki o\'tib ketgan');
    }

    // Keyingi yozuv bilan dumi kesishsa — ustaning roziligi bilan qisqartiriladi (docs/03, 12-bo'lim)
    let schedEnd = start + durationMin * MIN;
    const next = sched.appts.filter((a) => a.start > start).sort((x, y) => x.start - y.start)[0];
    if (next && next.start < schedEnd && !sched.appts.some((a) => a.start <= start && start < a.end)) {
      const lateMin = Math.round((schedEnd - next.start) / MIN);
      if (!b.squeeze) throw conflict('WOULD_OVERLAP', `Keyingi mijoz taxminan ${lateMin} daqiqa kechikadi. Baribir qo'shilsinmi?`);
      schedEnd = next.start;
    }

    const phone = b.guestPhone ? normalizePhone(b.guestPhone) : null;
    if (b.guestPhone && !phone) throw bad('BAD_PHONE', 'Telefon raqam noto\'g\'ri');
    const known = phone ? await db.one(`select id from users where phone = $1 and status = 'active'`, [phone]) : null;

    const id = await insertAppointment({
      businessId: member.business_id, staffId: member.id, clientUserId: known && known.id !== user.id ? known.id : null,
      guestName: b.guestName, guestPhone: phone, source, status, start, durationMin, totalPrice, items,
      createdBy: user.id, idempotencyKey: (req.headers['idempotency-key'] as string) || null,
      arrived: source === 'staff_walk_in', scheduledEnd: schedEnd,
    });
    const row = await getRow(db, id);
    if (row.client_user_id) await notifyUser(db, row.client_user_id, 'booking_confirmed', msgParams(row), { appointmentId: id });
    await touchStaff(member.id); announce(row);
    return toDto(db, row, { forBusiness: true });
  });

  // ---- Yozuv ustidagi amallar
  const act = (path: string, fn: (ctx: { req: FastifyRequest; member: MemberRow; userId: string; row: ApptRow }) => Promise<void>) =>
    app.post(`/biz/appointments/:id/${path}`, async (req) => {
      const { user, member } = await requireMember(req);
      const row = await ownRow(member, idParam(req));
      await fn({ req, member, userId: user.id, row });
      await touchStaff(row.staff_id);
      const fresh = await getRow(db, row.id);
      announce(fresh);
      return toDto(db, fresh, { forBusiness: true });
    });
  const staffActor = (id: string) => ({ id, role: 'staff' as const });

  act('confirm', async ({ row, userId }) => {
    await transition(db, row, 'confirmed', ['pending'], staffActor(userId));
    await notifyUser(db, row.client_user_id, 'booking_confirmed', msgParams(row), { appointmentId: row.id });
  });
  act('reject', async ({ row, userId }) => {
    await transition(db, row, 'rejected', ['pending'], staffActor(userId));
    await notifyUser(db, row.client_user_id, 'booking_rejected', msgParams(row), { appointmentId: row.id });
  });
  act('arrived', async ({ row, userId }) => {
    if (!['pending', 'confirmed'].includes(row.status)) throw conflict('BAD_STATUS', 'Yozuv holati bu amalga mos emas');
    await db.q(`update appointments set arrived_at = coalesce(arrived_at, now()), attendance = 'yes',
      status = case when status = 'pending' then 'confirmed' else status end where id = $1`, [row.id]);
    await db.q(`insert into appointment_events (appointment_id, type, actor_id, actor_role) values ($1,'arrived',$2,'staff')`, [row.id, userId]);
  });
  act('start', async ({ row, userId }) => {
    await transition(db, row, 'in_progress', ['confirmed', 'pending'], staffActor(userId), { actual_start: new Date(), arrived_at: row.arrived_at ?? new Date() });
  });
  act('complete', async ({ req, row, userId }) => {
    const b = z.object({ finalAmount: z.number().int().min(0).max(100_000_000), paymentMethod: z.enum(['cash', 'card', 'transfer']) }).parse(req.body);
    await transition(db, row, 'completed', ['in_progress', 'confirmed'], staffActor(userId), {
      actual_start: row.actual_start ?? new Date(), actual_end: new Date(), arrived_at: row.arrived_at ?? new Date(),
      final_amount: b.finalAmount, payment_method: b.paymentMethod,
    });
  });
  act('no-show', async ({ row, userId }) => {
    await transition(db, row, 'no_show', ['confirmed', 'pending'], staffActor(userId));
    await notifyUser(db, row.client_user_id, 'no_show_client', msgParams(row), { appointmentId: row.id });
  });
  act('cancel', async ({ req, row, userId }) => {
    const b = z.object({ reason: z.string().trim().max(200).default('') }).parse(req.body ?? {});
    if (row.client_user_id && b.reason.length < 2) throw bad('REASON_REQUIRED', 'Bekor qilish sababini yozing');
    await transition(db, row, 'cancelled_by_staff', ['pending', 'confirmed', 'in_progress'], staffActor(userId), { cancel_reason: b.reason });
    await notifyUser(db, row.client_user_id, 'cancelled_by_staff', { ...msgParams(row), reason: b.reason }, { appointmentId: row.id });
  });
  // Mijozdan "kelasizmi?" deb so'rash — istalgan vaqtda
  act('ask', async ({ row }) => {
    if (!['pending', 'confirmed'].includes(row.status)) throw conflict('BAD_STATUS', 'Yozuv endi faol emas');
    if (!row.client_user_id) throw bad('NO_APP_CLIENT', 'Bu mijoz ilovadan foydalanmaydi — qo\'ng\'iroq qiling');
    await db.q(`update appointments set attendance = 'asked' where id = $1`, [row.id]);
    await notifyUser(db, row.client_user_id, 'attendance_request', msgParams(row), { appointmentId: row.id, action: 'confirm_attendance' });
  });
  // Vaqtni oldinga yoki orqaga surish; mijozga xabar boradi
  act('reschedule', async ({ req, row, userId }) => {
    const b = z.object({ start: z.string(), durationMin: z.number().int().min(5).max(600).optional() }).parse(req.body);
    if (!['pending', 'confirmed'].includes(row.status)) throw conflict('BAD_STATUS', 'Faqat boshlanmagan yozuvni ko\'chirish mumkin');
    const start = Date.parse(b.start);
    if (Number.isNaN(start) || start < Date.now() - 10 * MIN) throw bad('BAD_START', 'Vaqt noto\'g\'ri yoki o\'tib ketgan');
    const dur = b.durationMin ?? row.total_duration_min;
    try {
      await db.q(`update appointments set scheduled_start = $2, scheduled_end = $3, total_duration_min = $4,
        reminder_sent_at = null, arrival_prompt_sent_at = null, delay_notified_min = 0, attendance = 'unknown' where id = $1`,
        [row.id, new Date(start), new Date(start + dur * MIN), dur]);
    } catch (e) { throw mapDbError(e); }
    await db.q(`insert into appointment_events (appointment_id, type, actor_id, actor_role, payload) values ($1,'rescheduled',$2,'staff',$3)`,
      [row.id, userId, JSON.stringify({ from: row.scheduled_start, to: new Date(start).toISOString(), durationMin: dur })]);
    await notifyUser(db, row.client_user_id, 'rescheduled',
      { staff: row.staff_name, old: fmtDateTime(row.scheduled_start, row.timezone), time: fmtDateTime(start, row.timezone) },
      { appointmentId: row.id, action: 'confirm_attendance' });
  });

  // ---- Hisobotlar
  app.get('/biz/reports', async (req): Promise<Report> => {
    const { member } = await requireMember(req);
    const q = z.object({ from: z.string().refine(isDate), to: z.string().refine(isDate), scope: z.enum(['me', 'all']).default('me') }).parse(req.query);
    const tz = member.timezone;
    const all = q.scope === 'all';
    // Ega boshqalar tushumini faqat "shared" rejimida ko'radi
    if (all && !(member.role === 'owner' && member.finance_mode === 'shared')) throw forbidden('Umumiy hisobot bu salonda yopiq');
    const params = [all ? member.business_id : member.id, new Date(localMidnight(q.from, tz)), new Date(localMidnight(q.to, tz) + DAY), tz];
    const scope = all ? 'a.business_id = $1' : 'a.staff_id = $1';
    const range = `${scope} and a.scheduled_start >= $2 and a.scheduled_start < $3 and $4::text is not null`;
    const t = await db.one(`select
        count(*) filter (where status = 'completed')::int as completed,
        coalesce(sum(final_amount) filter (where status = 'completed'), 0) as revenue,
        coalesce(sum(final_amount) filter (where status = 'completed' and payment_method = 'cash'), 0) as cash,
        coalesce(sum(final_amount) filter (where status = 'completed' and payment_method = 'card'), 0) as card,
        coalesce(sum(final_amount) filter (where status = 'completed' and payment_method = 'transfer'), 0) as transfer,
        count(*) filter (where status = 'no_show')::int as no_shows,
        count(*) filter (where status in ('cancelled_by_client','cancelled_by_staff'))::int as cancelled,
        count(*) filter (where status = 'completed' and source = 'client_app')::int as online,
        count(*) filter (where status = 'completed' and source <> 'client_app')::int as walk_in
      from appointments a where ${range}`, params);
    const byDay = await db.q(`select (a.scheduled_start at time zone $4::text)::date as date, count(*)::int as completed, coalesce(sum(final_amount), 0) as revenue
      from appointments a where ${range} and status = 'completed' group by 1 order by 1`, params);
    const byService = await db.q(`select x.name, count(*)::int as count, coalesce(sum(x.price), 0) as revenue
      from appointments a join appointment_services x on x.appointment_id = a.id where ${range} and a.status = 'completed' group by 1 order by 2 desc limit 20`, params);
    const byStaff = all ? await db.q(`select s.id as "staffId", s.display_name as name, count(a.id)::int as completed, coalesce(sum(a.final_amount), 0) as revenue
      from staff_members s left join appointments a on a.staff_id = s.id and a.status = 'completed' and a.scheduled_start >= $2 and a.scheduled_start < $3
      where s.business_id = $1 and s.status <> 'removed' and $4::text is not null group by s.id order by revenue desc`, params) : null;
    return {
      from: q.from, to: q.to,
      totals: { completed: t.completed, revenue: t.revenue, cash: t.cash, card: t.card, transfer: t.transfer, noShows: t.no_shows, cancelled: t.cancelled, online: t.online, walkIn: t.walk_in },
      byDay, byService, byStaff,
    };
  });

  // ---- Jamoa
  app.get('/biz/team', async (req): Promise<TeamMember[]> => {
    const { member } = await requireMember(req);
    const rows = await db.q(`select s.*, u.phone from staff_members s join users u on u.id = s.user_id where s.business_id = $1 and s.status <> 'removed' order by s.created_at`, [member.business_id]);
    const isOwner = member.role === 'owner';
    return rows.map((s) => ({
      id: s.id, userId: s.user_id, displayName: s.display_name, phone: isOwner || s.id === member.id ? s.phone : '', avatarUrl: s.avatar_url,
      role: s.role, status: s.status, rentAmount: isOwner || s.id === member.id ? s.rent_amount : null, ratingAvg: s.rating_avg, ratingCount: s.rating_count,
    }));
  });
  app.post('/biz/invites', async (req) => {
    const { user, member } = await requireOwner(req);
    const code = crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6);
    await db.q(`insert into staff_invites (business_id, code, created_by, expires_at) values ($1,$2,$3, now() + interval '7 days')`, [member.business_id, code, user.id]);
    return { code };
  });
  app.patch('/biz/team/:id', async (req) => {
    const { member } = await requireOwner(req);
    const b = z.object({ status: z.enum(['active', 'hidden', 'removed']).optional(), rentAmount: z.number().int().min(0).max(1_000_000_000).nullable().optional() }).parse(req.body);
    const target = await db.one(`select * from staff_members where id = $1 and business_id = $2`, [idParam(req), member.business_id]);
    if (!target) throw notFound();
    if (target.role === 'owner' && b.status && b.status !== 'active') throw bad('OWNER', 'Egani o\'chirib bo\'lmaydi');
    await db.q(`update staff_members set status = coalesce($2, status), rent_amount = case when $3::boolean then $4 else rent_amount end where id = $1`,
      [target.id, b.status ?? null, b.rentAmount !== undefined, b.rentAmount ?? null]);
    if (b.status === 'removed') {
      // Chiqarilgan ustaning kelajakdagi yozuvlari bekor qilinadi, mijozlarga xabar boradi
      const rows = await queryRows(db, `a.staff_id = $1 and a.status in ('pending','confirmed')`, [target.id]);
      for (const r of rows) {
        await transition(db, r, 'cancelled_by_staff', ['pending', 'confirmed'], { id: null, role: 'system' }, { cancel_reason: 'Usta salondan chiqdi' });
        await notifyUser(db, r.client_user_id, 'cancelled_by_staff', { ...msgParams(r), reason: '' }, { appointmentId: r.id });
      }
    }
    publishQueue(target.id);
    return { ok: true };
  });

  // ---- Ijara to'lovlari ("rent" rejimi: ega faqat to'lovni kuzatadi)
  app.get('/biz/rent', async (req): Promise<RentRow[]> => {
    const { member } = await requireMember(req);
    const { period } = z.object({ period: z.string().regex(/^\d{4}-\d{2}$/) }).parse(req.query);
    const isOwner = member.role === 'owner';
    const staff = await db.q(`select id, display_name, rent_amount from staff_members where business_id = $1 and status <> 'removed' and role <> 'owner' ${isOwner ? '' : 'and id = $2'} order by created_at`,
      isOwner ? [member.business_id] : [member.business_id, member.id]);
    const pays = await db.q(`select * from rent_payments where business_id = $1 and period = $2 order by paid_at`, [member.business_id, `${period}-01`]);
    return staff.map((s) => ({
      staffId: s.id, name: s.display_name, rentAmount: s.rent_amount,
      paid: pays.filter((p) => p.staff_id === s.id).map((p) => ({ id: p.id, amount: p.amount, paidAt: p.paid_at, note: p.note })),
    }));
  });
  app.post('/biz/rent', async (req) => {
    const { user, member } = await requireOwner(req);
    const b = z.object({ staffId: uuid, period: z.string().regex(/^\d{4}-\d{2}$/), amount: z.number().int().min(1).max(1_000_000_000), note: z.string().max(120).default('') }).parse(req.body);
    const target = await db.one(`select id from staff_members where id = $1 and business_id = $2`, [b.staffId, member.business_id]);
    if (!target) throw notFound();
    await db.q(`insert into rent_payments (business_id, staff_id, period, amount, note, created_by) values ($1,$2,$3,$4,$5,$6)`,
      [member.business_id, b.staffId, `${b.period}-01`, b.amount, b.note, user.id]);
    return { ok: true };
  });
  app.delete('/biz/rent/:id', async (req) => {
    const { member } = await requireOwner(req);
    await db.q(`delete from rent_payments where id = $1 and business_id = $2`, [idParam(req), member.business_id]);
    return { ok: true };
  });

  // ---- Izohlar va portfolio
  app.get('/biz/reviews', async (req) => {
    const { member } = await requireMember(req);
    return (await db.q(`${REVIEW_SELECT} where r.staff_id = $1 and r.status = 'published' order by r.created_at desc limit 100`, [member.id])).map(reviewDto);
  });
  app.post('/biz/reviews/:id/reply', async (req) => {
    const { member } = await requireMember(req);
    const { text } = z.object({ text: z.string().trim().min(1).max(500) }).parse(req.body);
    const r = await db.one(`update reviews set reply_text = $3, replied_at = now() where id = $1 and staff_id = $2 returning id`, [idParam(req), member.id, text]);
    if (!r) throw notFound();
    return { ok: true };
  });
  app.get('/biz/portfolio', async (req) => {
    const { member } = await requireMember(req);
    return db.q(`select id, url from portfolio where staff_id = $1 order by sort, created_at desc`, [member.id]);
  });
  app.post('/biz/portfolio', async (req) => {
    const { member } = await requireMember(req);
    const { url } = z.object({ url: z.string().min(1).max(300) }).parse(req.body);
    const n = (await db.one(`select count(*)::int n from portfolio where staff_id = $1`, [member.id])).n;
    if (n >= 30) throw bad('LIMIT', 'Portfolioda ko\'pi bilan 30 ta rasm bo\'lishi mumkin');
    return db.one(`insert into portfolio (staff_id, url) values ($1, $2) returning id, url`, [member.id, url]);
  });
  app.delete('/biz/portfolio/:id', async (req) => {
    const { member } = await requireMember(req);
    await db.q(`delete from portfolio where id = $1 and staff_id = $2`, [idParam(req), member.id]);
    return { ok: true };
  });
}
