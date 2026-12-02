// Navbat va bronning sof (yon ta'sirsiz) mantig'i. docs/03-QUEUE-BOOKING.md ga qarang.
// Barcha vaqtlar — UTC millisekund.

export interface Interval { start: number; end: number }
export const MIN = 60_000;

export function mergeIntervals(list: Interval[]): Interval[] {
  const sorted = list.filter((i) => i.end > i.start).sort((a, b) => a.start - b.start);
  const out: Interval[] = [];
  for (const i of sorted) {
    const last = out[out.length - 1];
    if (last && i.start <= last.end) last.end = Math.max(last.end, i.end);
    else out.push({ ...i });
  }
  return out;
}

/** base oraliqlardan busy oraliqlarni ayirish */
export function subtractIntervals(base: Interval[], busy: Interval[]): Interval[] {
  const b = mergeIntervals(busy);
  const out: Interval[] = [];
  for (const w of mergeIntervals(base)) {
    let cursor = w.start;
    for (const x of b) {
      if (x.end <= cursor) continue;
      if (x.start >= w.end) break;
      if (x.start > cursor) out.push({ start: cursor, end: x.start });
      cursor = Math.max(cursor, x.end);
    }
    if (cursor < w.end) out.push({ start: cursor, end: w.end });
  }
  return out;
}

export function ceilTo(ms: number, step: number): number {
  return Math.ceil(ms / step) * step;
}

/**
 * Bo'sh oraliqlar ichidan slot boshlanishlarini hosil qiladi.
 * Slotlar soat to'riga tekislanadi (stepMin), notBefore dan erta bo'lmaydi.
 */
export function generateSlots(gaps: Interval[], durationMin: number, stepMin: number, notBefore: number): number[] {
  const dur = durationMin * MIN, step = stepMin * MIN;
  const out: number[] = [];
  for (const g of gaps) {
    let t = ceilTo(Math.max(g.start, notBefore), step);
    // Oraliq boshi to'rga tushmasa ham, undan boshlash mumkin (vaqt bekor ketmasin)
    const first = ceilTo(Math.max(g.start, notBefore), 5 * MIN);
    if (first < t && first + dur <= g.end) out.push(first);
    for (; t + dur <= g.end; t += step) out.push(t);
  }
  return out;
}

/** Eng yaqin bo'sh joy: 5 daqiqaga yaxlitlanadi */
export function nearestStart(gaps: Interval[], durationMin: number, notBefore: number): number | null {
  const dur = durationMin * MIN;
  for (const g of gaps) {
    const t = ceilTo(Math.max(g.start, notBefore), 5 * MIN);
    if (t + dur <= g.end) return t;
  }
  return null;
}

export interface EtaInput {
  id: string;
  status: 'pending' | 'confirmed' | 'in_progress';
  scheduledStart: number;
  durationMin: number;
  actualStart: number | null;
}
export interface EtaResult { id: string; estimatedStart: number; estimatedEnd: number }

/**
 * Jonli taxmin. Kechikish keyingilarga uzatiladi, lekin usta oldinda ketsa ham
 * yozuv o'z vaqtidan oldinga surilmaydi (mijoz hali kelmagan).
 */
export function computeEta(now: number, items: EtaInput[], bufferMin = 0): EtaResult[] {
  const sorted = [...items].sort((a, b) => {
    if (a.status === 'in_progress') return -1;
    if (b.status === 'in_progress') return 1;
    return a.scheduledStart - b.scheduledStart;
  });
  const out: EtaResult[] = [];
  let cursor = now;
  let hasCurrent = false;
  for (const it of sorted) {
    const dur = it.durationMin * MIN;
    if (it.status === 'in_progress') {
      const start = it.actualStart ?? it.scheduledStart;
      let end = start + dur;
      // Xizmat rejadan cho'zilgan — taxminan yana 5 daqiqa
      if (end <= now) end = now + 5 * MIN;
      out.push({ id: it.id, estimatedStart: start, estimatedEnd: end });
      cursor = end + bufferMin * MIN;
      hasCurrent = true;
      continue;
    }
    const start = Math.max(cursor, it.scheduledStart);
    const end = start + dur;
    out.push({ id: it.id, estimatedStart: start, estimatedEnd: end });
    cursor = end + bufferMin * MIN;
  }
  void hasCurrent;
  return out;
}

/**
 * Uzluksiz navbat zanjiri: hozirdan boshlab oralarida gapMin dan katta bo'shliq
 * bo'lmagan yozuvlar. Kechki alohida bron zanjirga kirmaydi.
 */
export function queueChain(now: number, eta: EtaResult[], gapMin = 15): { count: number; freeAt: number | null } {
  let cursor = now, count = 0;
  for (const e of [...eta].sort((a, b) => a.estimatedStart - b.estimatedStart)) {
    if (e.estimatedStart - cursor > gapMin * MIN) break;
    count++;
    cursor = Math.max(cursor, e.estimatedEnd);
  }
  return { count, freeAt: count ? cursor : null };
}
