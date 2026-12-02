import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AuthResult, User } from '@as/shared';
import { config } from '../config.ts';
import { db } from '../db.ts';
import { AppError, bad } from '../errors.ts';
import { createSession, normalizePhone, requireUser, revokeSession, sha256, type UserRow } from '../auth.ts';

export const userDto = (u: UserRow): User => ({ id: u.id, phone: u.phone, name: u.name, avatarUrl: u.avatar_url, locale: u.locale });

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/request-code', async (req) => {
    const { phone: raw } = z.object({ phone: z.string() }).parse(req.body);
    const phone = normalizePhone(raw);
    if (!phone) throw bad('BAD_PHONE', 'Telefon raqam noto\'g\'ri');
    const recent = await db.one(
      `select count(*) filter (where created_at > now() - interval '50 seconds')::int as minute,
              count(*) filter (where created_at > now() - interval '1 hour')::int as hour
       from otp_codes where phone = $1`, [phone]);
    if (recent.minute >= 1) throw new AppError(429, 'TOO_MANY', 'Kod yuborildi. Bir daqiqadan keyin qayta urinib ko\'ring.');
    if (recent.hour >= 6) throw new AppError(429, 'TOO_MANY', 'Juda ko\'p urinish. Keyinroq urinib ko\'ring.');
    const code = String(crypto.randomInt(100000, 1000000));
    await db.q(`insert into otp_codes (phone, code_hash, expires_at) values ($1, $2, now() + interval '3 minutes')`, [phone, sha256(phone + code)]);
    // TODO(SMS): provayder tanlangach shu yerda SMS yuboriladi (docs/08, S-7).
    if (!config.isProd) {
      app.log.info(`OTP ${phone}: ${code}`);
      return { ok: true, devCode: code };
    }
    return { ok: true };
  });

  app.post('/auth/verify', async (req): Promise<AuthResult> => {
    const body = z.object({
      phone: z.string(), code: z.string().min(4).max(8),
      app: z.enum(['client', 'business']), locale: z.enum(['uz', 'ru']).optional(),
    }).parse(req.body);
    const phone = normalizePhone(body.phone);
    if (!phone) throw bad('BAD_PHONE', 'Telefon raqam noto\'g\'ri');
    const otp = await db.one(`select * from otp_codes where phone = $1 and consumed_at is null and expires_at > now() order by created_at desc limit 1`, [phone]);
    if (!otp) throw bad('CODE_EXPIRED', 'Kod muddati tugagan. Qayta so\'rang.');
    if (otp.attempts >= 5) throw bad('CODE_EXPIRED', 'Juda ko\'p xato urinish. Yangi kod so\'rang.');
    if (otp.code_hash !== sha256(phone + body.code)) {
      await db.q(`update otp_codes set attempts = attempts + 1 where id = $1`, [otp.id]);
      throw bad('BAD_CODE', 'Kod noto\'g\'ri');
    }
    await db.q(`update otp_codes set consumed_at = now() where id = $1`, [otp.id]);
    let user = await db.one<UserRow>(`select * from users where phone = $1`, [phone]);
    const isNew = !user;
    if (!user) user = await db.one<UserRow>(`insert into users (phone, locale) values ($1, $2) returning *`, [phone, body.locale ?? 'uz']);
    if (user!.status !== 'active') throw new AppError(403, 'BLOCKED', 'Akkaunt bloklangan');
    const token = await createSession({ userId: user!.id }, body.app);
    return { token, user: userDto(user!), isNew: isNew || !user!.name };
  });

  app.get('/me', async (req) => userDto(await requireUser(req)));

  app.patch('/me', async (req) => {
    const u = await requireUser(req);
    const b = z.object({
      name: z.string().trim().min(1).max(60).optional(),
      avatarUrl: z.string().max(300).nullable().optional(),
      locale: z.enum(['uz', 'ru']).optional(),
    }).parse(req.body);
    const row = await db.one<UserRow>(
      `update users set name = coalesce($2, name), avatar_url = case when $3::boolean then $4 else avatar_url end, locale = coalesce($5, locale)
       where id = $1 returning *`, [u.id, b.name ?? null, b.avatarUrl !== undefined, b.avatarUrl ?? null, b.locale ?? null]);
    return userDto(row!);
  });

  app.post('/auth/logout', async (req) => { await revokeSession(req); return { ok: true }; });

  // Akkauntni o'chirish (do'konlar talabi): shaxsiy ma'lumot tozalanadi, tarix anonim qoladi
  app.delete('/me', async (req) => {
    const u = await requireUser(req);
    const staff = await db.one(`select 1 from staff_members where user_id = $1 and status <> 'removed'`, [u.id]);
    if (staff) throw bad('IS_STAFF', 'Avval salondagi a\'zolikni tugating');
    await db.q(`update appointments set status = 'cancelled_by_client', cancel_reason = 'account_deleted'
                where client_user_id = $1 and status in ('pending','confirmed')`, [u.id]);
    await db.q(`update users set status = 'deleted', name = '', avatar_url = null, phone = 'deleted:' || id where id = $1`, [u.id]);
    await db.q(`update sessions set revoked_at = now() where user_id = $1`, [u.id]);
    return { ok: true };
  });
}
