import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const env = process.env;

export const config = {
  root,
  isProd: env.NODE_ENV === 'production',
  port: Number(env.PORT ?? 4100),
  host: env.HOST ?? '0.0.0.0',
  /** Bo'sh bo'lsa — ichki (embedded) PostgreSQL ishga tushadi. Faqat ishlab chiqish uchun. */
  databaseUrl: env.DATABASE_URL ?? '',
  embeddedPort: Number(env.EMBEDDED_PG_PORT ?? 54329),
  dataDir: path.join(root, '.data'),
  uploadsDir: path.join(root, 'uploads'),
  adminLogin: env.ADMIN_LOGIN ?? 'admin',
  adminPassword: env.ADMIN_PASSWORD ?? 'admin12345',
  seedDemo: (env.SEED_DEMO ?? (env.NODE_ENV === 'production' ? '0' : '1')) === '1',
  sessionDays: 60,
  // Navbat qoidalari (docs/03-QUEUE-BOOKING.md)
  rules: {
    clientLeadMin: 10,
    reminderBeforeMin: 30,
    arriveBeforeMin: 10,
    noShowAfterMin: 5,
    pendingExpireMin: 15,
    delayNotifyMin: 15,
    maxActivePerClient: 2,
    noShowWindowDays: 60,
    noShowLimit: 3,
    staleActivityMin: 90,
    lateCancelMin: 30,
  },
};
