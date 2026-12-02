import crypto from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { config } from './config.ts';
import { db } from './db.ts';
import { AppError, forbidden } from './errors.ts';

export const sha256 = (s: string) => crypto.createHash('sha256').update(s).digest('hex');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}
export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  const calc = crypto.scryptSync(password, salt, 32);
  return crypto.timingSafeEqual(calc, Buffer.from(hash, 'hex'));
}

export async function createSession(who: { userId?: string; adminId?: string }, app: string): Promise<string> {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.q(
    `insert into sessions (user_id, admin_id, token_hash, app, expires_at)
     values ($1, $2, $3, $4, now() + ($5 || ' days')::interval)`,
    [who.userId ?? null, who.adminId ?? null, sha256(token), app, String(config.sessionDays)],
  );
  return token;
}

function bearer(req: FastifyRequest): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) return h.slice(7);
  const q = (req.query as any)?.token;
  return typeof q === 'string' && q ? q : null;
}

export interface UserRow { id: string; phone: string; name: string; avatar_url: string | null; locale: 'uz' | 'ru'; status: string }

export async function optionalUser(req: FastifyRequest): Promise<UserRow | null> {
  const token = bearer(req);
  if (!token) return null;
  const row = await db.one<UserRow>(
    `select u.* from sessions s join users u on u.id = s.user_id
     where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now()`, [sha256(token)]);
  return row ?? null;
}

export async function requireUser(req: FastifyRequest): Promise<UserRow> {
  const u = await optionalUser(req);
  if (!u) throw new AppError(401, 'UNAUTHORIZED', 'Avval tizimga kiring');
  if (u.status !== 'active') throw new AppError(403, 'BLOCKED', 'Akkaunt bloklangan');
  return u;
}

export interface MemberRow {
  id: string; user_id: string; business_id: string; role: 'owner' | 'staff'; provides_services: boolean;
  display_name: string; bio: string; avatar_url: string | null; experience_years: number | null; status: string;
  slot_step_min: number; buffer_min: number; max_advance_days: number; auto_confirm: boolean;
  accepts_online: boolean; auto_no_show: boolean; rent_amount: number | null; rating_avg: number; rating_count: number;
  timezone: string; finance_mode: 'shared' | 'rent' | 'private'; business_status: string;
}

/** Foydalanuvchining biznesdagi a'zoligi. Hozircha bitta foydalanuvchi — bitta biznes. */
export async function findMember(userId: string): Promise<MemberRow | undefined> {
  return db.one<MemberRow>(
    `select s.*, b.timezone, b.finance_mode, b.status as business_status
     from staff_members s join businesses b on b.id = s.business_id
     where s.user_id = $1 and s.status <> 'removed' order by s.created_at limit 1`, [userId]);
}

export async function requireMember(req: FastifyRequest): Promise<{ user: UserRow; member: MemberRow }> {
  const user = await requireUser(req);
  const member = await findMember(user.id);
  if (!member) throw new AppError(403, 'NO_BUSINESS', 'Siz hali biznesga ulanmagansiz');
  return { user, member };
}

export async function requireOwner(req: FastifyRequest) {
  const ctx = await requireMember(req);
  if (ctx.member.role !== 'owner') throw forbidden('Faqat salon egasi uchun');
  return ctx;
}

export interface AdminRow { id: string; login: string; name: string }
export async function requireAdmin(req: FastifyRequest): Promise<AdminRow> {
  const token = bearer(req);
  const row = token && await db.one<AdminRow>(
    `select a.id, a.login, a.name from sessions s join admins a on a.id = s.admin_id
     where s.token_hash = $1 and s.revoked_at is null and s.expires_at > now()`, [sha256(token)]);
  if (!row) throw new AppError(401, 'UNAUTHORIZED', 'Admin sifatida kiring');
  return row;
}

export async function revokeSession(req: FastifyRequest) {
  const token = bearer(req);
  if (token) await db.q(`update sessions set revoked_at = now() where token_hash = $1`, [sha256(token)]);
}

export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  const local = digits.length === 9 ? digits : digits.length === 12 && digits.startsWith('998') ? digits.slice(3) : null;
  return local ? `+998${local}` : null;
}
