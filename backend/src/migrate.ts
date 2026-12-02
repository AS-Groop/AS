import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.ts';
import { db, tx } from './db.ts';

/** migrations/ papkasidagi .sql fayllarni tartib bilan, har birini bir marta qo'llaydi */
export async function migrate() {
  await db.q(`create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())`);
  const dir = path.join(config.root, 'migrations');
  const done = new Set((await db.q(`select name from schema_migrations`)).map((r) => r.name));
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) {
    if (done.has(file)) continue;
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');
    await tx(async (d) => {
      await d.q(sql);
      await d.q(`insert into schema_migrations (name) values ($1)`, [file]);
    });
    console.log(`migration applied: ${file}`);
  }
}
