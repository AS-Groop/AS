// Fon vazifalari: eslatma, kelmaganlarni bekor qilish, kechikish xabari, baholash taklifi.
// Hozircha jarayon ichida har 30 soniyada; yuk oshganda navbat (BullMQ) ga ko'chiriladi.
import { config } from './config.ts';
import { db } from './db.ts';
import { MIN } from './domain/schedule.ts';
import { announce, clientLabel, msgParams, queryRows, transition } from './services/appointments.ts';
import { fmtTime, notifyUser } from './services/notify.ts';
import { etaFor, loadSched } from './services/schedule.ts';

const R = config.rules;
const sys = { id: null, role: 'system' as const };

async function reminders() {
  // Yozuvga 30 daqiqa qolganda: "Kelasizmi?" (faqat ilova orqali bog'langan mijozlarga)
  const rows = await queryRows(db, `a.status = 'confirmed' and a.client_user_id is not null and a.reminder_sent_at is null and a.arrived_at is null
    and a.scheduled_start > now() and a.scheduled_start <= now() + ($1 || ' minutes')::interval
    and a.created_at < a.scheduled_start - interval '20 minutes'`, [String(R.reminderBeforeMin)]);
  for (const r of rows) {
    const min = Math.max(1, Math.round((Date.parse(r.scheduled_start) - Date.now()) / MIN));
    await db.q(`update appointments set reminder_sent_at = now(), attendance = case when attendance = 'unknown' then 'asked' else attendance end where id = $1`, [r.id]);
    await notifyUser(db, r.client_user_id, 'reminder', { ...msgParams(r), time: fmtTime(r.scheduled_start, r.timezone), min }, { appointmentId: r.id, action: 'confirm_attendance' });
  }
}

async function arrivalPrompts() {
  // Vaqt keldi, mijoz "keldi" deb belgilanmagan — ustaga ogohlantirish
  const rows = await queryRows(db, `a.status = 'confirmed' and a.source <> 'staff_walk_in' and a.arrived_at is null and a.arrival_prompt_sent_at is null
    and a.scheduled_start <= now() and s.auto_no_show`, []);
  for (const r of rows) {
    await db.q(`update appointments set arrival_prompt_sent_at = now() where id = $1`, [r.id]);
    await notifyUser(db, r.staff_user_id, 'arrival_prompt', { ...msgParams(r), time: fmtTime(r.scheduled_start, r.timezone), min: R.noShowAfterMin }, { appointmentId: r.id });
  }
}

async function autoNoShow() {
  // Belgilangan vaqtdan 5 daqiqa o'tdi, mijoz kelmagan — bron bekor (usta sozlamada o'chirib qo'yishi mumkin).
  // Usta band bo'lsa (oldingi mijoz cho'zilgan) bekor qilinmaydi — kechikish ustaning o'zida.
  const rows = await queryRows(db, `a.status = 'confirmed' and a.source <> 'staff_walk_in' and a.arrived_at is null and s.auto_no_show
    and a.scheduled_start < now() - ($1 || ' minutes')::interval
    and not exists(select 1 from appointments x where x.staff_id = a.staff_id and x.status = 'in_progress')`, [String(R.noShowAfterMin)]);
  for (const r of rows) {
    try {
      await transition(db, r, 'no_show', ['confirmed'], sys, { cancel_reason: 'auto_no_show' });
      await notifyUser(db, r.client_user_id, 'no_show_client', { ...msgParams(r), time: fmtTime(r.scheduled_start, r.timezone) }, { appointmentId: r.id });
      await notifyUser(db, r.staff_user_id, 'no_show_staff', { name: clientLabel(r), time: fmtTime(r.scheduled_start, r.timezone) }, { appointmentId: r.id });
      announce(r);
    } catch { /* holat o'zgarib ulgurgan */ }
  }
}

async function expirePending() {
  const rows = await queryRows(db, `a.status = 'pending' and (a.created_at < now() - ($1 || ' minutes')::interval or a.scheduled_start < now())`, [String(R.pendingExpireMin)]);
  for (const r of rows) {
    try {
      await transition(db, r, 'expired', ['pending'], sys);
      await notifyUser(db, r.client_user_id, 'booking_expired', msgParams(r), { appointmentId: r.id });
      announce(r);
    } catch { /* */ }
  }
}

async function delays() {
  // Usta kechikmoqda: taxminiy boshlanish rejadan 15+ daqiqa surilgan bo'lsa mijozga xabar
  const rows = await queryRows(db, `a.status = 'confirmed' and a.client_user_id is not null
    and a.scheduled_start > now() - interval '2 hours' and a.scheduled_start < now() + interval '3 hours'`, []);
  if (!rows.length) return;
  const now = Date.now();
  const scheds = await loadSched(db, [...new Set(rows.map((r) => r.staff_id as string))], now - 6 * 60 * MIN, now + 6 * 60 * MIN);
  for (const r of rows) {
    const s = scheds.get(r.staff_id);
    const e = s && etaFor(s, now).find((x) => x.id === r.id);
    if (!e) continue;
    // Faqat ustaning aybi bilan: oldinda boshqa mijoz bor yoki mijoz allaqachon kelgan
    const blockedByOthers = s!.appts.some((a) => a.id !== r.id && (a.status === 'in_progress' || a.start < Date.parse(r.scheduled_start)));
    if (!blockedByOthers && !r.arrived_at) continue;
    const delay = Math.round((e.estimatedStart - Date.parse(r.scheduled_start)) / MIN);
    if (delay >= R.delayNotifyMin && delay >= r.delay_notified_min + 10) {
      await db.q(`update appointments set delay_notified_min = $2 where id = $1`, [r.id, delay]);
      await notifyUser(db, r.client_user_id, 'delay', { staff: r.staff_name, time: fmtTime(e.estimatedStart, r.timezone) }, { appointmentId: r.id });
    }
  }
}

async function reviewPrompts() {
  const rows = await queryRows(db, `a.status = 'completed' and a.client_user_id is not null and a.review_prompted_at is null
    and a.actual_end < now() - interval '20 minutes' and a.actual_end > now() - interval '2 days'
    and not exists(select 1 from reviews rv where rv.appointment_id = a.id)`, []);
  for (const r of rows) {
    await db.q(`update appointments set review_prompted_at = now() where id = $1`, [r.id]);
    await notifyUser(db, r.client_user_id, 'review_prompt', { staff: r.staff_name }, { appointmentId: r.id, action: 'review' });
  }
}

async function cleanup() {
  await db.q(`delete from otp_codes where created_at < now() - interval '1 day'`);
  await db.q(`delete from sessions where expires_at < now() - interval '7 days'`);
}

export async function runJobsOnce() {
  for (const job of [reminders, arrivalPrompts, autoNoShow, expirePending, delays, reviewPrompts]) {
    try { await job(); } catch (e) { console.error(`job ${job.name} failed`, e); }
  }
}

export function startJobs() {
  let running = false;
  const tick = async () => { if (running) return; running = true; try { await runJobsOnce(); } finally { running = false; } };
  const t1 = setInterval(tick, 30_000);
  const t2 = setInterval(() => cleanup().catch(() => {}), 60 * 60_000);
  return () => { clearInterval(t1); clearInterval(t2); };
}
