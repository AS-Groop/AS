// Usta jadvali, jonli holat va bo'sh vaqtlarni bazadan yuklab hisoblaydi.
import type { StaffLive, WorkingHour } from '@as/shared';
import type { Db } from '../db.ts';
import { config } from '../config.ts';
import {
  computeEta, generateSlots, nearestStart, queueChain, subtractIntervals, mergeIntervals,
  MIN, type EtaInput, type EtaResult, type Interval,
} from '../domain/schedule.ts';
import { addDays, localDate, localMidnight, weekdayOf } from '../domain/tz.ts';

export interface StaffRow {
  id: string; user_id: string; business_id: string; tz: string; display_name: string; status: string;
  slot_step_min: number; buffer_min: number; max_advance_days: number;
  auto_confirm: boolean; accepts_online: boolean; auto_no_show: boolean; last_activity_at: string;
}
export interface ApptLite {
  id: string; status: 'pending' | 'confirmed' | 'in_progress'; start: number; end: number;
  actualStart: number | null; durationMin: number; clientUserId: string | null;
}
export interface Sched {
  staff: StaffRow; hours: WorkingHour[];
  off: (Interval & { kind: string })[];
  appts: ApptLite[];
}

const DAY = 24 * 60 * MIN;

/** Ustalar jadvalini [from, to] oynasi uchun yuklaydi */
export async function loadSched(d: Db, staffIds: string[], from: number, to: number): Promise<Map<string, Sched>> {
  const map = new Map<string, Sched>();
  if (!staffIds.length) return map;
  const [staff, hours, off, appts] = await Promise.all([
    d.q<StaffRow>(`select s.*, b.timezone as tz from staff_members s join businesses b on b.id = s.business_id where s.id = any($1)`, [staffIds]),
    d.q(`select staff_id, weekday, start_min, end_min from working_hours where staff_id = any($1) order by weekday, start_min`, [staffIds]),
    d.q(`select staff_id, starts_at, ends_at, kind from time_off where staff_id = any($1) and ends_at > $2 and starts_at < $3`,
      [staffIds, new Date(from - DAY), new Date(to)]),
    d.q(`select id, staff_id, status, scheduled_start, scheduled_end, actual_start, total_duration_min, client_user_id
         from appointments where staff_id = any($1) and status in ('pending','confirmed','in_progress')
           and scheduled_end > $2 and scheduled_start < $3 order by scheduled_start`,
      [staffIds, new Date(from - DAY), new Date(to)]),
  ]);
  for (const s of staff) map.set(s.id, { staff: s, hours: [], off: [], appts: [] });
  for (const h of hours) map.get(h.staff_id)?.hours.push({ weekday: h.weekday, startMin: h.start_min, endMin: h.end_min });
  for (const o of off) map.get(o.staff_id)?.off.push({ start: Date.parse(o.starts_at), end: Date.parse(o.ends_at), kind: o.kind });
  for (const a of appts) map.get(a.staff_id)?.appts.push({
    id: a.id, status: a.status, start: Date.parse(a.scheduled_start), end: Date.parse(a.scheduled_end),
    actualStart: a.actual_start ? Date.parse(a.actual_start) : null, durationMin: a.total_duration_min, clientUserId: a.client_user_id,
  });
  return map;
}

export async function loadOne(d: Db, staffId: string, from: number, to: number): Promise<Sched | undefined> {
  return (await loadSched(d, [staffId], from, to)).get(staffId);
}

/** Berilgan mahalliy sanadagi ish oraliqlari (UTC ms) */
export function workIntervals(s: Sched, date: string): Interval[] {
  const mid = localMidnight(date, s.staff.tz);
  const wd = weekdayOf(date);
  return s.hours.filter((h) => h.weekday === wd).map((h) => ({ start: mid + h.startMin * MIN, end: mid + h.endMin * MIN }));
}

export function etaFor(s: Sched, now: number, until?: number): EtaResult[] {
  const items: EtaInput[] = s.appts
    .filter((a) => a.status !== 'pending' && (until === undefined || a.start < until))
    .map((a) => ({ id: a.id, status: a.status, scheduledStart: a.start, durationMin: a.durationMin, actualStart: a.actualStart }));
  return computeEta(now, items, s.staff.buffer_min);
}

