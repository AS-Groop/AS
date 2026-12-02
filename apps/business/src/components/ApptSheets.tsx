// Yozuv ustidagi amallar oynalari: menyu, tugatish, vaqtni surish, bekor qilish
import { useEffect, useState, type ReactNode } from 'react';
import { CalendarClock, ChevronRight, CircleHelp, Phone, UserX, XCircle } from 'lucide-react';
import type { Appointment, PaymentMethod } from '@as/shared';
import { Button, Field, fmtDateTime, fmtMoney, fmtPhone, fmtTime, localDate, NumberInput, paymentLabel, Row, Segmented, Sheet, StatusBadge, TextArea, toast } from '@as/ui';
import { act } from '../api.ts';
import { useT } from '../i18n.ts';
import { apptServices } from './ApptCard.tsx';
import { DayStrip, SlotPicker } from './common.tsx';

export type ApptMode = 'menu' | 'complete' | 'reschedule' | 'cancel';
export interface ApptTarget { a: Appointment; mode: ApptMode }

export function ApptSheets({ target, onClose, setMode }: { target: ApptTarget | null; onClose: () => void; setMode: (m: ApptMode) => void }) {
  if (!target) return null;
  const { a, mode } = target;
  if (mode === 'complete') return <CompleteSheet a={a} onClose={onClose} />;
  if (mode === 'reschedule') return <RescheduleSheet a={a} onClose={onClose} />;
  if (mode === 'cancel') return <CancelSheet a={a} onClose={onClose} />;
  return <MenuSheet a={a} onClose={onClose} setMode={setMode} />;
}

function MenuItem({ icon, label, hint, danger, onClick, href }: { icon: ReactNode; label: string; hint?: string; danger?: boolean; onClick?: () => void; href?: string }) {
  const cls = `flex h-14 w-full items-center gap-3 rounded-2xl px-3 text-left text-[15px] font-semibold transition hover:bg-surface-2 active:scale-[0.99] ${danger ? 'text-danger' : ''}`;
  const body = <><span className="[&>svg]:size-5">{icon}</span><span className="min-w-0 flex-1">{label}{hint && <span className="block text-xs font-medium text-faint">{hint}</span>}</span><ChevronRight className="size-4 text-faint" /></>;
  return href ? <a href={href} className={cls}>{body}</a> : <button type="button" onClick={onClick} className={cls}>{body}</button>;
}

function MenuSheet({ a, onClose, setMode }: { a: Appointment; onClose: () => void; setMode: (m: ApptMode) => void }) {
  const t = useT();
  const open = a.status === 'pending' || a.status === 'confirmed';
  return (
    <Sheet open onClose={onClose} title={a.clientName || t('client')}>
      <div className="mb-3 rounded-2xl bg-surface-2 px-4 py-2">
        <Row label={t('m.time')} value={`${fmtDateTime(a.scheduledStart)} – ${fmtTime(a.scheduledEnd)}`} />
        <Row label={t('m.services')} value={apptServices(a)} />
        <Row label={t('m.price')} value={fmtMoney(a.status === 'completed' ? a.finalAmount : a.totalPrice)} />
        {a.paymentMethod && <Row label={t('m.payment')} value={paymentLabel(a.paymentMethod)} />}
        {a.clientPhone && <Row label={t('m.phone')} value={fmtPhone(a.clientPhone)} />}
        <Row label={t('m.status')} value={<StatusBadge status={a.status} />} />
        {a.cancelReason && a.cancelReason !== 'auto_no_show' && <Row label={t('m.reason')} value={a.cancelReason} />}
      </div>
      {a.clientPhone && <MenuItem icon={<Phone />} label={t('m.call')} hint={fmtPhone(a.clientPhone)} href={`tel:${a.clientPhone}`} />}
      {open && (
        <>
          <MenuItem icon={<CircleHelp />} label={t('m.ask')} hint={t('m.ask.hint')}
            onClick={async () => { if (await act(a.id, 'ask')) toast(t('m.asked'), 'ok'); onClose(); }} />
          <MenuItem icon={<CalendarClock />} label={t('m.reschedule')} onClick={() => setMode('reschedule')} />
          <MenuItem icon={<UserX />} label={t('m.noShow')} danger onClick={async () => { await act(a.id, 'no-show'); onClose(); }} />
        </>
      )}
      {(open || a.status === 'in_progress') && <MenuItem icon={<XCircle />} label={t('m.cancel')} danger onClick={() => setMode('cancel')} />}
    </Sheet>
  );
}

