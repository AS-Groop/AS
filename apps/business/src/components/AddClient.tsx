// Mijoz qo'shish: ko'chadan kirgan (2 bosish) yoki aniq vaqtga qo'lda yozish
import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Play, UserPlus } from 'lucide-react';
import { Link } from 'react-router';
import type { Appointment } from '@as/shared';
import { ApiFail, Button, Chip, cx, Field, fmtDuration, fmtMoney, fmtTime, idemKey, Input, localDate, NumberInput, Sheet, toast, toastError } from '@as/ui';
import { api, refresh, useServices } from '../api.ts';
import { useT } from '../i18n.ts';
import { DayStrip, SlotPicker } from './common.tsx';

export function AddClient({ open, onClose, busyNow, mode = 'walkin', date }: {
  open: boolean; onClose: () => void; busyNow?: boolean; mode?: 'walkin' | 'manual'; date?: string;
}) {
  const t = useT();
  const services = useServices();
  const active = useMemo(() => (services.data ?? []).filter((s) => s.isActive), [services.data]);
  const [picked, setPicked] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [dur, setDur] = useState<number | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [day, setDay] = useState(date ?? localDate());
  const [slot, setSlot] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [overlap, setOverlap] = useState<{ start: string; message: string } | null>(null);
  const key = useRef(idemKey());

  useEffect(() => {
    if (!open) return;
    setPicked([]); setMore(mode === 'manual'); setName(''); setPhone(''); setDur(null); setPrice(null);
    setDay(date ?? localDate()); setSlot(null); setOverlap(null); key.current = idemKey();
  }, [open, mode, date]);
  useEffect(() => setSlot(null), [day, dur, picked]);

  const chosen = active.filter((s) => picked.includes(s.id));
  const sumDur = chosen.reduce((a, s) => a + s.durationMin, 0);
  const sumPrice = chosen.reduce((a, s) => a + s.price, 0);
  const effDur = dur ?? sumDur;
  const ready = chosen.length > 0 || (dur ?? 0) >= 5;
  const phoneOk = !phone || phone.replace(/\D/g, '').length === 9;

  async function submit(start: string, squeeze = false) {
    if (!ready || !phoneOk) return;
    setBusy(start);
    try {
      const a = await api.post<Appointment>('/biz/appointments', {
        serviceIds: picked, start, squeeze, guestName: name.trim(),
        ...(dur ? { durationMin: dur } : {}), ...(price !== null ? { price } : {}),
        ...(phone ? { guestPhone: `+998${phone.replace(/\D/g, '')}` } : {}),
      }, { 'Idempotency-Key': key.current });
      await refresh();
      toast(a.status === 'in_progress' ? t('add.started') : t('add.queued', { time: fmtTime(a.scheduledStart) }), 'ok');
      onClose();
    } catch (e) {
      if (e instanceof ApiFail && e.code === 'WOULD_OVERLAP') setOverlap({ start, message: e.message });
      else { toastError(e); await refresh(); }
    } finally { setBusy(null); }
  }

  return (
    <Sheet open={open} onClose={onClose} title={mode === 'manual' ? t('add.title.manual') : t('add.title')}
      footer={overlap ? (
        <div className="space-y-3">
          <p className="rounded-2xl bg-warn-soft px-4 py-3 text-sm font-semibold text-warn">{overlap.message}</p>
          <div className="flex gap-3">
            <Button variant="secondary" block onClick={() => setOverlap(null)}>{t('no')}</Button>
            <Button block loading={!!busy} onClick={() => submit(overlap.start, true)}>{t('add.squeeze')}</Button>
          </div>
        </div>
      ) : mode === 'manual' || slot ? (
        <Button size="lg" block disabled={!ready || !slot || !phoneOk} loading={!!busy} onClick={() => slot && submit(slot)}>
          {slot ? t('add.at', { time: fmtTime(slot) }) : t('add.pickTime')}
        </Button>
      ) : (
        <div className="flex gap-3">
          <Button variant="soft" className="h-16 flex-1" disabled={!ready || busyNow || !phoneOk} loading={busy === 'now'} onClick={() => submit('now')}>
            <Play className="size-5" />{t('add.now')}
          </Button>
          <Button className="h-16 flex-1" disabled={!ready || !phoneOk} loading={busy === 'nearest'} onClick={() => submit('nearest')}>
            <UserPlus className="size-5" />{t('add.queue')}
          </Button>
        </div>
      )}>
      <div className="space-y-4">
        {active.length ? (
          <div className="flex flex-wrap gap-2">
            {active.map((s) => (
              <Chip key={s.id} active={picked.includes(s.id)} className="h-12 px-4 text-[15px]"
                onClick={() => setPicked((p) => (p.includes(s.id) ? p.filter((x) => x !== s.id) : [...p, s.id]))}>
                {s.name}
              </Chip>
            ))}
          </div>
        ) : !services.isLoading && (
          <p className="rounded-2xl bg-surface-2 px-4 py-3 text-sm text-muted">
            {t('add.noServices')} <Link to="/more/services" className="font-bold text-brand" onClick={onClose}>{t('add.goServices')}</Link>
          </p>
        )}
        {ready && (
          <div className="flex items-center justify-between rounded-2xl bg-brand-soft px-4 py-3 text-brand">
            <span className="text-sm font-semibold">{fmtDuration(effDur)}</span>
            <span className="text-lg font-extrabold tnum">{fmtMoney(price ?? sumPrice)}</span>
          </div>
        )}
        {mode === 'walkin' && busyNow && <p className="px-1 text-xs text-faint">{t('add.busyHint')}</p>}

        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-full items-center justify-between py-1 text-sm font-bold text-muted">
          {t('add.more')} <ChevronDown className={cx('size-4 transition', more && 'rotate-180')} />
        </button>
        {more && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('add.name')}><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
              <Field label={t('add.phone')} error={!phoneOk ? t('add.phone.bad') : undefined}>
                <Input type="tel" inputMode="numeric" placeholder="90 123 45 67" value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9))} />
              </Field>
              <Field label={t('add.duration')}><NumberInput value={dur} onChange={setDur} suffix={t('min')} placeholder={sumDur ? String(sumDur) : ''} /></Field>
              <Field label={t('add.price')}><NumberInput value={price} onChange={setPrice} suffix={t('sum')} placeholder={sumPrice ? String(sumPrice) : ''} /></Field>
            </div>
            <p className="px-1 text-xs text-faint">{t('add.customHint')}</p>
            <div className="space-y-2">
              <span className="block px-1 text-[13px] font-semibold text-muted">{t('add.exact')}</span>
              <DayStrip value={day} onChange={setDay} days={30} />
              {effDur >= 5 ? <SlotPicker date={day} durationMin={effDur} value={slot} onChange={(s) => setSlot(s === slot ? null : s)} />
                : <p className="rounded-2xl bg-surface-2 px-4 py-4 text-center text-sm text-muted">{t('add.pickService')}</p>}
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}