/** Sana uchun bo'sh oraliqlar: ish vaqti − tanaffus/dam − faol yozuvlar − cho'zilgan joriy xizmat */
export function freeGaps(s: Sched, date: string, now: number, excludeApptId?: string): Interval[] {
  const buf = s.staff.buffer_min * MIN;
  const busy: Interval[] = [
    ...s.off,
    ...s.appts.filter((a) => a.id !== excludeApptId).map((a) => ({ start: a.start, end: a.end + buf })),
  ];
  const current = s.appts.find((a) => a.status === 'in_progress' && a.id !== excludeApptId);
  if (current) {
    const e = etaFor(s, now).find((x) => x.id === current.id);
    if (e) busy.push({ start: Math.min(current.start, e.estimatedStart), end: e.estimatedEnd + buf });
  }
  return subtractIntervals(workIntervals(s, date), busy);
}

export function slotsFor(s: Sched, date: string, durationMin: number, now: number, opts: { leadMin: number; excludeApptId?: string }): number[] {
  const notBefore = now + opts.leadMin * MIN;
  return generateSlots(freeGaps(s, date, now, opts.excludeApptId), durationMin, s.staff.slot_step_min, notBefore);
}

/** Bugundan boshlab bir necha kun ichida eng yaqin bo'sh joy */
export function findNearest(s: Sched, durationMin: number, now: number, leadMin: number, days = 2): number | null {
  const today = localDate(now, s.staff.tz);
  for (let i = 0; i < days; i++) {
    // Kecha boshlanib yarim tundan o'tadigan smena ham hisobga olinadi
    const dates = i === 0 ? [addDays(today, -1), today] : [addDays(today, i)];
    for (const date of dates) {
      const t = nearestStart(freeGaps(s, date, now), durationMin, now + leadMin * MIN);
      if (t !== null) return t;
    }
  }
  return null;
}

export function computeLive(s: Sched, now: number): StaffLive {
  const tz = s.staff.tz;
  const today = localDate(now, tz);
  const todayWork = workIntervals(s, today);
  const work = mergeIntervals([...workIntervals(s, addDays(today, -1)), ...todayWork]);
  const inWork = work.find((w) => w.start <= now && now < w.end);
  const offNow = s.off.find((o) => o.start <= now && now < o.end);
  const current = s.appts.find((a) => a.status === 'in_progress');

  let state: StaffLive['state'];
  if (current) state = 'busy';
  else if (!inWork) state = todayWork.length ? 'closed' : 'off_today';
  else if (offNow) state = offNow.kind === 'day_off' ? 'off_today' : offNow.kind === 'finished' ? 'closed' : 'on_break';
  else state = 'free';

  // Eskirgan ma'lumot: usta uzoq vaqt ilovaga kirmagan va muddati o'tgan yozuv osilib turibdi
  if (state === 'free' || state === 'on_break') {
    const stale = now - Date.parse(s.staff.last_activity_at) > config.rules.staleActivityMin * MIN;
    const overdue = s.appts.some((a) => a.status === 'confirmed' && a.start < now - 30 * MIN);
    if (stale && overdue) state = 'unknown';
  }

  let queueCount = 0; let freeAt: number | null = null;
  if (state === 'busy' || state === 'free' || state === 'on_break') {
    const endOfWork = inWork?.end ?? now + DAY;
    const chainStart = state === 'on_break' && offNow ? offNow.end : now;
    const chain = queueChain(chainStart, etaFor(s, now, endOfWork));
    queueCount = chain.count;
    freeAt = chain.freeAt ?? (state === 'on_break' && offNow ? offNow.end : null);
  }

  const nextSlot = s.staff.accepts_online && s.staff.status === 'active'
    ? findNearest(s, s.staff.slot_step_min, now, config.rules.clientLeadMin, 3) : null;

  return {
    state, queueCount,
    freeAt: freeAt ? new Date(freeAt).toISOString() : null,
    nextSlot: nextSlot ? new Date(nextSlot).toISOString() : null,
  };
}
