import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { CalendarCheck, CalendarClock, CalendarDays, CircleDollarSign, Hourglass, MessageSquareText, Scissors, Store, UserX, Users } from 'lucide-react';
import type { AdminStats } from '@as/shared';
import { cx, fmtMoney, fmtMoneyShort, PageLoader } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';
import { PageHeader, QueryError } from '../ui.tsx';

function Stat({ icon, label, value, hint, highlight, onClick }: {
  icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; highlight?: boolean; onClick?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className={cx('text-[13px] font-semibold', highlight ? 'text-warn' : 'text-muted')}>{label}</span>
        <span className={cx('grid size-8 place-items-center rounded-lg [&>svg]:size-4', highlight ? 'bg-warn text-white' : 'bg-surface-2 text-muted')}>{icon}</span>
      </div>
      <p className="mt-2 text-2xl font-extrabold tracking-tight tnum">{value}</p>
      <p className={cx('mt-0.5 min-h-4 text-xs', highlight ? 'font-semibold text-warn' : 'text-faint')}>{hint}</p>
    </>
  );
  const cls = cx('rounded-card p-4 text-left shadow-card', highlight ? 'bg-warn-soft ring-1 ring-warn/30' : 'bg-surface');
  return onClick
    ? <button type="button" onClick={onClick} className={cx(cls, 'transition hover:brightness-[0.98] active:scale-[0.99]')}>{body}</button>
    : <div className={cls}>{body}</div>;
}

/** 14 kunlik ustunli diagramma: yaratilgan va tugallangan yozuvlar */
function Chart({ data }: { data: AdminStats['byDay'] }) {
  const t = useT();
  const max = Math.max(1, ...data.map((d) => Math.max(d.created, d.completed)));
  const H = 160;
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">{t('d.chart')}</h2>
        <div className="flex items-center gap-4 text-xs font-semibold text-muted">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-info" />{t('d.created')}</span>
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand" />{t('d.completed')}</span>
        </div>
      </div>
      <div className="overflow-x-auto">
        <div className="flex min-w-[560px] items-end gap-1.5 border-b border-line" style={{ height: H + 22 }}>
          {data.map((d) => (
            <div key={d.date} className="flex flex-1 items-end justify-center gap-1" title={`${d.date}: ${d.created} / ${d.completed}`}>
              {([['bg-info', d.created], ['bg-brand', d.completed]] as const).map(([cls, v], i) => (
                <div key={i} className="flex w-1/2 max-w-5 flex-col items-center justify-end">
                  <span className="mb-0.5 text-[10px] font-bold leading-none text-muted tnum">{v || ''}</span>
                  <div className={cx('w-full rounded-t', cls)} style={{ height: Math.max(v ? 3 : 0, Math.round((v / max) * H)) }} />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex min-w-[560px] gap-1.5">
          {data.map((d) => <span key={d.date} className="flex-1 text-center text-[11px] text-faint tnum">{d.date.slice(8)}.{d.date.slice(5, 7)}</span>)}
        </div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const t = useT();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ['stats'], queryFn: () => api.get<AdminStats>('/admin/stats') });
  const s = q.data;
  const finished = s ? s.completedWeek + s.noShowWeek : 0;
  const rate = finished ? Math.round((s!.noShowWeek / finished) * 100) : 0;

  return (
    <>
      <PageHeader title={t('nav.dashboard')} onRefresh={() => q.refetch()} refreshing={q.isFetching} />
      {q.isError && <QueryError error={q.error} />}
      {!s ? (q.isLoading && <PageLoader />) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <Stat icon={<Hourglass />} label={t('d.pending')} value={s.businessesPending} highlight={s.businessesPending > 0}
              hint={s.businessesPending > 0 ? t('d.pendingHint') : undefined} onClick={() => nav('/businesses?status=pending_review')} />
            <Stat icon={<Store />} label={t('d.businesses')} value={s.businesses} onClick={() => nav('/businesses')} />
            <Stat icon={<Users />} label={t('d.users')} value={s.users} onClick={() => nav('/users')} />
            <Stat icon={<Scissors />} label={t('d.staff')} value={s.staff} />
            <Stat icon={<MessageSquareText />} label={t('d.reviews')} value={s.reviews} onClick={() => nav('/reviews')} />
            <Stat icon={<CalendarDays />} label={t('d.today')} value={s.appointmentsToday} onClick={() => nav('/appointments')} />
            <Stat icon={<CalendarClock />} label={t('d.week')} value={s.appointmentsWeek} hint={t('d.last7')} />
            <Stat icon={<CalendarCheck />} label={t('d.completedWeek')} value={s.completedWeek} hint={t('d.last7')} />
            <Stat icon={<UserX />} label={t('d.noShow')} value={s.noShowWeek} hint={t('d.noShowRate', { p: rate })} />
            <Stat icon={<CircleDollarSign />} label={t('d.revenue')} value={<span title={fmtMoney(s.revenueWeek)}>{fmtMoneyShort(s.revenueWeek)}</span>} hint={t('d.last7')} />
          </div>
          <Chart data={s.byDay} />
        </div>
      )}
    </>
  );
}
