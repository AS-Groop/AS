import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Bell, CalendarClock, CheckCircle2, HelpCircle, Star, XCircle } from 'lucide-react';
import type { Appointment, Notification } from '@as/shared';
import { Button, cx, Empty, fmtRelative, Skeleton } from '@as/ui';
import { api, isActive, queryClient } from '../api.ts';
import { useNotifications } from '../App.tsx';
import { useAuth } from '../auth.tsx';
import { AttendanceButtons, ReviewSheet } from '../components/AppointmentCard.tsx';
import { ErrorState, TopBar } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';
import { GuestGate } from './Appointments.tsx';

function iconFor(type: string) {
  if (type.includes('cancel') || type.includes('reject') || type.includes('no_show') || type.includes('expired')) return { Icon: XCircle, cls: 'bg-danger-soft text-danger' };
  if (type === 'reminder' || type === 'attendance_request') return { Icon: HelpCircle, cls: 'bg-warn-soft text-warn' };
  if (type === 'review_prompt') return { Icon: Star, cls: 'bg-warn-soft text-star' };
  if (type === 'booking_confirmed') return { Icon: CheckCircle2, cls: 'bg-ok-soft text-ok' };
  if (type === 'delay' || type === 'rescheduled' || type === 'booking_waiting') return { Icon: CalendarClock, cls: 'bg-info-soft text-info' };
  return { Icon: Bell, cls: 'bg-surface-2 text-muted' };
}

export function NotificationsPage() {
  const t = useT();
  const { user, ready } = useAuth();
  const { data, isPending, isError, refetch } = useNotifications(!!user);
  const appts = useQuery({ queryKey: ['appointments'], queryFn: () => api.get<Appointment[]>('/me/appointments'), enabled: !!user });
  const [review, setReview] = useState<Appointment | null>(null);

  // Sahifa ochilganda hammasi o'qilgan deb belgilanadi (ko'rinishdagi "yangi" belgisi shu tashrifda saqlanadi)
  const unread = data?.unread ?? 0;
  useEffect(() => {
    if (!user || !unread) return;
    api.post('/notifications/read').then(() =>
      queryClient.setQueryData(['notifications'], (old: typeof data) => old && { ...old, unread: 0 })).catch(() => {});
  }, [user, unread]);

  const byId = new Map((appts.data ?? []).map((a) => [a.id, a]));

  return (
    <div className="pb-8">
      <TopBar title={t('common.notifications')} />
      <div className="space-y-2.5 px-4 pt-1">
        {!ready ? null
          : !user ? <GuestGate text={t('appt.guest')} />
            : isPending ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-card" />)
              : isError ? <ErrorState onRetry={() => refetch()} />
                : !data.items.length ? <Empty icon={<Bell />} title={t('notif.empty')} text={t('notif.emptyText')} />
                  : data.items.map((n) => <Item key={n.id} n={n} a={n.data.appointmentId ? byId.get(n.data.appointmentId) : undefined} onReview={setReview} />)}
      </div>
      {review && <ReviewSheet a={review} open onClose={() => setReview(null)} />}
    </div>
  );
}

function Item({ n, a, onReview }: { n: Notification; a?: Appointment; onReview: (a: Appointment) => void }) {
  const t = useT();
  const nav = useNavigate();
  const { Icon, cls } = iconFor(n.type);
  const canAnswer = n.data.action === 'confirm_attendance' && !!a && isActive(a.status) && a.status !== 'in_progress' && a.attendance === 'asked' && !a.arrivedAt;
  const canReview = n.data.action === 'review' && !!a && a.status === 'completed' && !a.hasReview;
  const open = () => n.data.appointmentId && nav(`/appointments/${n.data.appointmentId}`);
  return (
    <div className={cx('rounded-card bg-surface p-3.5 shadow-card', !n.readAt && 'ring-1 ring-brand/30')}>
      <button type="button" onClick={open} disabled={!n.data.appointmentId} className="flex w-full items-start gap-3 text-left disabled:cursor-default">
        <span className={cx('grid size-10 shrink-0 place-items-center rounded-full', cls)}><Icon className="size-5" /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="text-[15px] font-bold leading-snug">{n.title}</span>
            {!n.readAt && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand" />}
          </span>
          {n.body && <span className="mt-0.5 block text-sm leading-snug text-muted">{n.body}</span>}
          <span className="mt-1 block text-xs text-faint">{fmtRelative(n.createdAt)}</span>
        </span>
      </button>
      {canAnswer && <div className="mt-3"><AttendanceButtons id={a!.id} /></div>}
      {canReview && <Button className="mt-3" size="sm" block onClick={() => onReview(a!)}><Star className="size-4" />{t('appt.rate')}</Button>}
    </div>
  );
}
