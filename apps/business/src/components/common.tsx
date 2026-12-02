import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { ArrowLeft, Check, EyeOff, KeyRound, Users } from 'lucide-react';
import type { FinanceMode, ServiceTemplate } from '@as/shared';
import { addDays, Button, cx, dayNumber, Empty, fmtDuration, fmtMoney, fmtTime, IconButton, localDate, Sheet, Spinner, weekdayName, weekdayOf } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';

/** Ichki sahifa: orqaga tugmasi va sarlavha */
export function Page({ title, back = '/more', action, children }: { title: ReactNode; back?: string | null; action?: ReactNode; children: ReactNode }) {
  const nav = useNavigate();
  const t = useT();
  return (
    <div className="space-y-5 px-4 pb-6 pt-3">
      <div className="flex items-center gap-1">
        {back && <IconButton label={t('back')} onClick={() => nav(back)} className="-ml-2"><ArrowLeft className="size-5" /></IconButton>}
        <h1 className="min-w-0 flex-1 truncate text-xl font-extrabold">{title}</h1>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Gorizontal kunlar lentasi */
export function DayStrip({ value, onChange, days = 30 }: { value: string; onChange: (d: string) => void; days?: number }) {
  const today = localDate();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { ref.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [value]);
  return (
    <div ref={ref} className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1">
      {Array.from({ length: days }, (_, i) => addDays(today, i)).map((d) => {
        const wd = weekdayOf(d);
        return (
          <button key={d} type="button" aria-pressed={d === value} onClick={() => onChange(d)}
            className={cx('flex h-16 w-12 shrink-0 flex-col items-center justify-center rounded-2xl border text-sm transition active:scale-95',
              d === value ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface', wd === 7 && d !== value && 'text-danger')}>
            <span className="text-[11px] font-semibold opacity-80">{weekdayName(wd, true)}</span>
            <span className="text-lg font-extrabold tnum">{dayNumber(d)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Bo'sh vaqtlar to'ri */
export function SlotPicker({ date, durationMin, excludeId, value, onChange }:
  { date: string; durationMin: number; excludeId?: string; value: string | null; onChange: (iso: string) => void }) {
  const t = useT();
  const q = useQuery({
    queryKey: ['slots', date, durationMin, excludeId ?? ''],
    queryFn: () => api.get<{ slots: string[] }>(`/biz/slots?date=${date}&durationMin=${durationMin}${excludeId ? `&excludeId=${excludeId}` : ''}`),
    enabled: durationMin >= 5,
  });
  if (q.isLoading) return <div className="grid h-24 place-items-center"><Spinner /></div>;
  if (!q.data?.slots.length) return <p className="rounded-2xl bg-surface-2 px-4 py-5 text-center text-sm text-muted">{t('slots.none')}</p>;
  return (
    <div className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto">
      {q.data.slots.map((s) => (
        <button key={s} type="button" aria-pressed={s === value} onClick={() => onChange(s)}
          className={cx('h-11 rounded-xl border text-sm font-bold tnum transition active:scale-95',
            s === value ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface hover:bg-surface-2')}>
          {fmtTime(s)}
        </button>
      ))}
    </div>
  );
}

/** Hisob-kitob rejimini tanlash kartochkalari */
export function FinanceCards({ value, onChange }: { value: FinanceMode; onChange: (m: FinanceMode) => void }) {
  const t = useT();
  const items: { mode: FinanceMode; icon: ReactNode }[] = [
    { mode: 'shared', icon: <Users /> }, { mode: 'rent', icon: <KeyRound /> }, { mode: 'private', icon: <EyeOff /> },
  ];
  return (
    <div className="space-y-2.5" role="radiogroup">
      {items.map(({ mode, icon }) => (
        <button key={mode} type="button" role="radio" aria-checked={value === mode} onClick={() => onChange(mode)}
          className={cx('flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition active:scale-[0.99]',
            value === mode ? 'border-brand bg-brand-soft' : 'border-line bg-surface')}>
          <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5', value === mode ? 'bg-brand text-on-brand' : 'bg-surface-2 text-muted')}>{icon}</span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">{t(`fin.${mode}`)}</span>
            <span className="block text-[13px] leading-snug text-muted">{t(`fin.${mode}.hint`)}</span>
          </span>
          {value === mode && <Check className="mt-1 size-5 shrink-0 text-brand" />}
        </button>
      ))}
    </div>
  );
}

/** Shablon xizmatlarni belgilash */
export function TemplatePick({ templates, value, onChange }: { templates: ServiceTemplate[]; value: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div className="space-y-2">
      {templates.map((x) => {
        const on = value.includes(x.id);
        return (
          <button key={x.id} type="button" aria-pressed={on} onClick={() => onChange(on ? value.filter((i) => i !== x.id) : [...value, x.id])}
            className={cx('flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition active:scale-[0.99]', on ? 'border-brand bg-brand-soft' : 'border-line bg-surface')}>
            <span className={cx('grid size-6 shrink-0 place-items-center rounded-lg border-2', on ? 'border-brand bg-brand text-on-brand' : 'border-line')}>{on && <Check className="size-4" />}</span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{x.name}</span>
            <span className="shrink-0 text-right text-[13px] text-muted tnum">{fmtMoney(x.price)}<br />{fmtDuration(x.durationMin)}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Tasdiqlash oynasi: const [ask, el] = useConfirm(); ask({ title, text, onYes }) */
export interface ConfirmOpts { title: string; text?: string; yes?: string; danger?: boolean; onYes: () => void | Promise<void> }
export function useConfirm(): [(o: ConfirmOpts) => void, ReactNode] {
  const t = useT();
  const [o, setO] = useState<ConfirmOpts | null>(null);
  const [busy, setBusy] = useState(false);
  const el = (
    <Sheet open={!!o} onClose={() => setO(null)} title={o?.title}
      footer={<div className="flex gap-3">
        <Button variant="secondary" block onClick={() => setO(null)}>{t('no')}</Button>
        <Button variant={o?.danger ? 'danger' : 'primary'} block loading={busy}
          onClick={async () => { setBusy(true); try { await o!.onYes(); } finally { setBusy(false); setO(null); } }}>{o?.yes ?? t('yes')}</Button>
      </div>}>
      {o?.text && <p className="text-[15px] leading-relaxed text-muted">{o.text}</p>}
    </Sheet>
  );
  return [setO, el];
}

export function Loading({ empty, text }: { empty?: boolean; text?: string }) {
  return empty ? <Empty title={text ?? ''} /> : <div className="grid h-40 place-items-center"><Spinner className="size-8" /></div>;
}

export const timeToMin = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + (m || 0); };
export const minToTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
