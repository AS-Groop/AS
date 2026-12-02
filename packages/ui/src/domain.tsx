// Ilovalar uchun umumiy domen yordamchilari: holat nomlari, jonli yangilanish, geolokatsiya.
import { useEffect, useRef, useState } from 'react';
import type { AppointmentStatus, StaffLive, StaffLiveState } from '@as/shared';
import type { Api } from './api.ts';
import { Badge, type Tone } from './components.tsx';
import { fmtDuration, fmtTime, minutesUntil } from './format.ts';
import { createI18n } from './i18n.ts';

const { t, useT } = createI18n({
  uz: {
    'live.free': 'Hozir bo\'sh', 'live.busy': 'Band', 'live.on_break': 'Tanaffusda', 'live.off_today': 'Bugun ishlamaydi',
    'live.closed': 'Yopiq', 'live.unknown': 'Jonli ma\'lumot yo\'q',
    'live.wait': '~{time} kutish', 'live.queue': 'Navbatda {n} kishi', 'live.freeAt': '{time} da bo\'shaydi', 'live.next': 'Eng yaqin: {time}',
    'st.pending': 'Tasdiq kutilmoqda', 'st.confirmed': 'Tasdiqlangan', 'st.in_progress': 'Jarayonda', 'st.completed': 'Tugallangan',
    'st.cancelled_by_client': 'Mijoz bekor qildi', 'st.cancelled_by_staff': 'Usta bekor qildi', 'st.rejected': 'Rad etilgan',
    'st.expired': 'Muddati o\'tgan', 'st.no_show': 'Kelmadi',
    'pay.cash': 'Naqd', 'pay.card': 'Karta', 'pay.transfer': 'O\'tkazma',
  },
  ru: {
    'live.free': 'Свободен', 'live.busy': 'Занят', 'live.on_break': 'Перерыв', 'live.off_today': 'Сегодня не работает',
    'live.closed': 'Закрыто', 'live.unknown': 'Нет данных',
    'live.wait': 'ждать ~{time}', 'live.queue': 'В очереди: {n}', 'live.freeAt': 'освободится в {time}', 'live.next': 'Ближайшее: {time}',
    'st.pending': 'Ожидает подтверждения', 'st.confirmed': 'Подтверждена', 'st.in_progress': 'Идёт', 'st.completed': 'Завершена',
    'st.cancelled_by_client': 'Отменил клиент', 'st.cancelled_by_staff': 'Отменил мастер', 'st.rejected': 'Отклонена',
    'st.expired': 'Истекла', 'st.no_show': 'Не пришёл',
    'pay.cash': 'Наличные', 'pay.card': 'Карта', 'pay.transfer': 'Перевод',
  },
});

export const LIVE_TONE: Record<StaffLiveState, Tone> = { free: 'ok', busy: 'warn', on_break: 'info', off_today: 'neutral', closed: 'neutral', unknown: 'neutral' };
/** Xarita pini rangi */
export const LIVE_COLOR: Record<StaffLiveState, string> = { free: '#15803d', busy: '#c2410c', on_break: '#1d4ed8', off_today: '#78716c', closed: '#78716c', unknown: '#78716c' };

export const liveLabel = (s: StaffLiveState) => t(`live.${s}`);
export const statusLabel = (s: AppointmentStatus) => t(`st.${s}`);
export const paymentLabel = (p: 'cash' | 'card' | 'transfer') => t(`pay.${p}`);

export const STATUS_TONE: Record<AppointmentStatus, Tone> = {
  pending: 'warn', confirmed: 'brand', in_progress: 'ok', completed: 'neutral',
  cancelled_by_client: 'danger', cancelled_by_staff: 'danger', rejected: 'danger', expired: 'neutral', no_show: 'danger',
};

export function StatusBadge({ status }: { status: AppointmentStatus }) {
  useT();
  return <Badge tone={STATUS_TONE[status]}>{statusLabel(status)}</Badge>;
}

export function LiveBadge({ live }: { live: StaffLive }) {
  useT();
  return <Badge tone={LIVE_TONE[live.state]} dot>{liveLabel(live.state)}</Badge>;
}

/** "Navbatda 3 kishi · 16:10 da bo'shaydi" kabi qisqa izoh */
export function liveSummary(live: StaffLive): string {
  if (live.state === 'free') return live.queueCount ? t('live.queue', { n: live.queueCount }) : '';
  if ((live.state === 'busy' || live.state === 'on_break') && live.freeAt) {
    const wait = t('live.wait', { time: fmtDuration(minutesUntil(live.freeAt)) });
    return live.queueCount > 1 ? `${t('live.queue', { n: live.queueCount })} · ${wait}` : wait;
  }
  if (live.nextSlot) return t('live.next', { time: fmtTime(live.nextSlot) });
  return '';
}

/**
 * Server hodisalariga (SSE) ulanadi. Hodisa kelganda yoki ulanish tiklanganda onEvent chaqiriladi —
 * ilova ma'lumotni REST orqali qayta oladi (hodisa tarkibiga tayanmaydi).
 */
export function useEvents(api: Api, staffIds: string[], onEvent: () => void, enabled = true) {
  const cb = useRef(onEvent); cb.current = onEvent;
  const key = staffIds.slice().sort().join(',');
  const token = api.getToken();
  useEffect(() => {
    if (!enabled || (!key && !token)) return;
    let es: EventSource | null = null; let timer: ReturnType<typeof setTimeout> | undefined; let closed = false; let first = true;
    const open = () => {
      es = new EventSource(api.eventsUrl(key ? key.split(',') : []));
      es.onopen = () => { if (!first) cb.current(); first = false; };
      es.onmessage = () => cb.current();
      es.onerror = () => { es?.close(); if (!closed) timer = setTimeout(open, 4000); };
    };
    open();
    const onVisible = () => { if (document.visibilityState === 'visible') cb.current(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { closed = true; clearTimeout(timer); es?.close(); document.removeEventListener('visibilitychange', onVisible); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, token, enabled]);
}

/** Har N soniyada qayta chizish (taxminiy vaqtlar "yashab" turishi uchun) */
export function useTick(seconds = 30) {
  const [, set] = useState(0);
  useEffect(() => { const i = setInterval(() => set((n) => n + 1), seconds * 1000); return () => clearInterval(i); }, [seconds]);
}

export type GeoState = { pos: [number, number] | null; status: 'idle' | 'asking' | 'ok' | 'denied' };
/** Foydalanuvchi joylashuvi; rad etilsa pos = null (ilova shunda ham ishlaydi) */
export function useGeo(auto = true): GeoState & { ask: () => void } {
  const [state, setState] = useState<GeoState>({ pos: null, status: 'idle' });
  const ask = () => {
    if (!navigator.geolocation) return setState({ pos: null, status: 'denied' });
    setState((s) => ({ ...s, status: 'asking' }));
    navigator.geolocation.getCurrentPosition(
      (p) => setState({ pos: [p.coords.latitude, p.coords.longitude], status: 'ok' }),
      () => setState({ pos: null, status: 'denied' }),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60_000 },
    );
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (auto) ask(); }, []);
  return { ...state, ask };
}
