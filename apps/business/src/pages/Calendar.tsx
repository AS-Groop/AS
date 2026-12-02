import { useState } from 'react';
import { Ban, CalendarOff, CalendarPlus, Coffee, Trash2 } from 'lucide-react';
import type { TimeOff } from '@as/shared';
import { Button, Card, Empty, Field, fmtDay, fmtMinutes, fmtTime, IconButton, Input, localDate, localToIso, PageLoader, Sheet, toast, toastError, weekdayOf } from '@as/ui';
import { api, refresh, useDay, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { TabHeader } from '../layout.tsx';
import { AddClient } from '../components/AddClient.tsx';
import { ApptRow } from '../components/ApptCard.tsx';
import { ApptSheets, type ApptTarget } from '../components/ApptSheets.tsx';
import { DayStrip, timeToMin, useConfirm } from '../components/common.tsx';

export function CalendarPage() {
  const t = useT();
  const { staff } = useMember();
  const [date, setDate] = useState(localDate());
  const day = useDay(date);
  const [target, setTarget] = useState<ApptTarget | null>(null);
  const [adding, setAdding] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [ask, confirmEl] = useConfirm();
  const d = day.data;

  const hours = d?.workingHours.filter((h) => h.weekday === weekdayOf(date)) ?? [];
  const items = d ? [
    ...d.appointments.map((a) => ({ at: Date.parse(a.scheduledStart), a, o: null as TimeOff | null })),
    ...d.timeOff.map((o) => ({ at: Date.parse(o.startsAt), a: null, o })),
  ].sort((x, y) => x.at - y.at) : [];
  const dayOff = d?.timeOff.some((o) => o.kind === 'day_off');
  const live = target && d ? { ...target, a: d.appointments.find((x) => x.id === target.a.id) ?? target.a } : target;

  async function addDayOff(force = false) {
    try { await api.post('/biz/time-off', { kind: 'day_off', date, force }); toast(t('cal.dayOff.ok'), 'ok'); }
    catch (e) { toastError(e); }
    await refresh();
  }
  async function removeOff(id: string) {
    try { await api.del(`/biz/time-off/${id}`); } catch (e) { toastError(e); }
    await refresh();
  }

  return (
    <>
      <TabHeader title={t('tab.calendar')} sub={fmtDay(date)} />
      <div className="space-y-4 px-4">
        <DayStrip value={date} onChange={setDate} days={30} />
        <p className="px-1 text-sm text-muted">
          {t('cal.hours')}: <span className="font-bold text-ink tnum">{hours.length ? hours.map((h) => `${fmtMinutes(h.startMin)}–${fmtMinutes(h.endMin)}`).join(', ') : t('cal.closed')}</span>
        </p>
        <div className="grid grid-cols-3 gap-2">
          {staff.providesServices && <Button variant="soft" className="h-14 flex-col gap-0.5 px-2 text-xs" onClick={() => setAdding(true)}><CalendarPlus className="size-5" />{t('cal.add')}</Button>}
          <Button variant="secondary" className="h-14 flex-col gap-0.5 px-2 text-xs" onClick={() => setBlocking(true)}><Ban className="size-5" />{t('cal.block')}</Button>
          <Button variant="secondary" className="h-14 flex-col gap-0.5 px-2 text-xs" disabled={dayOff}
            onClick={() => ask({ title: t('cal.dayOff.q'), text: fmtDay(date), yes: t('cal.dayOff'), onYes: () => addDayOff() })}>
            <CalendarOff className="size-5" />{t('cal.dayOff')}
          </Button>
        </div>

        {day.isLoading ? <PageLoader /> : !items.length ? (
          <Card><Empty icon={<CalendarPlus />} title={t('cal.empty')} /></Card>
        ) : (
          <div className="space-y-2">
            {items.map(({ a, o }) => a ? (
              <ApptRow key={a.id} a={a} onClick={() => setTarget({ a, mode: 'menu' })} />
            ) : (
              <div key={o!.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface-2 px-4 py-2.5">
                {o!.kind === 'break' ? <Coffee className="size-4 shrink-0 text-muted" /> : o!.kind === 'day_off' ? <CalendarOff className="size-4 shrink-0 text-muted" /> : <Ban className="size-4 shrink-0 text-muted" />}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="font-bold">{t(`off.${o!.kind}`)}</span>
                  {o!.kind !== 'day_off' && <span className="text-muted tnum"> · {fmtTime(o!.startsAt)}–{fmtTime(o!.endsAt)}</span>}
                  {o!.note && <span className="block truncate text-xs text-faint">{o!.note}</span>}
                </span>
                {Date.parse(o!.endsAt) > Date.now() && (
                  <IconButton label={t('delete')} onClick={() => removeOff(o!.id)}><Trash2 className="size-4 text-danger" /></IconButton>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <AddClient open={adding} onClose={() => setAdding(false)} mode="manual" date={date} />
      <BlockSheet open={blocking} onClose={() => setBlocking(false)} date={date} />
      <ApptSheets target={live} onClose={() => setTarget(null)} setMode={(mode) => target && setTarget({ ...target, mode })} />
      {confirmEl}
    </>
  );
}

function BlockSheet({ open, onClose, date }: { open: boolean; onClose: () => void; date: string }) {
  const t = useT();
  const [from, setFrom] = useState('13:00');
  const [to, setTo] = useState('14:00');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ok = timeToMin(to) > timeToMin(from);
  async function submit() {
    setBusy(true);
    try {
      await api.post('/biz/time-off', { kind: 'blocked', startsAt: localToIso(date, timeToMin(from)), endsAt: localToIso(date, timeToMin(to)), note: note.trim() });
      toast(t('cal.block.ok'), 'ok'); onClose();
    } catch (e) { toastError(e); } finally { setBusy(false); await refresh(); }
  }
  return (
    <Sheet open={open} onClose={onClose} title={`${t('cal.block')} · ${fmtDay(date)}`}
      footer={<Button size="lg" block disabled={!ok} loading={busy} onClick={submit}>{t('cal.block.submit')}</Button>}>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('from')}><Input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          <Field label={t('to')} error={!ok ? t('cal.block.bad') : undefined}><Input type="time" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        </div>
        <Field label={t('note')}><Input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} /></Field>
        <p className="px-1 text-xs text-faint">{t('cal.block.hint')}</p>
      </div>
    </Sheet>
  );
}
