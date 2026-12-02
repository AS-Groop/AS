import { useState } from 'react';
import { AlertTriangle, Check, MoreHorizontal, PenLine, Smartphone, Footprints } from 'lucide-react';
import type { Appointment } from '@as/shared';
import { Badge, Button, Card, cx, fmtDuration, fmtMoney, fmtTime, IconButton, StatusBadge } from '@as/ui';
import { act } from '../api.ts';
import { useT } from '../i18n.ts';

export const apptServices = (a: Appointment) => a.services.map((s) => s.name).join(', ');

export function SourceIcon({ a }: { a: Appointment }) {
  const t = useT();
  const I = a.source === 'client_app' ? Smartphone : a.source === 'staff_walk_in' ? Footprints : PenLine;
  return <span title={t(`src.${a.source}`)} className="inline-flex items-center gap-1 text-xs font-semibold text-faint"><I className="size-3.5" />{t(`src.${a.source}`)}</span>;
}

/** Navbatdagi (pending/confirmed) yozuv kartochkasi */
export function QueueCard({ a, onMore, canStart }: { a: Appointment; onMore: () => void; canStart: boolean }) {
  const t = useT();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (action: string) => { setBusy(action); await act(a.id, action); setBusy(null); };
  const shifted = a.estimatedStart && Math.abs(Date.parse(a.estimatedStart) - Date.parse(a.scheduledStart)) >= 5 * 60_000;
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0 text-center">
          <div className="text-lg font-extrabold leading-tight tnum">{fmtTime(a.scheduledStart)}</div>
          {shifted && <div className="text-xs font-bold text-warn tnum">~{fmtTime(a.estimatedStart!)}</div>}
          <div className="mt-0.5 text-[11px] text-faint tnum">{fmtDuration(a.totalDurationMin)}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-[15px] font-bold">{a.clientName || t('client')}</span>
            {(a.clientNoShows ?? 0) >= 1 && (
              <span title={t('q.noShows', { n: a.clientNoShows! })} className="inline-flex shrink-0 items-center gap-0.5 text-xs font-bold text-danger">
                <AlertTriangle className="size-3.5" />{a.clientNoShows}
              </span>
            )}
          </div>
          <div className="truncate text-sm text-muted">{apptServices(a)}</div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-sm font-bold tnum">{fmtMoney(a.totalPrice)}</span>
            <SourceIcon a={a} />
            {a.status === 'pending' && <Badge tone="warn">{t('q.pending')}</Badge>}
            {a.arrivedAt ? <Badge tone="ok"><Check className="size-3" />{t('q.arrived')}</Badge>
              : a.attendance === 'yes' ? <Badge tone="brand"><Check className="size-3" />{t('q.coming')}</Badge>
              : a.attendance === 'asked' ? <Badge tone="info">{t('q.asked')}</Badge> : null}
          </div>
          {a.clientNote && <p className="mt-1.5 rounded-xl bg-surface-2 px-3 py-1.5 text-[13px] text-muted">“{a.clientNote}”</p>}
        </div>
        <IconButton label={t('more')} onClick={onMore} className="-mr-2 -mt-1"><MoreHorizontal className="size-5" /></IconButton>
      </div>
      <div className="mt-3 flex gap-2">
        {a.status === 'pending' ? (
          <>
            <Button variant="danger" className="h-14 flex-1" loading={busy === 'reject'} onClick={() => run('reject')}>{t('a.reject')}</Button>
            <Button className="h-14 flex-[2]" loading={busy === 'confirm'} onClick={() => run('confirm')}>{t('a.confirm')}</Button>
          </>
        ) : (
          <>
            {!a.arrivedAt && <Button variant="soft" className="h-14 flex-1" loading={busy === 'arrived'} onClick={() => run('arrived')}>{t('a.arrived')}</Button>}
            <Button className="h-14 flex-[2]" disabled={!canStart} loading={busy === 'start'} onClick={() => run('start')}>{t('a.start')}</Button>
          </>
        )}
      </div>
    </Card>
  );
}

/** Tugagan/bekor bo'lgan yoki kalendardagi ixcham qator */
export function ApptRow({ a, onClick }: { a: Appointment; onClick?: () => void }) {
  const t = useT();
  const active = a.status === 'pending' || a.status === 'confirmed' || a.status === 'in_progress';
  return (
    <button type="button" disabled={!onClick} onClick={onClick}
      className={cx('flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left shadow-card', onClick && 'transition active:scale-[0.99]')}>
      <span className="w-12 shrink-0 text-[15px] font-extrabold tnum">{fmtTime(a.scheduledStart)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{a.clientName || t('client')}</span>
        <span className="block truncate text-[13px] text-muted">{apptServices(a)}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-bold tnum">{fmtMoney(a.status === 'completed' ? a.finalAmount : a.totalPrice)}</span>
        {!active || a.status !== 'confirmed' ? <StatusBadge status={a.status} /> : <span className="text-[11px] text-faint">{fmtDuration(a.totalDurationMin)}</span>}
      </span>
    </button>
  );
}
