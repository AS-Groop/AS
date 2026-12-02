// Ishlab turgan serverga qarshi asosiy oqimlarni tekshiradi: pnpm --filter @as/backend smoke
// Talab: server ishlab turishi (pnpm dev:api) va namunaviy ma'lumotlar yuklangan bo'lishi kerak.
import assert from 'node:assert/strict';

const API = process.env.API ?? 'http://localhost:4100/v1';
let passed = 0;

async function call(method: string, path: string, body?: unknown, token?: string) {
  const res = await fetch(API + path, {
    method,
    headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}
async function ok(method: string, path: string, body?: unknown, token?: string) {
  const r = await call(method, path, body, token);
  assert.ok(r.status < 300, `${method} ${path} -> ${r.status} ${JSON.stringify(r.json)}`);
  return r.json;
}
async function step(name: string, fn: () => Promise<void>) {
  try { await fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { console.error(`FAIL  ${name}\n`, e); process.exit(1); }
}
async function login(phone: string, app: 'client' | 'business', name?: string) {
  const { devCode } = await ok('POST', '/auth/request-code', { phone });
  const { token, user } = await ok('POST', '/auth/verify', { phone, code: devCode, app });
  if (name && !user.name) await ok('PATCH', '/me', { name }, token);
  return token as string;
}
const rndPhone = () => `+99893${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

const clientPhone = rndPhone(), ownerPhone = rndPhone(), staffPhone = rndPhone();
let client = '', owner = '', staff = '', admin = '';
let staffId = '', serviceId = '', apptId = '', bizId = '';

await step('salonlar ro\'yxati va masofa', async () => {
  const list = await ok('GET', '/businesses?lat=41.31&lng=69.28');
  assert.ok(list.length >= 5);
  assert.ok(list[0].distanceKm <= list[1].distanceKm);
  const detail = await ok('GET', `/businesses/${list[0].id}`);
  assert.ok(detail.staff.length >= 1);
});

await step('kirish: mijoz, ega, usta, admin', async () => {
  client = await login(clientPhone, 'client', 'Sinov Mijoz');
  owner = await login(ownerPhone, 'business');
  staff = await login(staffPhone, 'business');
  admin = (await ok('POST', '/admin/login', { login: 'admin', password: process.env.ADMIN_PASSWORD ?? 'admin12345' })).token;
  assert.equal((await call('POST', '/auth/verify', { phone: clientPhone, code: '000000', app: 'client' })).status, 400);
});

await step('salon yaratish -> moderatsiya -> tasdiqlash', async () => {
  const templates = await ok('GET', '/biz/templates', undefined, owner);
  const r = await ok('POST', '/biz/businesses', {
    name: 'Sinov Salon', address: 'Sinov ko\'chasi 1', lat: 41.3, lng: 69.25, financeMode: 'rent',
    displayName: 'Sinov Ega', templateIds: templates.slice(0, 3).map((t: any) => t.id),
  }, owner);
  bizId = r.membership.business.id; staffId = r.membership.staff.id;
  assert.equal(r.membership.business.status, 'pending_review');
  assert.equal((await call('GET', `/staff/${staffId}`)).status, 404, 'tasdiqlanmagan salon mijozga ko\'rinmaydi');
  await ok('POST', `/admin/businesses/${bizId}/status`, { status: 'active' }, admin);
  const detail = await ok('GET', `/staff/${staffId}`);
  serviceId = detail.services[0].id;
  // Sinov kunning istalgan vaqtida ishlashi uchun 24 soatlik jadval
  await ok('PUT', '/biz/hours', [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, startMin: 0, endMin: 1440 })), owner);
});

await step('taklif kodi bilan usta qo\'shilishi, ijara rejimida hisobot yopiq', async () => {
  const { code } = await ok('POST', '/biz/invites', {}, owner);
  const r = await ok('POST', '/biz/join', { code, displayName: 'Sinov Usta' }, staff);
  assert.equal(r.membership.staff.role, 'staff');
  assert.equal((await call('GET', '/biz/reports?from=2026-01-01&to=2026-12-31&scope=all', undefined, owner)).status, 403);
  assert.equal((await call('POST', '/biz/invites', {}, staff)).status, 403);
  const team = await ok('GET', '/biz/team', undefined, owner);
  const other = team.find((t: any) => t.role === 'staff');
  await ok('PATCH', `/biz/team/${other.id}`, { rentAmount: 1500000 }, owner);
  await ok('POST', '/biz/rent', { staffId: other.id, period: '2026-12', amount: 1500000 }, owner);
  const rent = await ok('GET', '/biz/rent?period=2026-12', undefined, owner);
  assert.equal(rent[0].paid[0].amount, 1500000);
});

await step('ko\'chadan mijoz: hozir boshlash -> ikkinchisi navbatga', async () => {
  const a = await ok('POST', '/biz/appointments', { serviceIds: [serviceId], start: 'now', guestName: 'Ko\'cha 1' }, owner);
  assert.equal(a.status, 'in_progress');
  const b = await ok('POST', '/biz/appointments', { durationMin: 20, price: 30000, title: 'Maxsus', start: 'nearest' }, owner);
  assert.equal(b.status, 'confirmed');
  assert.ok(Date.parse(b.scheduledStart) >= Date.parse(a.scheduledEnd) - 60000, 'navbat joriy mijozdan keyin');
  const live = (await ok('GET', `/staff/${staffId}`)).live;
  assert.equal(live.state, 'busy');
  assert.equal(live.queueCount, 2);
  assert.equal((await call('POST', '/biz/appointments', { serviceIds: [serviceId], start: 'now' }, owner)).status, 409);
});

await step('mijoz yoziladi: slotlar, ikki marta bron himoyasi', async () => {
  const today = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 29 * 3600_000).toISOString().slice(0, 10);
  const { slots } = await ok('GET', `/staff/${staffId}/slots?date=${tomorrow}&serviceIds=${serviceId}`);
  assert.ok(slots.length > 5);
  void today;
  const a = await ok('POST', '/appointments', { staffId, serviceIds: [serviceId], start: slots[3] }, client);
  apptId = a.id;
  assert.equal(a.status, 'confirmed');
  const other = await login(rndPhone(), 'client', 'Boshqa Mijoz');
  const clash = await call('POST', '/appointments', { staffId, serviceIds: [serviceId], start: slots[3] }, other);
  assert.equal(clash.status, 409);
  assert.equal(clash.json.code, 'SLOT_TAKEN');
  const again = await ok('GET', `/staff/${staffId}/slots?date=${tomorrow}&serviceIds=${serviceId}`);
  assert.ok(!again.slots.includes(slots[3]));
  assert.equal((await call('POST', '/appointments', { staffId, serviceIds: [serviceId], start: slots[8] }, client)).json.code, 'ALREADY_BOOKED');
});

await step('usta vaqtni suradi -> mijozga xabar; "kelasizmi?" -> mijoz tasdiqlaydi', async () => {
  const tomorrow = new Date(Date.now() + 29 * 3600_000).toISOString().slice(0, 10);
  const { slots } = await ok('GET', `/biz/slots?date=${tomorrow}&durationMin=30`, undefined, owner);
  const moved = await ok('POST', `/biz/appointments/${apptId}/reschedule`, { start: slots[slots.length - 1] }, owner);
  assert.equal(moved.scheduledStart, slots[slots.length - 1]);
  await ok('POST', `/biz/appointments/${apptId}/ask`, {}, owner);
  const n = await ok('GET', '/notifications', undefined, client);
  assert.ok(n.items.some((x: any) => x.type === 'rescheduled'));
  assert.ok(n.items.some((x: any) => x.type === 'attendance_request' && x.data.action === 'confirm_attendance'));
  const a = await ok('POST', `/appointments/${apptId}/attendance`, { coming: true }, client);
  assert.equal(a.attendance, 'yes');
  const day = await ok('GET', `/biz/day?date=${tomorrow}`, undefined, owner);
  assert.equal(day.appointments.find((x: any) => x.id === apptId).clientPhone, clientPhone);
});

await step('boshqa usta bu yozuvni boshqara olmaydi', async () => {
  assert.equal((await call('POST', `/biz/appointments/${apptId}/cancel`, { reason: 'test' }, staff)).status, 403);
});

await step('keldi -> boshladim -> tugatdim -> baho; hisobot', async () => {
  const today = await ok('GET', '/biz/day', undefined, owner);
  const cur = today.appointments.find((x: any) => x.status === 'in_progress');
  await ok('POST', `/biz/appointments/${cur.id}/complete`, { finalAmount: 55000, paymentMethod: 'cash' }, owner);
  await ok('POST', `/biz/appointments/${apptId}/arrived`, {}, owner);
  await ok('POST', `/biz/appointments/${apptId}/start`, {}, owner);
  assert.equal((await call('POST', `/appointments/${apptId}/review`, { rating: 5 }, client)).status, 400, 'tugamagan tashrif baholanmaydi');
  const done = await ok('POST', `/biz/appointments/${apptId}/complete`, { finalAmount: 60000, paymentMethod: 'card' }, owner);
  assert.equal(done.status, 'completed');
  await ok('POST', `/appointments/${apptId}/review`, { rating: 5, text: 'Zo\'r' }, client);
  assert.equal((await call('POST', `/appointments/${apptId}/review`, { rating: 1 }, client)).status, 409);
  const d = await ok('GET', `/staff/${staffId}`);
  assert.equal(d.ratingCount, 1);
  const from = new Date(Date.now() - 48 * 3600_000).toISOString().slice(0, 10);
  const to = new Date(Date.now() + 72 * 3600_000).toISOString().slice(0, 10);
  const rep = await ok('GET', `/biz/reports?from=${from}&to=${to}`, undefined, owner);
  assert.equal(rep.totals.completed, 2);
  assert.equal(rep.totals.revenue, 115000);
  assert.equal(rep.totals.card, 60000);
});

await step('tanaffus va holat; mijoz bekor qilishi', async () => {
  const today = await ok('GET', '/biz/day', undefined, owner);
  for (const a of today.appointments.filter((x: any) => x.status === 'confirmed')) await ok('POST', `/biz/appointments/${a.id}/cancel`, {}, owner);
  const { id } = await ok('POST', '/biz/time-off', { kind: 'break', minutes: 30 }, owner);
  assert.equal((await ok('GET', `/staff/${staffId}`)).live.state, 'on_break');
  await ok('DELETE', `/biz/time-off/${id}`, undefined, owner);
  assert.equal((await ok('GET', `/staff/${staffId}`)).live.state, 'free');
  const a = await ok('POST', '/appointments', { staffId, serviceIds: [serviceId], start: 'nearest' }, client);
  const c = await ok('POST', `/appointments/${a.id}/cancel`, {}, client);
  assert.equal(c.status, 'cancelled_by_client');
});

await step('admin: statistika, bloklash, izohni yashirish, audit', async () => {
  const s = await ok('GET', '/admin/stats', undefined, admin);
  assert.ok(s.businesses >= 6 && s.byDay.length === 14);
  const users = await ok('GET', `/admin/users?q=${encodeURIComponent(clientPhone.slice(-7))}`, undefined, admin);
  await ok('POST', `/admin/users/${users[0].id}/status`, { status: 'blocked' }, admin);
  assert.ok([401, 403].includes((await call('GET', '/me', undefined, client)).status));
  const reviews = await ok('GET', '/admin/reviews', undefined, admin);
  const mine = reviews.find((r: any) => r.staffId === staffId);
  await ok('POST', `/admin/reviews/${mine.id}/status`, { status: 'hidden' }, admin);
  assert.equal((await ok('GET', `/staff/${staffId}`)).ratingCount, 0);
  await ok('POST', `/admin/businesses/${bizId}/status`, { status: 'suspended', reason: 'Sinov tugadi' }, admin);
  assert.equal((await call('GET', `/staff/${staffId}`)).status, 404);
  assert.ok((await ok('GET', '/admin/audit', undefined, admin)).length >= 4);
  assert.equal((await call('GET', '/admin/stats', undefined, owner)).status, 401);
});

console.log(`\nHammasi joyida: ${passed} ta tekshiruv o'tdi.`);
