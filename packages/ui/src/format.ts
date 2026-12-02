// Ko'rsatish formatlari. Hozircha yagona mintaqa — Asia/Tashkent (docs/04, 13-bo'lim).
import type { Locale } from '@as/shared';
import { getLocale } from './i18n.ts';

export const TZ = 'Asia/Tashkent';
const MIN = 60_000;

const MONTHS: Record<Locale, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
};
const WEEKDAYS: Record<Locale, string[]> = {
  uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
  ru: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'],
};
const WEEKDAYS_SHORT: Record<Locale, string[]> = {
  uz: ['Du', 'Se', 'Cho', 'Pa', 'Ju', 'Sha', 'Yak'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
};

const partsFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
function parts(v: string | number | Date) {
  const p: Record<string, string> = {};
  for (const x of partsFmt.formatToParts(new Date(v))) p[x.type] = x.value;
  return p;
}

/** 'YYYY-MM-DD' — Toshkent vaqti bo'yicha */
export function localDate(v: string | number | Date = Date.now()): string {
  const p = parts(v); return `${p.year}-${p.month}-${p.day}`;
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
/** 1 = dushanba ... 7 = yakshanba */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return wd === 0 ? 7 : wd;
}
/** Mahalliy sana + daqiqa -> ISO (Toshkent UTC+5, yozgi vaqt yo'q) */
export function localToIso(date: string, minutes: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - 5 * 60 * MIN + minutes * MIN).toISOString();
}
/** ISO -> kun boshidan daqiqalar (Toshkent) */
export function minutesOfDay(v: string | number | Date): number {
  const p = parts(v); return Number(p.hour) * 60 + Number(p.minute);
}

export function fmtTime(v: string | number | Date): string {
  const p = parts(v); return `${p.hour}:${p.minute}`;
}
export const fmtMinutes = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export function fmtDay(date: string, opts: { relative?: boolean; weekday?: boolean } = { relative: true, weekday: true }): string {
  const l = getLocale();
  const today = localDate();
  if (opts.relative !== false) {
    if (date === today) return l === 'ru' ? 'Сегодня' : 'Bugun';
    if (date === addDays(today, 1)) return l === 'ru' ? 'Завтра' : 'Ertaga';
    if (date === addDays(today, -1)) return l === 'ru' ? 'Вчера' : 'Kecha';
  }
  const [, m, d] = date.split('-').map(Number);
  const base = l === 'ru' ? `${d} ${MONTHS.ru[m - 1]}` : `${d}-${MONTHS.uz[m - 1]}`;
  return opts.weekday === false ? base : `${base}, ${WEEKDAYS[l][weekdayOf(date) - 1].toLowerCase()}`;
}
export const fmtDate = (v: string | number | Date, opts?: { relative?: boolean; weekday?: boolean }) => fmtDay(localDate(v), opts);
export const fmtDateTime = (v: string | number | Date) => `${fmtDay(localDate(v), { relative: true, weekday: false })}, ${fmtTime(v)}`;
export const weekdayName = (wd: number, short = false) => (short ? WEEKDAYS_SHORT : WEEKDAYS)[getLocale()][wd - 1];
export const dayNumber = (date: string) => Number(date.split('-')[2]);

export function fmtMoney(n: number | null | undefined, withUnit = true): string {
  if (n === null || n === undefined) return '—';
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return withUnit ? `${s} ${getLocale() === 'ru' ? 'сум' : 'so\'m'}` : s;
}
/** Qisqa pul: 1 250 000 -> 1,25 mln */
export function fmtMoneyShort(n: number): string {
  const l = getLocale();
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2).replace('.', ',')} ${l === 'ru' ? 'млн' : 'mln'}`;
  if (n >= 1000) return `${Math.round(n / 1000)} ${l === 'ru' ? 'тыс' : 'ming'}`;
  return String(n);
}

export function fmtDuration(min: number): string {
  const l = getLocale();
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  const H = l === 'ru' ? 'ч' : 'soat', M = l === 'ru' ? 'мин' : 'daq';
  if (!h) return `${m} ${M}`;
  return m ? `${h} ${H} ${m} ${M}` : `${h} ${H}`;
}
/** Hozirdan berilgan vaqtgacha necha daqiqa (manfiy bo'lmaydi) */
export const minutesUntil = (v: string | number | Date) => Math.max(0, Math.round((new Date(v).getTime() - Date.now()) / MIN));

export function fmtPhone(p: string | null | undefined): string {
  if (!p) return '';
  const m = p.match(/^\+998(\d{2})(\d{3})(\d{2})(\d{2})$/);
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : p;
}
export function fmtDistance(km: number | null | undefined): string {
  if (km === null || km === undefined) return '';
  const l = getLocale();
  return km < 1 ? `${Math.round(km * 1000 / 50) * 50} ${l === 'ru' ? 'м' : 'm'}` : `${km.toFixed(1).replace('.', ',')} ${l === 'ru' ? 'км' : 'km'}`;
}
export function fmtRelative(v: string | number | Date): string {
  const l = getLocale();
  const diff = Math.round((Date.now() - new Date(v).getTime()) / MIN);
  if (diff < 1) return l === 'ru' ? 'только что' : 'hozirgina';
  if (diff < 60) return l === 'ru' ? `${diff} мин назад` : `${diff} daq oldin`;
  if (diff < 24 * 60) return l === 'ru' ? `${Math.floor(diff / 60)} ч назад` : `${Math.floor(diff / 60)} soat oldin`;
  return fmtDate(v, { relative: true, weekday: false });
}
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';
