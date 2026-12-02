import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import type { AdminBusiness, AdminStats, AdminUser, AuditEntry } from '@as/shared';
import { db } from '../db.ts';
import { AppError, bad, notFound } from '../errors.ts';
import { createSession, requireAdmin, revokeSession, verifyPassword, type AdminRow } from '../auth.ts';
import { queryRows, recalcRating, toDtos } from '../services/appointments.ts';
import { notifyUser } from '../services/notify.ts';
import { businessSelf } from './biz.ts';
import { REVIEW_SELECT, reviewDto } from './client.ts';

const idParam = (req: FastifyRequest) => z.object({ id: z.string().uuid() }).parse(req.params).id;

async function audit(admin: AdminRow, action: string, targetType: string, targetId: string, payload: unknown = {}) {
  await db.q(`insert into admin_audit_log (admin_id, action, target_type, target_id, payload) values ($1,$2,$3,$4,$5)`,
    [admin.id, action, targetType, targetId, JSON.stringify(payload)]);
}

export async function adminRoutes(app: FastifyInstance) {
  app.post('/admin/login', async (req) => {
    const b = z.object({ login: z.string(), password: z.string() }).parse(req.body);
    const a = await db.one(`select * from admins where login = $1`, [b.login.trim()]);
    if (!a || !verifyPassword(b.password, a.password_hash)) throw new AppError(401, 'BAD_LOGIN', 'Login yoki parol noto\'g\'ri');
    return { token: await createSession({ adminId: a.id }, 'admin'), admin: { id: a.id, login: a.login, name: a.name } };
  });
  app.get('/admin/me', async (req) => requireAdmin(req));
  app.post('/admin/logout', async (req) => { await revokeSession(req); return { ok: true }; });

  app.get('/admin/stats', async (req): Promise<AdminStats> => {
    await requireAdmin(req);
    const s = await db.one(`select
      (select count(*) from users where status <> 'deleted')::int as users,
      (select count(*) from businesses)::int as businesses,
      (select count(*) from businesses where status = 'pending_review')::int as businesses_pending,
      (select count(*) from staff_members where status = 'active')::int as staff,
      (select count(*) from appointments where scheduled_start >= date_trunc('day', now() at time zone 'Asia/Tashkent') at time zone 'Asia/Tashkent'
         and scheduled_start < (date_trunc('day', now() at time zone 'Asia/Tashkent') + interval '1 day') at time zone 'Asia/Tashkent')::int as today,
      (select count(*) from appointments where created_at > now() - interval '7 days')::int as week,
      (select count(*) from appointments where status = 'completed' and scheduled_start > now() - interval '7 days')::int as completed_week,
      (select count(*) from appointments where status = 'no_show' and scheduled_start > now() - interval '7 days')::int as no_show_week,
      (select coalesce(sum(final_amount), 0) from appointments where status = 'completed' and scheduled_start > now() - interval '7 days') as revenue_week,
      (select count(*) from reviews)::int as reviews`);
    const byDay = await db.q(`select d::date as date,
        (select count(*) from appointments a where (a.created_at at time zone 'Asia/Tashkent')::date = d::date)::int as created,
        (select count(*) from appointments a where a.status = 'completed' and (a.scheduled_start at time zone 'Asia/Tashkent')::date = d::date)::int as completed
      from generate_series((now() at time zone 'Asia/Tashkent')::date - 13, (now() at time zone 'Asia/Tashkent')::date, interval '1 day') d order by 1`);
    return {
      users: s.users, businesses: s.businesses, businessesPending: s.businesses_pending, staff: s.staff,
      appointmentsToday: s.today, appointmentsWeek: s.week, completedWeek: s.completed_week, noShowWeek: s.no_show_week,
      revenueWeek: s.revenue_week, reviews: s.reviews, byDay,
    };
  });

  app.get('/admin/businesses', async (req): Promise<AdminBusiness[]> => {
    await requireAdmin(req);
    const q = z.object({ status: z.string().optional(), q: z.string().optional() }).parse(req.query);
    const rows = await db.q(`select b.*, u.name as owner_name, u.phone as owner_phone,
        (select count(*) from staff_members s where s.business_id = b.id and s.status <> 'removed')::int as staff_count,
        (select count(*) from appointments a where a.business_id = b.id)::int as appts
      from businesses b left join users u on u.id = b.created_by
      where ($1 = '' or b.status = $1) and ($2 = '' or b.name ilike '%' || $2 || '%' or b.address ilike '%' || $2 || '%')
      order by (b.status = 'pending_review') desc, b.created_at desc limit 300`, [q.status ?? '', q.q?.trim() ?? '']);
    return rows.map((b) => ({ ...businessSelf(b), ownerName: b.owner_name ?? '', ownerPhone: b.owner_phone ?? '', staffCount: b.staff_count, createdAt: b.created_at, appointmentsTotal: b.appts }));
  });

  app.post('/admin/businesses/:id/status', async (req) => {
    const admin = await requireAdmin(req);
    const b = z.object({ status: z.enum(['active', 'rejected', 'suspended', 'pending_review']), reason: z.string().trim().max(300).default('') }).parse(req.body);
    if ((b.status === 'rejected' || b.status === 'suspended') && b.reason.length < 3) throw bad('REASON_REQUIRED', 'Sababni yozing');
    const before = await db.one(`select status from businesses where id = $1`, [idParam(req)]);
    if (!before) throw notFound();
    // Holat o'zgarmagan bo'lsa — takroriy audit yozuvi va xabar yaratilmaydi
    if (before.status === b.status) return { ok: true };
    const biz = await db.one(`update businesses set status = $2, rejection_reason = $3 where id = $1 returning *`, [idParam(req), b.status, b.reason || null]);
    await audit(admin, `business.${b.status}`, 'business', biz.id, { reason: b.reason });
    const key = { active: 'business_approved', rejected: 'business_rejected', suspended: 'business_suspended' }[b.status as string];
    if (key) {
      const owners = await db.q(`select user_id from staff_members where business_id = $1 and role = 'owner'`, [biz.id]);
      for (const o of owners) await notifyUser(db, o.user_id, key, { name: biz.name, reason: b.reason });
    }
    return { ok: true };
  });

  app.get('/admin/users', async (req): Promise<AdminUser[]> => {
    await requireAdmin(req);
    const q = z.object({ q: z.string().optional() }).parse(req.query);
    const rows = await db.q(`select u.*,
        exists(select 1 from staff_members s where s.user_id = u.id and s.status <> 'removed') as is_staff,
        (select count(*) from appointments a where a.client_user_id = u.id)::int as appts,
        (select count(*) from appointments a where a.client_user_id = u.id and a.status = 'no_show')::int as no_shows
      from users u where u.status <> 'deleted' and ($1 = '' or u.name ilike '%' || $1 || '%' or u.phone like '%' || $1 || '%')
      order by u.created_at desc limit 300`, [q.q?.trim() ?? '']);
    return rows.map((u) => ({ id: u.id, phone: u.phone, name: u.name, status: u.status, createdAt: u.created_at, isStaff: u.is_staff, appointments: u.appts, noShows: u.no_shows }));
  });

  app.post('/admin/users/:id/status', async (req) => {
    const admin = await requireAdmin(req);
    const b = z.object({ status: z.enum(['active', 'blocked']) }).parse(req.body);
    const u = await db.one(`update users set status = $2 where id = $1 and status <> 'deleted' returning id`, [idParam(req), b.status]);
    if (!u) throw notFound();
    if (b.status === 'blocked') await db.q(`update sessions set revoked_at = now() where user_id = $1 and revoked_at is null`, [u.id]);
    await audit(admin, `user.${b.status}`, 'user', u.id);
    return { ok: true };
  });

  app.get('/admin/appointments', async (req) => {
    await requireAdmin(req);
    const q = z.object({ status: z.string().optional(), businessId: z.string().uuid().optional() }).parse(req.query);
    const rows = await queryRows(db, `($1 = '' or a.status = $1) and ($2::uuid is null or a.business_id = $2)`,
      [q.status ?? '', q.businessId ?? null], 'order by a.created_at desc limit 200');
    return toDtos(db, rows, { forBusiness: true });
  });

  app.get('/admin/reviews', async (req) => {
    await requireAdmin(req);
    return (await db.q(`${REVIEW_SELECT} order by r.created_at desc limit 200`)).map(reviewDto);
  });
  app.post('/admin/reviews/:id/status', async (req) => {
    const admin = await requireAdmin(req);
    const b = z.object({ status: z.enum(['published', 'hidden']) }).parse(req.body);
    const r = await db.one(`update reviews set status = $2 where id = $1 returning *`, [idParam(req), b.status]);
    if (!r) throw notFound();
    await recalcRating(db, r.staff_id, r.business_id);
    await audit(admin, `review.${b.status}`, 'review', r.id);
    return { ok: true };
  });

  app.get('/admin/audit', async (req): Promise<AuditEntry[]> => {
    await requireAdmin(req);
    const rows = await db.q(`select l.*, a.name as admin_name, a.login from admin_audit_log l join admins a on a.id = l.admin_id order by l.created_at desc limit 200`);
    return rows.map((l) => ({ id: l.id, adminName: l.admin_name || l.login, action: l.action, targetType: l.target_type, targetId: l.target_id, payload: l.payload, createdAt: l.created_at }));
  });
}
