import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { WorkingHour } from '@as/shared';
import { Button, Card, cx, Input, PageLoader, toast, toastError, Toggle, weekdayName } from '@as/ui';
import { api, refresh } from '../api.ts';
import { useT } from '../i18n.ts';
import { minToTime, Page, timeToMin } from '../components/common.tsx';

interface DayRow { on: boolean; start: string; end: string; lunch: boolean; ls: string; le: string }
const DEFAULT: DayRow = { on: false, start: '09:00', end: '21:00', lunch: false, ls: '13:00', le: '14:00' };

function toRows(hours: WorkingHour[]): DayRow[] {
  return [1, 2, 3, 4, 5, 6, 7].map((wd) => {
    const h = hours.filter((x) => x.weekday === wd).sort((a, b) => a.startMin - b.startMin);
    if (!h.length) return { ...DEFAULT };
    const last = h[h.length - 1];
    const row: DayRow = { ...DEFAULT, on: true, start: minToTime(h[0].startMin), end: minToTime(Math.min(last.endMin, 1439)) };
    if (h.length > 1) { row.lunch = true; row.ls = minToTime(h[0].endMin); row.le = minToTime(h[1].startMin); }
    return row;
  });
}
function rowError(r: DayRow): boolean {
  if (!r.on) return false;
  const s = timeToMin(r.start), e = timeToMin(r.end);
  if (!(e > s)) return true;
  if (r.lunch) { const a = timeToMin(r.ls), b = timeToMin(r.le); if (!(s < a && a < b && b < e)) return true; }
  return false;
}
function toHours(rows: DayRow[]): WorkingHour[] {
  return rows.flatMap((r, i) => {
    if (!r.on) return [];
    const wd = i + 1, s = timeToMin(r.start), e = timeToMin(r.end);
    return r.lunch
      ? [{ weekday: wd, startMin: s, endMin: timeToMin(r.ls) }, { weekday: wd, startMin: timeToMin(r.le), endMin: e }]
      : [{ weekday: wd, startMin: s, endMin: e }];
  });
}

export function Hours() {
  const t = useT();
  const q = useQuery({ queryKey: ['hours'], queryFn: () => api.get<WorkingHour[]>('/biz/hours') });
  const [rows, setRows] = useState<DayRow[] | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (q.data && !rows) setRows(toRows(q.data)); }, [q.data, rows]);
  if (!rows) return <Page title={t('more.hours')}><PageLoader /></Page>;

  const set = (i: number, patch: Partial<DayRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const bad = rows.some(rowError);
  const copyAll = () => setRows(rows.map(() => ({ ...rows[0] })));

  async function save() {
    setBusy(true);
    try { await api.put('/biz/hours', toHours(rows!)); toast(t('saved'), 'ok'); await refresh(); }
    catch (e) { toastError(e); } finally { setBusy(false); }
  }

  return (
    <Page title={t('more.hours')}>
      <p className="-mt-2 text-sm text-muted">{t('hrs.intro')}</p>
      <div className="space-y-2.5">
        {rows.map((r, i) => (
          <Card key={i} className={cx('px-4 py-2', rowError(r) && 'ring-2 ring-danger')}>
            <Toggle checked={r.on} onChange={(on) => set(i, { on })} label={weekdayName(i + 1)} hint={r.on ? undefined : t('hrs.off')} />
            {r.on && (
              <div className="space-y-2 pb-2">
                <div className="grid grid-cols-2 gap-2">
                  <Input type="time" aria-label={t('from')} value={r.start} onChange={(e) => set(i, { start: e.target.value })} />
                  <Input type="time" aria-label={t('to')} value={r.end} onChange={(e) => set(i, { end: e.target.value })} />
                </div>
                <label className="flex items-center gap-2 text-sm font-semibold text-muted">
                  <input type="checkbox" className="size-4 accent-[var(--color-brand)]" checked={r.lunch} onChange={(e) => set(i, { lunch: e.target.checked })} />{t('hrs.lunch')}
                </label>
                {r.lunch && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input type="time" aria-label={t('from')} value={r.ls} onChange={(e) => set(i, { ls: e.target.value })} />
                    <Input type="time" aria-label={t('to')} value={r.le} onChange={(e) => set(i, { le: e.target.value })} />
                  </div>
                )}
                {rowError(r) && <p className="text-xs font-semibold text-danger">{t('hrs.bad')}</p>}
                {i === 0 && <button type="button" onClick={copyAll} className="text-sm font-bold text-brand">{t('hrs.copy')}</button>}
              </div>
            )}
          </Card>
        ))}
      </div>
      <p className="text-xs text-faint">{t('hrs.hint')}</p>
      <Button size="lg" block disabled={bad} loading={busy} onClick={save}>{t('save')}</Button>
    </Page>
  );
}
