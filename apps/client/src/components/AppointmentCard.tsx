import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router';
import { AlertTriangle, CheckCircle2, Clock, HelpCircle, MapPin, Navigation, Phone, RotateCcw, Scissors, Star, Users } from 'lucide-react';
import type { Appointment } from '@as/shared';
import {
  Avatar, Button, cx, fmtDateTime, fmtDuration, fmtMoney, fmtTime, paymentLabel, routeUrl, Row, Sheet, StarInput, StatusBadge, TextArea,
  toast, toastError, useTick,
} from '@as/ui';
import { api, isActive, queryClient } from '../api.ts';
import { useT } from '../i18n.ts';

export function refreshAppointments() {
  queryClient.invalidateQueries({ queryKey: ['appointments'] });
  queryClient.invalidateQueries({ queryKey: ['appointment'] });
  queryClient.invalidateQueries({ queryKey: ['notifications'] });
}

/** "Kelasizmi?" javobi — yozuv kartochkasi va bildirishnomalarda ishlatiladi */
export function useAttendance(id: string) {
  const t = useT();
  return useMutation({
    mutationFn: (coming: boolean) => api.post<Appointment>(`/appointments/${id}/attendance`, { coming }),
    onSuccess: (_a, coming) => { toast(coming ? t('appt.confirmed') : t('appt.cancelled'), coming ? 'ok' : 'neutral'); refreshAppointments(); },
    onError: (e) => { toastError(e); refreshAppointments(); },
  });
}

export function AttendanceButtons({ id }: { id: string }) {
  const t = useT();
  const m = useAttendance(id);
  const [ask, setAsk] = useState(false);
  return (
    <>
      <div className="flex gap-2.5">
        <Button block loading={m.isPending && m.variables === true} disabled={m.isPending} onClick={() => m.mutate(true)}>{t('appt.coming')}</Button>
        <Button block variant="secondary" disabled={m.isPending} onClick={() => setAsk(true)}>{t('appt.notComing')}</Button>
      </div>
      <Sheet open={ask} onClose={() => setAsk(false)} title={t('appt.notComingTitle')}
        footer={<div className="flex gap-2.5">
          <Button block variant="secondary" onClick={() => setAsk(false)}>{t('appt.keep')}</Button>
          <Button block variant="danger" loading={m.isPending} onClick={() => m.mutate(false, { onSettled: () => setAsk(false) })}>{t('appt.cancelYes')}</Button>
        </div>}>
        <p className="text-[15px] leading-relaxed text-muted">{t('appt.notComingText')}</p>
      </Sheet>
    </>
  );
}

export function ReviewSheet({ a, open, onClose }: { a: Appointment; open: boolean; onClose: () => void }) {
  const t = useT();
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const send = useMutation({
    mutationFn: () => api.post(`/appointments/${a.id}/review`, { rating, text: text.trim() }),
    onSuccess: () => { toast(t('review.thanks'), 'ok'); refreshAppointments(); queryClient.invalidateQueries({ queryKey: ['staff', a.staffId] }); onClose(); },
    onError: (e) => { toastError(e); refreshAppointments(); },
  });
  return (
    <Sheet open={open} onClose={onClose} title={t('review.title')}
      footer={<Button size="lg" block disabled={!rating} loading={send.isPending} onClick={() => send.mutate()}>{t('review.send')}</Button>}>
      <div className="space-y-5">
        <div className="flex flex-col items-center gap-2 pt-1">
          <Avatar name={a.staffName} src={api.fileUrl(a.staffAvatarUrl)} size={64} />
          <p className="text-base font-bold">{a.staffName}</p>
        </div>
        <StarInput value={rating} onChange={setRating} />
        <TextArea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('review.ph')} aria-label={t('review.text')} />
      </div>
    </Sheet>
  );
}

const LINK_BTN = 'inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface text-sm font-semibold transition active:scale-[0.98]';

