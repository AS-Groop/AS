import type { Db } from '../db.ts';
import { db } from '../db.ts';

// ---- Jarayon ichidagi hodisalar shinasi (SSE uchun). Bir nechta server bo'lganda Redis pub/sub ga almashtiriladi.
export interface BusEvent { type: 'queue' | 'notify' | 'appointment'; staffId?: string; appointmentId?: string }
type Listener = (e: BusEvent) => void;
const topics = new Map<string, Set<Listener>>();

export function subscribe(topic: string, fn: Listener): () => void {
  let set = topics.get(topic);
  if (!set) topics.set(topic, (set = new Set()));
  set.add(fn);
  return () => { set!.delete(fn); if (!set!.size) topics.delete(topic); };
}
export function publish(topic: string, e: BusEvent) {
  topics.get(topic)?.forEach((fn) => { try { fn(e); } catch { /* ulanish uzilgan */ } });
}
export const publishQueue = (staffId: string) => publish(`staff:${staffId}`, { type: 'queue', staffId });

// ---- Xabar matnlari
type P = Record<string, string | number>;
const M: Record<string, { uz: [string, string]; ru: [string, string] }> = {
  booking_new: { uz: ['Yangi yozuv', '{name} — {time}. {services}'], ru: ['Новая запись', '{name} — {time}. {services}'] },
  booking_pending: { uz: ['Yozuvni tasdiqlang', '{name} — {time}. {services}'], ru: ['Подтвердите запись', '{name} — {time}. {services}'] },
  booking_confirmed: { uz: ['Yozuv tasdiqlandi', '{staff}, {time}. Vaqtdan 10 daqiqa oldin kelib turing.'], ru: ['Запись подтверждена', '{staff}, {time}. Приходите за 10 минут до начала.'] },
  booking_waiting: { uz: ['Yozuv yuborildi', '{staff} tasdiqlashini kuting — {time}'], ru: ['Запись отправлена', 'Ожидайте подтверждения от {staff} — {time}'] },
  booking_rejected: { uz: ['Usta yozuvni qabul qilmadi', '{staff}, {time}. Boshqa vaqt tanlang.'], ru: ['Мастер отклонил запись', '{staff}, {time}. Выберите другое время.'] },
  booking_expired: { uz: ['Yozuv tasdiqlanmadi', '{staff} javob bermadi. Boshqa vaqt yoki ustani tanlang.'], ru: ['Запись не подтверждена', '{staff} не ответил. Выберите другое время или мастера.'] },
  cancelled_by_staff: { uz: ['Usta yozuvni bekor qildi', '{staff}, {time}. {reason}'], ru: ['Мастер отменил запись', '{staff}, {time}. {reason}'] },
  cancelled_by_client: { uz: ['Mijoz yozuvni bekor qildi', '{name} — {time}'], ru: ['Клиент отменил запись', '{name} — {time}'] },
  rescheduled: { uz: ['Vaqtingiz o\'zgartirildi', '{staff}: {old} → {time}'], ru: ['Время записи изменено', '{staff}: {old} → {time}'] },
  reminder: { uz: ['Yozuvingizga {min} daqiqa qoldi', '{staff}, {time}. Kelasizmi? 10 daqiqa oldin kelib turing.'], ru: ['До записи {min} минут', '{staff}, {time}. Вы придёте? Будьте на месте за 10 минут.'] },
  attendance_request: { uz: ['Usta so\'rayapti: kelasizmi?', '{staff}, {time}. Iltimos, javob bering.'], ru: ['Мастер спрашивает: вы придёте?', '{staff}, {time}. Пожалуйста, ответьте.'] },
  attendance_yes: { uz: ['Mijoz kelishini tasdiqladi', '{name} — {time}'], ru: ['Клиент подтвердил визит', '{name} — {time}'] },
  attendance_no: { uz: ['Mijoz kelmasligini bildirdi', '{name} — {time}. Yozuv bekor qilindi.'], ru: ['Клиент не придёт', '{name} — {time}. Запись отменена.'] },
  arrival_prompt: { uz: ['Mijoz keldimi?', '{name} — {time}. {min} daqiqada "Keldi" belgilanmasa yozuv bekor bo\'ladi.'], ru: ['Клиент пришёл?', '{name} — {time}. Если не отметить «Пришёл» за {min} мин, запись отменится.'] },
  no_show_client: { uz: ['Yozuv bekor qilindi', 'Siz {time} dagi yozuvga kelmadingiz ({staff}).'], ru: ['Запись отменена', 'Вы не пришли на запись в {time} ({staff}).'] },
  no_show_staff: { uz: ['Mijoz kelmadi', '{name} — {time}. Yozuv avtomatik bekor qilindi.'], ru: ['Клиент не пришёл', '{name} — {time}. Запись отменена автоматически.'] },
  delay: { uz: ['Usta biroz kechikmoqda', '{staff}: taxminan {time} da boshlanadi.'], ru: ['Мастер немного задерживается', '{staff}: начнёт примерно в {time}.'] },
  review_prompt: { uz: ['Xizmat qanday bo\'ldi?', '{staff} ishini baholang.'], ru: ['Как прошёл визит?', 'Оцените работу мастера {staff}.'] },
  review_new: { uz: ['Yangi baho: {rating} ★', '{name}: {text}'], ru: ['Новый отзыв: {rating} ★', '{name}: {text}'] },
  business_approved: { uz: ['Saloningiz tasdiqlandi', '{name} endi mijozlarga ko\'rinadi.'], ru: ['Салон одобрен', '{name} теперь виден клиентам.'] },
  business_rejected: { uz: ['Salon tasdiqlanmadi', '{name}. Sabab: {reason}'], ru: ['Салон не одобрен', '{name}. Причина: {reason}'] },
  business_suspended: { uz: ['Salon vaqtincha to\'xtatildi', '{name}. Sabab: {reason}'], ru: ['Салон приостановлен', '{name}. Причина: {reason}'] },
  staff_joined: { uz: ['Yangi usta qo\'shildi', '{name} saloningizga qo\'shildi.'], ru: ['Новый мастер', '{name} присоединился к салону.'] },
};

const fill = (s: string, p: P) => s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? '')).trim();

export async function notifyUser(d: Db, userId: string | null | undefined, key: string, params: P = {}, data: Record<string, unknown> = {}) {
  if (!userId) return;
  const u = await d.one<{ locale: string }>(`select locale from users where id = $1`, [userId]);
  if (!u) return;
  const m = M[key]?.[u.locale === 'ru' ? 'ru' : 'uz'] ?? [key, ''];
  await d.q(`insert into notifications (user_id, type, title, body, data) values ($1,$2,$3,$4,$5)`,
    [userId, key, fill(m[0], params), fill(m[1], params), JSON.stringify(data)]);
  // Tranzaksiya yakunlangach yetib borishi uchun biroz kechiktiriladi
  setTimeout(() => publish(`user:${userId}`, { type: 'notify', appointmentId: data.appointmentId as string | undefined }), 150);
}

export function fmtTime(iso: string | number, tz: string): string {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}
export function fmtDateTime(iso: string | number, tz: string): string {
  return new Intl.DateTimeFormat('ru-RU', { timeZone: tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
}
void db;