function CompleteSheet({ a, onClose }: { a: Appointment; onClose: () => void }) {
  const t = useT();
  const [amount, setAmount] = useState<number | null>(a.totalPrice);
  const [method, setMethod] = useState<PaymentMethod>('cash');
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onClose={onClose} title={t('c.title')}
      footer={<Button size="lg" block loading={busy} disabled={amount === null}
        onClick={async () => { setBusy(true); const r = await act(a.id, 'complete', { finalAmount: amount, paymentMethod: method }); setBusy(false); if (r) { toast(t('c.done'), 'ok'); onClose(); } }}>
        {t('c.submit')}</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{a.clientName || t('client')} · {apptServices(a)}</p>
        <Field label={t('c.amount')}>
          <NumberInput autoFocus value={amount} onChange={setAmount} suffix={t('sum')} className="h-16 text-2xl font-extrabold" />
        </Field>
        <Field label={t('c.method')}>
          <Segmented value={method} onChange={setMethod}
            options={(['cash', 'card', 'transfer'] as PaymentMethod[]).map((m) => ({ value: m, label: paymentLabel(m) }))} />
        </Field>
      </div>
    </Sheet>
  );
}

function RescheduleSheet({ a, onClose }: { a: Appointment; onClose: () => void }) {
  const t = useT();
  const [date, setDate] = useState(localDate(a.scheduledStart));
  const [start, setStart] = useState<string | null>(null);
  const [dur, setDur] = useState<number | null>(a.totalDurationMin);
  const [busy, setBusy] = useState(false);
  useEffect(() => setStart(null), [date, dur]);
  const send = async (iso: string) => {
    setBusy(true);
    const r = await act(a.id, 'reschedule', { start: iso, ...(dur && dur !== a.totalDurationMin ? { durationMin: dur } : {}) });
    setBusy(false);
    if (r) { toast(t('r.done', { time: fmtTime(r.scheduledStart) }), 'ok'); onClose(); }
  };
  const shift = (min: number) => send(new Date(Date.parse(a.scheduledStart) + min * 60_000).toISOString());
  return (
    <Sheet open onClose={onClose} title={t('r.title')}
      footer={<Button size="lg" block loading={busy} disabled={!start} onClick={() => start && send(start)}>
        {start ? t('r.submit', { time: fmtTime(start) }) : t('r.pick')}</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{t('r.now', { time: fmtDateTime(a.scheduledStart) })}{a.clientPhone || a.source === 'client_app' ? ` · ${t('r.notify')}` : ''}</p>
        <div className="grid grid-cols-3 gap-2">
          {[-15, 15, 30].map((m) => (
            <Button key={m} variant="secondary" disabled={busy} onClick={() => shift(m)}>{m > 0 ? '+' : '−'}{Math.abs(m)} {t('min')}</Button>
          ))}
        </div>
        <Field label={t('r.duration')}><NumberInput value={dur} onChange={setDur} suffix={t('min')} /></Field>
        <DayStrip value={date} onChange={setDate} days={30} />
        <SlotPicker date={date} durationMin={dur ?? 0} excludeId={a.id} value={start} onChange={setStart} />
      </div>
    </Sheet>
  );
}

function CancelSheet({ a, onClose }: { a: Appointment; onClose: () => void }) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const required = a.source === 'client_app';
  return (
    <Sheet open onClose={onClose} title={t('x.title')}
      footer={<Button variant="danger" size="lg" block loading={busy} disabled={required && reason.trim().length < 2}
        onClick={async () => { setBusy(true); const r = await act(a.id, 'cancel', { reason: reason.trim() }); setBusy(false); if (r) onClose(); }}>
        {t('x.submit')}</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-muted">{a.clientName || t('client')} · {fmtDateTime(a.scheduledStart)}</p>
        <Field label={required ? t('x.reason.req') : t('x.reason')} hint={required ? t('x.hint') : undefined}>
          <TextArea autoFocus value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
    </Sheet>
  );
}
