import { useState } from 'react';
import { ChevronDown, Coffee, DoorClosed, Plus, Play, Users, Wallet } from 'lucide-react';
import type { Appointment, BizDay } from '@as/shared';
import { Button, Card, cx, Empty, fmtDay, fmtDuration, fmtMoney, fmtTime, LiveBadge, PageLoader, Section, Sheet, toast, toastError } from '@as/ui';
import { api, refresh, useDay, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { TabHeader } from '../layout.tsx';
import { AddClient } from '../components/AddClient.tsx';
import { ApptRow, apptServices, QueueCard } from '../components/ApptCard.tsx';
import { ApptSheets, type ApptTarget } from '../components/ApptSheets.tsx';
import { useConfirm } from '../components/common.tsx';

export function Today() {
  const t = useT();
  const { staff, business } = useMember();
  const day = useDay();
  const [target, setTarget] = useState<ApptTarget | null>(null);
  const [adding, setAdding] = useState(false);
  const [showDone, setShowDone] = useState(false);

  if (day.isLoading || !day.data) return <PageLoader />;
  const d = day.data;
  const current = d.appointments.find((a) => a.status === 'in_progress');
  const queue = d.appointments.filter((a) => a.status === 'pending' || a.status === 'confirmed')
    .sort((x, y) => Date.parse(x.estimatedStart ?? x.scheduledStart) - Date.parse(y.estimatedStart ?? y.scheduledStart));
  const done = d.appointments.filter((a) => !['pending', 'confirmed', 'in_progress'].includes(a.status));
  const completed = done.filter((a) => a.status === 'completed');
  const revenue = completed.reduce((s, a) => s + (a.finalAmount ?? 0), 0);
  // Ochiq oynadagi yozuv yangilangan ma'lumot bilan ko'rsatiladi
  const live = target && { ...target, a: d.appointments.find((x) => x.id === target.a.id) ?? target.a };

  return (
    <>
      <TabHeader title={fmtDay(d.date)} sub={`${staff.displayName} · ${business.name}`} />
      <div className="space-y-5 px-4">
        <StatusCard d={d} revenue={revenue} clients={completed.length} />

        {current && (
          <Card className="overflow-hidden border-2 border-ok/40">
            <div className="flex items-center justify-between bg-ok-soft px-4 py-2 text-ok">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide"><Play className="size-3.5 fill-current" />{t('cur.title')}</span>
              <Elapsed a={current} />
            </div>
            <button type="button" onClick={() => setTarget({ a: current, mode: 'menu' })} className="block w-full px-4 pt-3 text-left">
              <p className="truncate text-xl font-extrabold">{current.clientName || t('client')}</p>
              <p className="truncate text-sm text-muted">{apptServices(current)} · {fmtMoney(current.totalPrice)}</p>
              <p className="mt-0.5 text-xs text-faint">{t('cur.started', { time: fmtTime(current.actualStart ?? current.scheduledStart) })}</p>
            </button>
            <div className="p-4">
              <Button block className="h-[72px] rounded-3xl text-xl" onClick={() => setTarget({ a: current, mode: 'complete' })}>{t('a.complete')}</Button>
            </div>
          </Card>
        )}

        <Section title={t('q.title', { n: queue.length })}>
          {queue.length ? queue.map((a) => (
            <QueueCard key={a.id} a={a} canStart={!current} onMore={() => setTarget({ a, mode: 'menu' })} />
          )) : (
            <Card><Empty icon={<Users />} title={current ? t('q.emptyBusy') : t('q.empty')} text={t('q.empty.text')} /></Card>
          )}
        </Section>

        {done.length > 0 && (
          <section className="space-y-2">
            <button type="button" aria-expanded={showDone} onClick={() => setShowDone((s) => !s)} className="flex w-full items-center justify-between px-1 py-1 text-[13px] font-bold uppercase tracking-wide text-muted">
              {t('done.title', { n: done.length })}<ChevronDown className={cx('size-4 transition', showDone && 'rotate-180')} />
            </button>
            {showDone && done.map((a) => <ApptRow key={a.id} a={a} onClick={() => setTarget({ a, mode: 'menu' })} />)}
          </section>
        )}
      </div>

      {staff.providesServices && (
        <button type="button" onClick={() => setAdding(true)}
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-[max(1rem,calc(50%-13rem))] z-20 inline-flex h-16 items-center gap-2 rounded-full bg-ink px-7 text-lg font-extrabold text-bg shadow-pop transition active:scale-95">
          <Plus className="size-6" />{t('add.fab')}
        </button>
      )}
      <AddClient open={adding} onClose={() => setAdding(false)} busyNow={!!current} />
      <ApptSheets target={live} onClose={() => setTarget(null)} setMode={(mode) => target && setTarget({ ...target, mode })} />
    </>
  );
}

function Elapsed({ a }: { a: Appointment }) {
  const t = useT();
  const min = Math.max(0, Math.round((Date.now() - Date.parse(a.actualStart ?? a.scheduledStart)) / 60_000));
  const over = min > a.totalDurationMin;
  return <span className={cx('text-sm font-extrabold tnum', over && 'text-danger')}>{min} / {a.totalDurationMin} {t('min')}</span>;
}

function StatusCard({ d, revenue, clients }: { d: BizDay; revenue: number; clients: number }) {
  const t = useT();
  const [breakOpen, setBreakOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, confirmEl] = useConfirm();
  const now = Date.now();
  const pause = d.timeOff.find((o) => (o.kind === 'break' || o.kind === 'finished') && Date.parse(o.startsAt) <= now && now < Date.parse(o.endsAt));

  async function timeOff(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    try { await api.post('/biz/time-off', body); toast(okText, 'ok'); }
    catch (e) { toastError(e); }
    finally { setBusy(false); setBreakOpen(false); await refresh(); }
  }
  async function resume() {
    setBusy(true);
    try { await api.del(`/biz/time-off/${pause!.id}`); toast(t('st.resumed'), 'ok'); }
    catch (e) { toastError(e); } finally { setBusy(false); await refresh(); }
  }

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <LiveBadge live={d.live} />
        <span className="text-sm text-muted">
          {pause ? t(pause.kind === 'break' ? 'st.breakUntil' : 'st.finished', { time: fmtTime(pause.endsAt) })
            : d.live.queueCount ? `${t('st.queue', { n: d.live.queueCount })}${d.live.freeAt ? ` · ${t('st.freeAt', { time: fmtTime(d.live.freeAt) })}` : ''}` : ''}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-2 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Wallet className="size-3.5" />{t('st.revenue')}</div>
          <div className="mt-0.5 text-xl font-extrabold tnum">{fmtMoney(revenue)}</div>
        </div>
        <div className="rounded-2xl bg-surface-2 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Users className="size-3.5" />{t('st.clients')}</div>
          <div className="mt-0.5 text-xl font-extrabold tnum">{clients}</div>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {pause ? (
          <Button block className="h-14" loading={busy} onClick={resume}><Play className="size-5" />{t('st.resume')}</Button>
        ) : (
          <>
            <Button variant="secondary" className="h-14 flex-1" disabled={busy} onClick={() => setBreakOpen(true)}><Coffee className="size-5" />{t('st.break')}</Button>
            <Button variant="secondary" className="h-14 flex-1" disabled={busy}
              onClick={() => ask({ title: t('st.finish.q'), text: t('st.finish.text'), yes: t('st.finish'), onYes: () => timeOff({ kind: 'finished' }, t('st.finish.ok')) })}>
              <DoorClosed className="size-5" />{t('st.finish')}
            </Button>
          </>
        )}
      </div>
      <Sheet open={breakOpen} onClose={() => setBreakOpen(false)} title={t('st.break.title')}>
        <div className="grid grid-cols-3 gap-3">
          {[15, 30, 60].map((m) => (
            <Button key={m} variant="soft" className="h-20 flex-col text-xl" loading={busy} onClick={() => timeOff({ kind: 'break', minutes: m }, t('st.break.ok', { time: fmtDuration(m) }))}>
              {m}<span className="text-xs font-semibold">{t('min')}</span>
            </Button>
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-faint">{t('st.break.hint')}</p>
      </Sheet>
      {confirmEl}
    </Card>
  );
}
