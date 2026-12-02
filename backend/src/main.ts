import { config } from './config.ts';
import { closePool, initPool } from './db.ts';
import { startEmbedded } from './embedded.ts';
import { migrate } from './migrate.ts';
import { seed } from './seed.ts';
import { buildApp } from './app.ts';
import { startJobs } from './jobs.ts';

let stopDb = async () => {};
let url = config.databaseUrl;
if (!url) {
  if (config.isProd) throw new Error('Productionda DATABASE_URL majburiy');
  const e = await startEmbedded();
  url = e.url; stopDb = e.stop;
}
initPool(url);
await migrate();
await seed();
const app = await buildApp();
await app.listen({ port: config.port, host: config.host });
const stopJobs = startJobs();
console.log(`AS API: http://localhost:${config.port}  (admin: ${config.adminLogin})`);

let closing = false;
async function shutdown() {
  if (closing) return; closing = true;
  stopJobs();
  await app.close().catch(() => {});
  await closePool().catch(() => {});
  await stopDb().catch(() => {});
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
