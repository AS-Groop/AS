import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { BusinessDetail, Notification, QueueItem, Review, StaffDetail } from '@as/shared';
import { config } from '../config.ts';
import { db } from '../db.ts';
import { bad, conflict, forbidden, notFound } from '../errors.ts';
import { optionalUser, requireUser } from '../auth.ts';
import { MIN } from '../domain/schedule.ts';
import { addDays, isDate, localDate } from '../domain/tz.ts';
import { businessCards, staffCards, waitMin } from '../services/catalog.ts';
import { etaFor, findNearest, loadOne, slotsFor } from '../services/schedule.ts';
import {
  announce, cancelByClient, getRow, insertAppointment, msgParams, queryRows, recalcRating, toDto, toDtos, transition,
} from '../services/appointments.ts';
import { notifyUser } from '../services/notify.ts';

const geoSchema = z.object({ lat: z.coerce.number().min(-90).max(90).optional(), lng: z.coerce.number().min(-180).max(180).optional() });
const uuid = z.string().uuid();

export const reviewDto = (r: any): Review => ({
  id: r.id, rating: r.rating, text: r.text, clientName: r.client_name || 'Mijoz', createdAt: r.created_at,
  replyText: r.reply_text, repliedAt: r.replied_at, staffId: r.staff_id, staffName: r.staff_name, status: r.status,
});
export const REVIEW_SELECT = `select r.*, u.name as client_name, s.display_name as staff_name
  from reviews r join users u on u.id = r.client_user_id join staff_members s on s.id = r.staff_id`;

