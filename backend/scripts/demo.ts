// Namunaviy ma'lumotlarni qaytadan to'ldiradi: pnpm db:demo
// Server ishlab turgan bo'lsa ham ishlaydi. DIQQAT: admin va shablonlardan boshqa hamma ma'lumot o'chiriladi.
import { config } from '../src/config.ts';
import { closePool, db, initPool } from '../src/db.ts';
import { startEmbedded } from '../src/embedded.ts';
import { migrate } from '../src/migrate.ts';
import { seed } from '../src/seed.ts';

if (config.databaseUrl || config.isProd) throw new Error('db:demo faqat ishlab chiqish (ichki) bazasi uchun');
const e = await startEmbedded();
initPool(e.url);
await migrate();
await db.q(`truncate rent_payments, notifications, portfolio, favorites, reviews, appointment_events, appointment_services, appointments,
  services, time_off, working_hours, staff_invites, staff_members, businesses, otp_codes, admin_audit_log, sessions, users cascade`);
await seed();
await closePool();
await e.stop();
process.exit(0);
