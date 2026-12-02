import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import fastifyStatic from '@fastify/static';
import { ZodError } from 'zod';
import { config } from './config.ts';
import { AppError, bad } from './errors.ts';
import { optionalUser, requireUser } from './auth.ts';
import { subscribe, type BusEvent } from './services/notify.ts';
import { authRoutes } from './routes/auth.ts';
import { clientRoutes } from './routes/client.ts';
import { bizRoutes } from './routes/biz.ts';
import { adminRoutes } from './routes/admin.ts';

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export async function buildApp() {
  const app = Fastify({ logger: { level: config.isProd ? 'info' : 'warn' }, trustProxy: true });
  await app.register(cors, { origin: true, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  await app.register(multipart, { limits: { fileSize: 6 * 1024 * 1024, files: 1 } });
  fs.mkdirSync(config.uploadsDir, { recursive: true });
  await app.register(fastifyStatic, { root: config.uploadsDir, prefix: '/uploads/', maxAge: '30d', immutable: true });

  app.setErrorHandler((err: any, _req, reply) => {
    if (err instanceof AppError) return reply.status(err.status).send({ code: err.code, message: err.message });
    if (err instanceof ZodError) {
      const i = err.issues[0];
      return reply.status(400).send({ code: 'VALIDATION', message: `Ma'lumot noto'g'ri: ${i.path.join('.') || 'so\'rov'}` });
    }
    if (err.statusCode && err.statusCode < 500) return reply.status(err.statusCode).send({ code: err.code ?? 'BAD_REQUEST', message: err.message });
    app.log.error(err);
    console.error(err);
    return reply.status(500).send({ code: 'INTERNAL', message: 'Serverda xatolik. Keyinroq urinib ko\'ring.' });
  });

  app.get('/health', async () => ({ ok: true, time: new Date().toISOString() }));

  await app.register(async (v1) => {
    await v1.register(authRoutes);
    await v1.register(clientRoutes);
    await v1.register(bizRoutes);
    await v1.register(adminRoutes);

    // Rasm yuklash (avatar, salon rasmi, portfolio)
    v1.post('/upload', async (req) => {
      await requireUser(req);
      const file = await req.file();
      if (!file) throw bad('NO_FILE', 'Fayl tanlanmagan');
      const ext = EXT[file.mimetype];
      if (!ext) throw bad('BAD_FILE', 'Faqat JPG, PNG yoki WEBP rasm yuklash mumkin');
      const name = `${crypto.randomBytes(12).toString('hex')}.${ext}`;
      const dest = path.join(config.uploadsDir, name);
      await pipeline(file.file, fs.createWriteStream(dest));
      if (file.file.truncated) { fs.rmSync(dest, { force: true }); throw bad('TOO_LARGE', 'Rasm hajmi 6 MB dan oshmasin'); }
      return { url: `/uploads/${name}` };
    });

    // Jonli yangilanishlar (SSE). ?staff=id1,id2 — usta navbatlari; token bo'lsa — shaxsiy hodisalar.
    v1.get('/events', async (req, reply) => {
      const user = await optionalUser(req);
      const staffIds = String((req.query as any).staff ?? '').split(',').filter((x) => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 50);
      reply.hijack();
      reply.raw.writeHead(200, {
        'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive',
        'X-Accel-Buffering': 'no', 'Access-Control-Allow-Origin': req.headers.origin ?? '*',
      });
      const send = (e: BusEvent) => reply.raw.write(`data: ${JSON.stringify(e)}\n\n`);
      reply.raw.write(': ok\n\n');
      const unsubs = staffIds.map((id) => subscribe(`staff:${id}`, send));
      if (user) unsubs.push(subscribe(`user:${user.id}`, send));
      const beat = setInterval(() => reply.raw.write(': ping\n\n'), 25_000);
      req.raw.on('close', () => { clearInterval(beat); unsubs.forEach((u) => u()); });
    });
  }, { prefix: '/v1' });

  return app;
}
