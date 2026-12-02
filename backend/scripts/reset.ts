// Ishlab chiqish bazasini tozalab, qayta yaratadi: pnpm db:reset (server to'xtatilgan bo'lsin)
import pg from 'pg';
import { config } from '../src/config.ts';
import { startEmbedded } from '../src/embedded.ts';

if (config.databaseUrl) throw new Error('db:reset faqat ichki (embedded) baza uchun');
const e = await startEmbedded();
const c = new pg.Client({ connectionString: e.url });
await c.connect();
await c.query('drop schema public cascade; create schema public;');
await c.end();
await e.stop();
console.log('Baza tozalandi. Keyingi ishga tushirishda qayta yaratiladi.');
process.exit(0);
