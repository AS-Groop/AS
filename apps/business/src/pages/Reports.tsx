import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import type { RentRow, Report } from '@as/shared';
import { addDays, Badge, Button, Card, cx, dayNumber, Empty, Field, fmtDay, fmtMoney, fmtMoneyShort, Input, localDate, NumberInput, PageLoader, paymentLabel, Row, Section, Segmented, Sheet, toastError, weekdayName, weekdayOf } from '@as/ui';
import { api, qc, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { TabHeader } from '../layout.tsx';

type Period = 'day' | 'week' | 'month';
type View = 'me' | 'all' | 'rent';

export function Reports() {
  const t = useT();
  const { staff, business } = useMember();
  const [period, setPeriod] = useState<Period>('day');
  const [view, setView] = useState<View>('me');
  const today = localDate();
  const from = period === 'day' ? today : period === 'week' ? addDays(today, -6) : `${today.slice(0, 8)}01`;
  const owner = staff.role === 'owner';
  const views: { value: View; label: string }[] = [{ value: 'me', label: t('rep.me') }];
  if (owner && business.financeMode === 'shared') views.push({ value: 'all', label: t('rep.all') });
  if (business.financeMode === 'rent') views.push({ value: 'rent', label: t('rep.rent') });
  const scope = view === 'all' ? 'all' : 'me';

  const q = useQuery({
    queryKey: ['reports', from, today, scope],
    queryFn: () => api.get<Report>(`/biz/reports?from=${from}&to=${today}&scope=${scope}`),
    enabled: view !== 'rent',
  });

  return (
    <>
      <TabHeader title={t('tab.reports')} sub={view === 'rent' ? undefined : period === 'day' ? fmtDay(today) : `${fmtDay(from, { relative: false, weekday: false })} – ${fmtDay(today, { relative: false, weekday: false })}`} />
      <div className="space-y-4 px-4">
        {views.length > 1 && <Segmented value={view} onChange={setView} options={views} />}
        {view === 'rent' ? <Rent owner={owner} /> : (
          <>
            <Segmented value={period} onChange={setPeriod}
              options={[{ value: 'day', label: t('rep.day') }, { value: 'week', label: t('rep.week') }, { value: 'month', label: t('rep.month') }]} />
            {q.isLoading || !q.data ? <PageLoader /> : <ReportBody r={q.data} showChart={period !== 'day'} />}
          </>
        )}
        <p className="px-2 pb-2 text-center text-xs leading-relaxed text-faint">{t('rep.disclaimer')}</p>
      </div>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: 'danger' }) {
  return (
    <div className="rounded-2xl bg-surface p-3.5 shadow-card">
      <div className="text-xs font-semibold text-muted">{label}</div>
      <div className={cx('mt-0.5 text-lg font-extrabold tnum', tone === 'danger' && Number(value) > 0 && 'text-danger')}>{value}</div>
    </div>
  );
}

function ReportBody({ r, showChart }: { r: Report; showChart: boolean }) {
  const t = useT();
  const x = r.totals;
  const max = Math.max(1, ...r.byDay.map((d) => d.revenue));
  // Davrdagi har bir kun (tushum bo'lmagan kunlar ham) ko'rsatiladi
  const days: string[] = [];
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) days.push(d);
  return (
    <>
      <Card className="bg-brand p-5 text-on-brand">
        <div className="text-sm font-semibold opacity-80">{t('rep.revenue')}</div>
        <div className="mt-1 text-3xl font-extrabold tnum">{fmtMoney(x.revenue)}</div>
        <div className="mt-3 flex gap-5 text-sm">
          <span><b className="text-base tnum">{x.completed}</b> {t('rep.clients')}</span>
          <span>{t('rep.avg')}: <b className="tnum">{fmtMoney(x.completed ? Math.round(x.revenue / x.completed) : 0)}</b></span>
        </div>
      </Card>

      {showChart && (
        <Card className="p-4">
          <div className="flex h-32 items-end gap-1" role="img" aria-label={t('rep.byDay')}>
            {days.map((d) => {
              const v = r.byDay.find((b) => b.date === d)?.revenue ?? 0;
              return (
                <div key={d} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${fmtDay(d, { relative: false, weekday: false })}: ${fmtMoney(v)}`}>
                  {days.length <= 8 && v > 0 && <span className="mb-1 truncate text-center text-[10px] font-bold text-muted tnum">{fmtMoneyShort(v)}</span>}
                  <div className={cx('w-full rounded-t-md', v ? 'bg-brand' : 'bg-line')} style={{ height: v ? `${Math.max(4, (v / max) * 100)}%` : 2 }} />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex gap-1">
            {days.map((d, i) => (
              <span key={d} className="min-w-0 flex-1 text-center text-[10px] font-semibold text-faint tnum">
                {days.length <= 8 ? weekdayName(weekdayOf(d), true) : i % 5 === 0 || i === days.length - 1 ? dayNumber(d) : ''}
              </span>
            ))}
          </div>
        </Card>
      )}

      <div className="grid grid-cols-3 gap-2.5">
        <Stat label={paymentLabel('cash')} value={fmtMoneyShort(x.cash)} />
        <Stat label={paymentLabel('card')} value={fmtMoneyShort(x.card)} />
        <Stat label={paymentLabel('transfer')} value={fmtMoneyShort(x.transfer)} />
        <Stat label={t('rep.online')} value={x.online} />
        <Stat label={t('rep.walkIn')} value={x.walkIn} />
        <Stat label={t('rep.noShows')} value={x.noShows} tone="danger" />
      </div>
      <Card className="px-4 py-2"><Row label={t('rep.cancelled')} value={x.cancelled} /></Card>

      {r.byStaff && (
        <Section title={t('rep.byStaff')}>
          <Card className="divide-y divide-line px-4">
            {r.byStaff.map((s) => (
              <div key={s.staffId} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0 truncate text-[15px] font-semibold">{s.name}</span>
                <span className="shrink-0 text-right"><span className="block text-[15px] font-extrabold tnum">{fmtMoney(s.revenue)}</span><span className="text-xs text-faint">{s.completed} {t('rep.clients')}</span></span>
              </div>
            ))}
          </Card>
        </Section>
      )}

      <Section title={t('rep.byService')}>
        {r.byService.length ? (
          <Card className="divide-y divide-line px-4">
            {r.byService.map((s) => (
              <div key={s.name} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0 truncate text-sm font-semibold">{s.name} <span className="text-faint">× {s.count}</span></span>
                <span className="shrink-0 text-sm font-bold tnum">{fmtMoney(s.revenue)}</span>
              </div>
            ))}
          </Card>
        ) : <Card><Empty title={t('rep.empty')} /></Card>}
      </Section>
    </>
  );
}

function Rent({ owner }: { owner: boolean }) {
  const t = useT();
  const [period, setPeriod] = useState(localDate().slice(0, 7));
  const [pay, setPay] = useState<RentRow | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ['rent', period], queryFn: () => api.get<RentRow[]>(`/biz/rent?period=${period}`) });
  const reload = () => qc.invalidateQueries({ queryKey: ['rent'] });

  async function add() {
    setBusy(true);
    try { await api.post('/biz/rent', { staffId: pay!.staffId, period, amount, note: note.trim() }); setPay(null); }
    catch (e) { toastError(e); } finally { setBusy(false); reload(); }
  }
  async function remove(id: string) {
    try { await api.del(`/biz/rent/${id}`); } catch (e) { toastError(e); }
    reload();
  }

  return (
    <>
      <Field label={t('rent.period')}><Input type="month" value={period} max={localDate().slice(0, 7)} onChange={(e) => e.target.value && setPeriod(e.target.value)} /></Field>
      {q.isLoading ? <PageLoader /> : !q.data?.length ? <Card><Empty title={owner ? t('rent.empty') : t('rent.none')} /></Card> : q.data.map((r) => {
        const paid = r.paid.reduce((s, p) => s + p.amount, 0);
        const state = r.rentAmount === null ? 'unset' : paid >= r.rentAmount ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
        return (
          <Card key={r.staffId} className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate text-[15px] font-bold">{r.name}</span>
              <Badge tone={state === 'paid' ? 'ok' : state === 'partial' ? 'warn' : state === 'unpaid' ? 'danger' : 'neutral'}>{t(`rent.${state}`)}</Badge>
            </div>
            <Row label={t('rent.amount')} value={r.rentAmount === null ? '—' : fmtMoney(r.rentAmount)} />
            <Row label={t('rent.paidSum')} value={fmtMoney(paid)} strong />
            {r.paid.map((p) => (
              <div key={p.id} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate"><b className="tnum">{fmtMoney(p.amount)}</b> <span className="text-muted">· {fmtDay(localDate(p.paidAt), { weekday: false })}{p.note ? ` · ${p.note}` : ''}</span></span>
                {owner && <button type="button" aria-label={t('delete')} onClick={() => remove(p.id)} className="grid size-8 place-items-center rounded-full text-danger hover:bg-danger-soft"><Trash2 className="size-4" /></button>}
              </div>
            ))}
            {owner && (
              <Button variant="soft" block onClick={() => { setPay(r); setAmount(r.rentAmount !== null ? Math.max(0, r.rentAmount - paid) || r.rentAmount : null); setNote(''); }}>
                <Plus className="size-4" />{t('rent.add')}
              </Button>
            )}
          </Card>
        );
      })}
      {owner && <p className="px-2 text-center text-xs text-faint">{t('rent.hint')}</p>}
      <Sheet open={!!pay} onClose={() => setPay(null)} title={`${t('rent.add')} · ${pay?.name ?? ''}`}
        footer={<Button size="lg" block loading={busy} disabled={!amount} onClick={add}>{t('save')}</Button>}>
        <div className="space-y-4">
          <Field label={t('rent.sum')}><NumberInput autoFocus value={amount} onChange={setAmount} suffix={t('sum')} className="h-14 text-xl font-extrabold" /></Field>
          <Field label={t('note')}><Input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} /></Field>
        </div>
      </Sheet>
    </>
  );
}