export async function clientRoutes(app: FastifyInstance) {
  app.get('/businesses', async (req) => {
    const q = geoSchema.extend({ q: z.string().max(60).optional(), sort: z.enum(['near', 'rating', 'wait']).default('near'), openNow: z.string().optional() }).parse(req.query);
    const user = await optionalUser(req);
    const geo = { lat: q.lat ?? null, lng: q.lng ?? null };
    const { cards } = await businessCards(db, `($1 = '' or b.name ilike '%' || $1 || '%' or b.address ilike '%' || $1 || '%')`, [q.q?.trim() ?? ''], geo, user?.id ?? null);
    let list = cards.map(({ description, phone, photos, ...c }) => c);
    if (q.openNow) list = list.filter((c) => c.openNow);
    const big = 1e9;
    if (q.sort === 'rating') list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
    else if (q.sort === 'wait') list.sort((a, b) => (a.minWaitMin ?? big) - (b.minWaitMin ?? big));
    else list.sort((a, b) => (a.distanceKm ?? big) - (b.distanceKm ?? big) || b.ratingAvg - a.ratingAvg);
    return list;
  });

  app.get('/businesses/:id', async (req): Promise<BusinessDetail> => {
    const { id } = z.object({ id: uuid }).parse(req.params);
    const q = geoSchema.parse(req.query);
    const user = await optionalUser(req);
    const { cards, staff } = await businessCards(db, `b.id = $1`, [id], { lat: q.lat ?? null, lng: q.lng ?? null }, user?.id ?? null);
    if (!cards[0]) throw notFound('Salon topilmadi');
    return { ...cards[0], staff };
  });

  app.get('/staff', async (req) => {
    const q = geoSchema.extend({ q: z.string().max(60).optional(), sort: z.enum(['near', 'rating', 'wait']).default('near'), freeNow: z.string().optional(), favorites: z.string().optional() }).parse(req.query);
    const user = await optionalUser(req);
    if (q.favorites && !user) return [];
    const where = q.favorites
      ? `exists(select 1 from favorites f where f.staff_id = s.id and f.user_id = $2) and $1::text is not null`
      : `($1 = '' or s.display_name ilike '%' || $1 || '%' or b.name ilike '%' || $1 || '%')`;
    // favorites rejimida $2 — userId; staffCards o'zi ham userId ni oxiriga qo'shadi
    let list = await staffCards(db, where, q.favorites ? [q.q?.trim() ?? '', user!.id] : [q.q?.trim() ?? ''], { lat: q.lat ?? null, lng: q.lng ?? null }, user?.id ?? null);
    if (q.freeNow) list = list.filter((s) => s.live.state === 'free');
    const now = Date.now(); const big = 1e9;
    if (q.sort === 'rating') list.sort((a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount);
    else if (q.sort === 'wait') list.sort((a, b) => (waitMin(a.live, now) ?? big) - (waitMin(b.live, now) ?? big));
    else list.sort((a, b) => (a.distanceKm ?? big) - (b.distanceKm ?? big) || b.ratingAvg - a.ratingAvg);
    return list;
  });

  app.get('/staff/:id', async (req): Promise<StaffDetail> => {
    const { id } = z.object({ id: uuid }).parse(req.params);
    const q = geoSchema.parse(req.query);
    const user = await optionalUser(req);
    const [card] = await staffCards(db, `s.id = $1`, [id], { lat: q.lat ?? null, lng: q.lng ?? null }, user?.id ?? null);
    if (!card) throw notFound('Usta topilmadi');
    const now = Date.now();
    const sched = (await loadOne(db, id, now - 60 * MIN, now + 24 * 60 * MIN))!;
    const today = localDate(now, sched.staff.tz);
    const eta = etaFor(sched, now).filter((e) => localDate(e.estimatedStart, sched.staff.tz) === today || e.estimatedStart < now);
    const queue: QueueItem[] = eta.sort((a, b) => a.estimatedStart - b.estimatedStart).map((e) => {
      const a = sched.appts.find((x) => x.id === e.id)!;
      return { start: new Date(e.estimatedStart).toISOString(), end: new Date(e.estimatedEnd).toISOString(), status: a.status, mine: !!user && a.clientUserId === user.id };
    });
    const [services, portfolio, reviews, biz] = await Promise.all([
      db.q(`select * from services where staff_id = $1 and is_active order by sort, created_at`, [id]),
      db.q(`select id, url from portfolio where staff_id = $1 order by sort, created_at desc`, [id]),
      db.q(`${REVIEW_SELECT} where r.staff_id = $1 and r.status = 'published' order by r.created_at desc limit 30`, [id]),
      db.one(`select phone from businesses where id = $1`, [card.businessId]),
    ]);
    return {
      ...card, phone: biz.phone,
      services: services.map((s) => ({ id: s.id, name: s.name, price: s.price, durationMin: s.duration_min, isActive: s.is_active, sort: s.sort })),
      portfolio, queue, workingHours: sched.hours, slotStepMin: sched.staff.slot_step_min, maxAdvanceDays: sched.staff.max_advance_days,
      reviews: reviews.map(reviewDto),
    };
  });

  app.get('/staff/:id/slots', async (req) => {
    const { id } = z.object({ id: uuid }).parse(req.params);
    const q = z.object({ date: z.string().refine(isDate), serviceIds: z.string() }).parse(req.query);
    const picked = await pickServices(id, q.serviceIds.split(',').filter(Boolean));
    const now = Date.now();
    const sched = await loadOne(db, id, now - 24 * 60 * MIN, now + 92 * 24 * 60 * MIN);
    if (!sched) throw notFound('Usta topilmadi');
    const today = localDate(now, sched.staff.tz);
    if (q.date < today || q.date > addDays(today, sched.staff.max_advance_days)) return { slots: [], ...picked.totals };
    const slots = sched.staff.accepts_online ? slotsFor(sched, q.date, picked.totals.durationMin, now, { leadMin: config.rules.clientLeadMin }) : [];
    return { slots: slots.map((t) => new Date(t).toISOString()), ...picked.totals };
  });

  app.post('/appointments', async (req) => {
    const user = await requireUser(req);
    const body = z.object({ staffId: uuid, serviceIds: z.array(uuid).min(1).max(6), start: z.string(), note: z.string().max(300).optional() }).parse(req.body);
    if (!user.name) throw bad('NAME_REQUIRED', 'Avval ismingizni kiriting');
    const picked = await pickServices(body.staffId, body.serviceIds);
    const now = Date.now();
    const sched = await loadOne(db, body.staffId, now - 24 * 60 * MIN, now + 92 * 24 * 60 * MIN);
    if (!sched || sched.staff.status !== 'active') throw notFound('Usta topilmadi');
    const biz = await db.one(`select status from businesses where id = $1`, [sched.staff.business_id]);
    if (biz.status !== 'active') throw bad('BUSINESS_INACTIVE', 'Salon hozircha yozuv qabul qilmaydi');
    if (!sched.staff.accepts_online) throw bad('ONLINE_OFF', 'Usta hozircha onlayn yozuv qabul qilmaydi');
    if (sched.staff.user_id === user.id) throw bad('SELF', 'O\'zingizga yozila olmaysiz');

    // Suiiste'moldan himoya
    const mine = await db.q(`select staff_id, scheduled_start from appointments where client_user_id = $1 and status in ('pending','confirmed','in_progress')`, [user.id]);
    if (mine.length >= config.rules.maxActivePerClient) throw conflict('BOOKING_LIMIT', `Bir vaqtda ko'pi bilan ${config.rules.maxActivePerClient} ta faol yozuv bo'lishi mumkin`);
    const noShows = (await db.one(`select count(*)::int n from appointments where client_user_id = $1 and status = 'no_show'
      and scheduled_start > now() - ($2 || ' days')::interval`, [user.id, String(config.rules.noShowWindowDays)])).n;
    const restricted = noShows >= config.rules.noShowLimit;

    const tz = sched.staff.tz; const today = localDate(now, tz);
    let start: number;
    if (body.start === 'nearest') {
      const t = findNearest(sched, picked.totals.durationMin, now, config.rules.clientLeadMin, 2);
      if (t === null) throw conflict('NO_SLOTS', 'Yaqin vaqtda bo\'sh joy yo\'q. Boshqa kunni tanlang.');
      start = t;
    } else {
      start = Date.parse(body.start);
      if (Number.isNaN(start)) throw bad('BAD_START', 'Vaqt noto\'g\'ri');
      const date = localDate(start, tz);
      if (date < today || date > addDays(today, sched.staff.max_advance_days)) throw bad('BAD_START', 'Bu kunga yozilish mumkin emas');
      // Yarim tundan o'tadigan smena uchun oldingi kun ham tekshiriladi
      const ok = [date, addDays(date, -1)].some((dt) => slotsFor(sched, dt, picked.totals.durationMin, now, { leadMin: config.rules.clientLeadMin }).includes(start));
      if (!ok) throw conflict('SLOT_TAKEN', 'Bu vaqt band. Boshqa vaqt tanlang.');
    }
    const date = localDate(start, tz);
    if (restricted && date !== today) throw conflict('RESTRICTED', 'Bir necha marta kelmaganingiz uchun vaqtincha faqat bugungi kunga yozilishingiz mumkin');
    if (mine.some((m) => m.staff_id === body.staffId && localDate(Date.parse(m.scheduled_start), tz) === date)) throw conflict('ALREADY_BOOKED', 'Bu ustaga shu kunga yozilgansiz');
    if (mine.some((m) => Math.abs(Date.parse(m.scheduled_start) - start) < picked.totals.durationMin * MIN)) throw conflict('TIME_CONFLICT', 'Shu vaqtda boshqa yozuvingiz bor');

    const status = sched.staff.auto_confirm ? 'confirmed' : 'pending';
    const id = await insertAppointment({
      businessId: sched.staff.business_id, staffId: body.staffId, clientUserId: user.id, source: 'client_app', status,
      start, durationMin: picked.totals.durationMin, totalPrice: picked.totals.totalPrice, items: picked.items,
      note: body.note, createdBy: user.id, idempotencyKey: (req.headers['idempotency-key'] as string) || null,
    });
    const row = await getRow(db, id);
    await notifyUser(db, row.staff_user_id, status === 'pending' ? 'booking_pending' : 'booking_new', msgParams(row), { appointmentId: id });
    announce(row);
    return toDto(db, row);
  });

  app.get('/me/appointments', async (req) => {
    const user = await requireUser(req);
    const rows = await queryRows(db, `a.client_user_id = $1`, [user.id],
      `order by (a.status in ('pending','confirmed','in_progress')) desc, a.scheduled_start desc limit 60`);
    return toDtos(db, rows);
  });

  app.get('/appointments/:id', async (req) => {
    const user = await requireUser(req);
    const row = await getRow(db, z.object({ id: uuid }).parse(req.params).id);
    if (row.client_user_id !== user.id) throw forbidden();
    return toDto(db, row);
  });

  app.post('/appointments/:id/cancel', async (req) => {
    const user = await requireUser(req);
    const row = await getRow(db, z.object({ id: uuid }).parse(req.params).id);
    await cancelByClient(row, user.id);
    return toDto(db, await getRow(db, row.id));
  });

  // Eslatmaga javob: kelaman / kelmayman
  app.post('/appointments/:id/attendance', async (req) => {
    const user = await requireUser(req);
    const { coming } = z.object({ coming: z.boolean() }).parse(req.body);
    const row = await getRow(db, z.object({ id: uuid }).parse(req.params).id);
    if (row.client_user_id !== user.id) throw forbidden();
    if (!coming) await cancelByClient(row, user.id, true);
    else {
      if (!['pending', 'confirmed'].includes(row.status)) throw conflict('BAD_STATUS', 'Yozuv endi faol emas');
      await db.q(`update appointments set attendance = 'yes' where id = $1`, [row.id]);
      await notifyUser(db, row.staff_user_id, 'attendance_yes', msgParams(row), { appointmentId: row.id });
      announce(row);
    }
    return toDto(db, await getRow(db, row.id));
  });

  app.post('/appointments/:id/review', async (req) => {
    const user = await requireUser(req);
    const body = z.object({ rating: z.number().int().min(1).max(5), text: z.string().trim().max(1000).default('') }).parse(req.body);
    const row = await getRow(db, z.object({ id: uuid }).parse(req.params).id);
    if (row.client_user_id !== user.id) throw forbidden();
    if (row.status !== 'completed') throw bad('NOT_COMPLETED', 'Faqat tugallangan tashrifni baholash mumkin');
    if (row.has_review) throw conflict('ALREADY_REVIEWED', 'Bu tashrif allaqachon baholangan');
    await db.q(`insert into reviews (appointment_id, client_user_id, staff_id, business_id, rating, text) values ($1,$2,$3,$4,$5,$6)`,
      [row.id, user.id, row.staff_id, row.business_id, body.rating, body.text]);
    await recalcRating(db, row.staff_id, row.business_id);
    await notifyUser(db, row.staff_user_id, 'review_new', { rating: body.rating, name: user.name, text: body.text.slice(0, 80) }, { appointmentId: row.id });
    return { ok: true };
  });

  app.put('/favorites/:staffId', async (req) => {
    const user = await requireUser(req);
    await db.q(`insert into favorites (user_id, staff_id) values ($1, $2) on conflict do nothing`, [user.id, z.object({ staffId: uuid }).parse(req.params).staffId]);
    return { ok: true };
  });
  app.delete('/favorites/:staffId', async (req) => {
    const user = await requireUser(req);
    await db.q(`delete from favorites where user_id = $1 and staff_id = $2`, [user.id, z.object({ staffId: uuid }).parse(req.params).staffId]);
    return { ok: true };
  });

  app.get('/notifications', async (req): Promise<{ items: Notification[]; unread: number }> => {
    const user = await requireUser(req);
    const rows = await db.q(`select * from notifications where user_id = $1 order by created_at desc limit 50`, [user.id]);
    const unread = (await db.one(`select count(*)::int n from notifications where user_id = $1 and read_at is null`, [user.id])).n;
    return { unread, items: rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, data: n.data, readAt: n.read_at, createdAt: n.created_at })) };
  });
  app.post('/notifications/read', async (req) => {
    const user = await requireUser(req);
    await db.q(`update notifications set read_at = now() where user_id = $1 and read_at is null`, [user.id]);
    return { ok: true };
  });
  void transition;
}

/** Ustaning tanlangan faol xizmatlari va yig'indilar */
export async function pickServices(staffId: string, ids: string[]) {
  if (!ids.length || ids.some((x) => !/^[0-9a-f-]{36}$/i.test(x))) throw bad('NO_SERVICES', 'Xizmat tanlang');
  const rows = await db.q(`select * from services where staff_id = $1 and id = any($2) and is_active order by sort, created_at`, [staffId, ids]);
  if (rows.length !== new Set(ids).size) throw bad('BAD_SERVICES', 'Tanlangan xizmat mavjud emas');
  const items = rows.map((s) => ({ serviceId: s.id as string, name: s.name as string, price: s.price as number, durationMin: s.duration_min as number }));
  return { items, totals: { durationMin: items.reduce((a, b) => a + b.durationMin, 0), totalPrice: items.reduce((a, b) => a + b.price, 0) } };
}