export function AppointmentCard({ a, detailed }: { a: Appointment; detailed?: boolean }) {
  const t = useT();
  const nav = useNavigate();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  useTick(30);
  const active = isActive(a.status);
  const cancel = useMutation({
    mutationFn: () => api.post<Appointment>(`/appointments/${a.id}/cancel`),
    onSuccess: () => { toast(t('appt.cancelled')); refreshAppointments(); queryClient.invalidateQueries({ queryKey: ['staff', a.staffId] }); setCancelOpen(false); },
    onError: (e) => { toastError(e); refreshAppointments(); setCancelOpen(false); },
  });

  const est = a.estimatedStart ? Date.parse(a.estimatedStart) : null;
  const delayed = est !== null && a.status !== 'in_progress' && est - Date.parse(a.scheduledStart) >= 5 * 60_000;
  const showLive = active && a.status !== 'in_progress' && a.aheadCount !== null && est !== null;
  const reason = a.cancelReason === 'auto_no_show' ? t('appt.autoNoShow') : a.cancelReason && a.cancelReason !== 'account_deleted' ? t('appt.reason', { text: a.cancelReason }) : null;

  return (
    <article className={cx('overflow-hidden rounded-card bg-surface shadow-card', active && 'ring-1 ring-brand/15')}>
      <div className="space-y-3 p-4">
        <div className="flex items-center gap-3">
          <Link to={`/s/${a.staffId}`}><Avatar name={a.staffName} src={api.fileUrl(a.staffAvatarUrl)} size={48} /></Link>
          <Link to={detailed ? `/s/${a.staffId}` : `/appointments/${a.id}`} className="min-w-0 flex-1">
            <p className="truncate text-base font-bold leading-tight">{a.staffName}</p>
            <p className="truncate text-[13px] text-muted">{a.businessName}</p>
          </Link>
          <StatusBadge status={a.status} />
        </div>

        <div className="flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xl font-extrabold leading-tight tracking-tight tnum">{fmtDateTime(a.scheduledStart)}</p>
            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
              <Scissors className="size-3.5 shrink-0" /><span className="truncate">{a.services.map((s) => s.name).join(', ')}</span>
            </p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[15px] font-bold tnum">{fmtMoney(a.finalAmount ?? a.totalPrice)}</p>
            <p className="text-xs text-muted">{fmtDuration(a.totalDurationMin)}</p>
          </div>
        </div>

        {a.status === 'in_progress' && (
          <p className="flex items-center gap-2 rounded-2xl bg-ok-soft px-3.5 py-2.5 text-sm font-bold text-ok"><Scissors className="size-4" />{t('appt.inProgress')}</p>
        )}
        {a.status === 'pending' && (
          <p className="flex items-start gap-2 rounded-2xl bg-warn-soft px-3.5 py-2.5 text-[13px] font-semibold leading-snug text-warn"><Clock className="mt-0.5 size-4 shrink-0" />{t('appt.pendingNote')}</p>
        )}
        {showLive && (
          <div className={cx('space-y-1 rounded-2xl px-3.5 py-3', delayed ? 'bg-warn-soft' : 'bg-brand-soft')}>
            <p className={cx('flex items-center gap-2 text-[15px] font-bold', delayed ? 'text-warn' : 'text-brand')}>
              <Users className="size-4" />{a.aheadCount ? t('appt.ahead', { n: a.aheadCount! }) : t('appt.aheadNone')}
            </p>
            <p className="text-[13px] font-semibold text-ink/80 tnum">{t('appt.estimate', { from: fmtTime(est!), to: fmtTime(est! + 15 * 60_000) })}</p>
            {delayed && <p className="flex items-center gap-1.5 text-xs font-bold text-warn"><AlertTriangle className="size-3.5" />{t('appt.delayed')}</p>}
          </div>
        )}

        {active && a.status !== 'in_progress' && a.attendance === 'asked' && !a.arrivedAt && (
          <div className="space-y-3 rounded-2xl border-2 border-warn/40 bg-warn-soft p-3.5">
            <div className="flex items-start gap-2.5">
              <HelpCircle className="mt-0.5 size-5 shrink-0 text-warn" />
              <div><p className="text-[15px] font-bold">{t('appt.askTitle')}</p><p className="text-[13px] leading-snug text-muted">{t('appt.askText')}</p></div>
            </div>
            <AttendanceButtons id={a.id} />
          </div>
        )}
        {active && a.status !== 'in_progress' && (a.arrivedAt || a.attendance === 'yes') && (
          <p className="flex items-center gap-2 text-[13px] font-bold text-ok"><CheckCircle2 className="size-4" />{t(a.arrivedAt ? 'appt.arrived' : 'appt.attendanceYes')}</p>
        )}
        {reason && <p className="rounded-2xl bg-danger-soft px-3.5 py-2.5 text-[13px] font-semibold text-danger">{reason}</p>}

        {detailed && (
          <div className="rounded-2xl bg-surface-2 px-4 py-2">
            {a.services.map((s, i) => <Row key={i} label={`${s.name} · ${fmtDuration(s.durationMin)}`} value={fmtMoney(s.price)} />)}
            <Row label={a.finalAmount !== null ? `${t('appt.paid')}${a.paymentMethod ? ` · ${paymentLabel(a.paymentMethod)}` : ''}` : t('appt.total')} value={fmtMoney(a.finalAmount ?? a.totalPrice)} strong />
            {a.clientNote && <Row label={t('appt.note')} value={a.clientNote} />}
          </div>
        )}
        {(detailed || active) && (
          <p className="flex items-start gap-1.5 text-[13px] text-muted"><MapPin className="mt-0.5 size-3.5 shrink-0" />{a.businessAddress}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-line p-3">
        {active ? (
          <>
            <a href={routeUrl(a.lat, a.lng)} target="_blank" rel="noreferrer" className={LINK_BTN}><Navigation className="size-4" />{t('common.route')}</a>
            {a.businessPhone && <a href={`tel:${a.businessPhone}`} className={LINK_BTN}><Phone className="size-4" />{t('common.call')}</a>}
            {a.status !== 'in_progress' && <button type="button" onClick={() => setCancelOpen(true)} className={cx(LINK_BTN, 'border-transparent bg-danger-soft text-danger')}>{t('common.cancel')}</button>}
          </>
        ) : (
          <>
            {a.status === 'completed' && !a.hasReview && (
              <button type="button" onClick={() => setReviewOpen(true)} className={cx(LINK_BTN, 'border-transparent bg-brand text-on-brand')}><Star className="size-4" />{t('appt.rate')}</button>
            )}
            {a.status === 'completed' && a.hasReview && <span className="inline-flex h-11 items-center gap-1.5 px-2 text-[13px] font-semibold text-muted"><Star className="size-4 fill-star text-star" />{t('appt.reviewed')}</span>}
            <button type="button" onClick={() => nav(`/s/${a.staffId}`)} className={LINK_BTN}><RotateCcw className="size-4" />{t('appt.again')}</button>
          </>
        )}
      </div>

      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('appt.cancelTitle')}
        footer={<div className="flex gap-2.5">
          <Button block variant="secondary" onClick={() => setCancelOpen(false)}>{t('appt.keep')}</Button>
          <Button block variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>{t('appt.cancelYes')}</Button>
        </div>}>
        <p className="text-[15px] leading-relaxed text-muted">{t('appt.cancelText')}</p>
      </Sheet>
      {reviewOpen && <ReviewSheet a={a} open onClose={() => setReviewOpen(false)} />}
    </article>
  );
}
