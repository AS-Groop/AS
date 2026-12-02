// Ishlab chiqish uchun ichki PostgreSQL. Productionda DATABASE_URL beriladi va bu ishlatilmaydi.
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { config } from './config.ts';

const USER = 'as', PASSWORD = 'as', DB = 'as';
const url = (database: string) => `postgres://${USER}:${PASSWORD}@127.0.0.1:${config.embeddedPort}/${database}`;

async function canConnect(): Promise<boolean> {
  const c = new pg.Client({ connectionString: url('postgres'), connectionTimeoutMillis: 1500 });
  try { await c.connect(); await c.end(); return true; } catch { return false; }
}

export async function startEmbedded(): Promise<{ url: string; stop: () => Promise<void> }> {
  let stop = async () => {};
  // Oldingi ishga tushirishdan qolgan jarayon bo'lsa — o'shanga ulanamiz
  if (!(await canConnect())) {
    const { default: EmbeddedPostgres } = await import('embedded-postgres');
    const dir = path.join(config.dataDir, 'pg');
    const e = new EmbeddedPostgres({
      databaseDir: dir, user: USER, password: PASSWORD, port: config.embeddedPort, persistent: true,
      // Windowsda standart kodirovka WIN1251 bo'lib qoladi — UTF-8 majburiy
      initdbFlags: ['--encoding=UTF8', '--locale=C'],
      onLog: () => {}, onError: (m) => { const s = String(m); if (/FATAL|PANIC/.test(s)) console.error(s); },
    });
    if (!fs.existsSync(path.join(dir, 'PG_VERSION'))) await e.initialise();
    else fs.rmSync(path.join(dir, 'postmaster.pid'), { force: true });
    await e.start();
    stop = () => e.stop();
  }
  const c = new pg.Client({ connectionString: url('postgres') });
  await c.connect();
  const exists = await c.query(`select 1 from pg_database where datname = $1`, [DB]);
  if (!exists.rowCount) await c.query(`create database "${DB}" encoding 'UTF8' template template0`);
  await c.end();
  return { url: url(DB), stop };
}
