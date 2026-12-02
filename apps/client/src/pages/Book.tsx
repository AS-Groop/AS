import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { CalendarX, Info, Zap } from 'lucide-react';
import type { Appointment, CreateAppointmentReq, User } from '@as/shared';
import {
  addDays, ApiFail, Avatar, Button, cx, dayNumber, Empty, Field, fmtDateTime, fmtDay, fmtDuration, fmtMoney, fmtTime, idemKey, Input, localDate,
  minutesOfDay, PageLoader, Row, Sheet, Skeleton, TextArea, toast, toastError, useEvents, weekdayName, weekdayOf,
} from '@as/ui';
import { api, queryClient } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { ErrorState, TopBar } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';
import { useStaff } from './Staff.tsx';

interface SlotsRes { slots: string[]; durationMin: number; totalPrice: number }

export function BookPage() {
  const t = useT();
  const { id } = useParams();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { requireAuth, setUser } = useAuth();
  const serviceIds = useMemo(() => (params.get('services') ?? '').split(',').filter(Boolean), [params]);
  const { data: s, isPending, error, refetch } = useStaff(id);
  const today = localDate();
  const [date, setDate] = useState(today);
  const [start, setStart] = useState<string | 'nearest' | null>(null);
  const [note, setNote] = useState('');
  const [askName, setAskName] = useState(false);
  const [name, setName] = useState('');
  const key = useRef(idemKey());
  useEffect(() => { key.current = idemKey(); }, [start]);

  const slotsKey = ['slots', id, date, serviceIds.join(',')];
  const slots = useQuery({
    queryKey: slotsKey,
    queryFn: () => api.get<SlotsRes>(`/staff/${id}/slots?date=${date}&serviceIds=${serviceIds.join(',')}`),
    enabled: !!id && serviceIds.length > 0, placeholderData: (p) => p,
  });
  useEvents(api, id ? [id] : [], () => {
    queryClient.invalidateQueries({ queryKey: ['slots', id] });
    queryClient.invalidateQueries({ queryKey: ['staff', id] });
  }, !!id);

  const create = useMutation({
    mutationFn: () => api.post<Appointment>('/appointments',
      { staffId: id!, serviceIds, start: start!, note: note.trim() || undefined } satisfies CreateAppointmentReq, { 'Idempotency-Key': key.current }),
    onSuccess: (a) => {
      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      queryClient.invalidateQueries({ queryKey: ['staff', id] });
      nav(`/appointments/${a.id}`, { replace: true, state: { created: true } });
    },
    onError: (e) => {
      if (e instanceof ApiFail && e.code === 'NAME_REQUIRED') return setAskName(true);
      if (e instanceof ApiFail && (e.code === 'SLOT_TAKEN' || e.code === 'NO_SLOTS')) {
        toast(e.code === 'SLOT_TAKEN' ? t('book.slotTaken') : e.message, 'danger');
        setStart(null); queryClient.invalidateQueries({ queryKey: ['slots', id] });
        return;
      }
      toastError(e);
    },
  });
  const saveName = useMutation({
    mutationFn: () => api.patch<User>('/me', { name: name.trim() }),
    onSuccess: (u) => { setUser(u); setAskName(false); create.mutate(); },
    onError: toastError,
  });

  if (isPending) return <><TopBar title={t('book.title')} /><PageLoader /></>;
  if (error || !s) return <><TopBar title={t('book.title')} /><ErrorState onRetry={() => refetch()} /></>;

  const chosen = s.services.filter((x) => serviceIds.includes(x.id));
  if (!chosen.length) {
    return <><TopBar title={t('book.title')} back={`/s/${id}`} /><Empty title={t('book.noServices')} action={<Button onClick={() => nav(`/s/${id}`, { replace: true })}>{t('staff.services')}</Button>} /></>;
  }
  const total = slots.data?.totalPrice ?? chosen.reduce((a, x) => a + x.price, 0);
  const duration = slots.data?.durationMin ?? chosen.reduce((a, x) => a + x.durationMin, 0);
  const days = Array.from({ length: Math.min(s.maxAdvanceDays, 30) + 1 }, (_, i) => addDays(today, i));
  const list = slots.data?.slots ?? [];
  const groups = [
    { key: 'book.morning' as const, items: list.filter((x) => minutesOfDay(x) < 12 * 60) },
    { key: 'book.day' as const, items: list.filter((x) => minutesOfDay(x) >= 12 * 60 && minutesOfDay(x) < 17 * 60) },
    { key: 'book.evening' as const, items: list.filter((x) => minutesOfDay(x) >= 17 * 60) },
  ].filter((g) => g.items.length);
  const pick = (v: string | 'nearest') => requireAuth(() => setStart(v));

  return (
    <div className="pb-10">
      <TopBar title={t('book.title')} back={`/s/${id}`} />
      <div className="space-y-5 px-4 pt-1">
        <div className="flex items-center gap-3 rounded-card bg-surface p-3.5 shadow-card">
          <Avatar name={s.displayName} src={api.fileUrl(s.avatarUrl)} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold">{s.displayName}</p>
            <p className="truncate text-[13px] text-muted">{chosen.map((x) => x.name).join(' + ')}</p>
          </div>
          <div className="text-right">
            <p className="text-[15px] font-bold tnum">{fmtMoney(total)}</p>
            <p className="text-xs text-muted">{fmtDuration(duration)}</p>
          </div>
        </div>

        <button type="button" onClick={() => pick('nearest')}
          className="flex w-full items-center gap-3.5 rounded-card bg-brand p-4 text-left text-on-brand shadow-card transition active:scale-[0.99]">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15"><Zap className="size-6" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-base font-bold leading-tight">{t('book.nearest')}</span>
            <span className="block text-sm font-medium opacity-85">
              {s.live.nextSlot ? t('book.nearestAt', { time: fmtDateTime(s.live.nextSlot) }) : t('book.nearestNone')}
            </span>
          </span>
        </button>

        <p className="text-center text-xs font-bold uppercase tracking-wide text-faint">{t('book.orPick')}</p>

        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {days.map((d) => (
            <button key={d} type="button" onClick={() => setDate(d)} aria-pressed={d === date}
              className={cx('flex h-[4.5rem] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl border transition active:scale-95',
                d === date ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface')}>
              <span className={cx('text-[11px] font-bold uppercase', d === date ? 'opacity-85' : weekdayOf(d) === 7 ? 'text-danger' : 'text-muted')}>{weekdayName(weekdayOf(d), true)}</span>
              <span className="text-xl font-extrabold leading-none tnum">{dayNumber(d)}</span>
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <p className="px-1 text-[15px] font-bold">{fmtDay(date)}</p>
          {slots.isPending ? <div className="grid grid-cols-4 gap-2 pt-2">{Array.from({ length: 12 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
            : slots.isError ? <ErrorState onRetry={() => slots.refetch()} />
              : !groups.length ? <Empty icon={<CalendarX />} title={t('book.noSlots')} text={t('book.noSlotsText')} />
                : (
                  <div className={cx('space-y-4 pt-2 transition', slots.isPlaceholderData && 'opacity-50')}>
                    {groups.map((g) => (
                      <div key={g.key} className="space-y-2">
                        <p className="px-1 text-xs font-bold uppercase tracking-wide text-muted">{t(g.key)}</p>
                        <div className="grid grid-cols-4 gap-2">
                          {g.items.map((x) => (
                            <button key={x} type="button" onClick={() => pick(x)}
                              className="h-12 rounded-2xl border border-line bg-surface text-[15px] font-bold tnum transition hover:border-brand active:scale-95 active:bg-brand-soft">
                              {fmtTime(x)}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
        </div>
      </div>

      <Sheet open={start !== null && !askName} onClose={() => setStart(null)} title={t('book.confirmTitle')}
        footer={<Button size="lg" block loading={create.isPending} onClick={() => create.mutate()}>{t('book.submit')}</Button>}>
        <div className="space-y-4">
          <div className="rounded-2xl bg-surface-2 px-4 py-2">
            <Row label={t('book.master')} value={s.displayName} />
            <Row label={t('book.services')} value={chosen.map((x) => x.name).join(', ')} />
            <Row label={t('book.when')} value={start === 'nearest' ? (s.live.nextSlot ? `≈ ${fmtDateTime(s.live.nextSlot)}` : t('book.nearestWhen')) : start ? fmtDateTime(start) : ''} strong />
            <Row label={t('book.duration')} value={fmtDuration(duration)} />
            <Row label={t('book.price')} value={fmtMoney(total)} strong />
            <Row label={t('book.address')} value={`${s.businessName}, ${s.address}`} />
          </div>
          <Field label={t('book.note')}>
            <TextArea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('book.notePh')} />
          </Field>
          <div className="flex gap-2.5 rounded-2xl bg-warn-soft p-3.5 text-[13px] font-medium leading-relaxed text-warn">
            <Info className="mt-0.5 size-4 shrink-0" /><p>{t('book.rule')}</p>
          </div>
          <p className="text-center text-xs text-faint">{t('book.payNote')}</p>
        </div>
      </Sheet>

      <Sheet open={askName} onClose={() => setAskName(false)} title={t('book.nameTitle')}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) saveName.mutate(); }}>
          <Field label={t('book.name')} hint={t('book.nameHint')}>
            <Input autoFocus value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Button type="submit" size="lg" block loading={saveName.isPending || create.isPending} disabled={name.trim().length < 2}>{t('book.submit')}</Button>
        </form>
      </Sheet>
    </div>
  );
}
