import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { CalendarCheck, CheckCircle2, LogIn } from 'lucide-react';
import type { Appointment } from '@as/shared';
import { ApiFail, Button, Empty, PageLoader, Section, Skeleton, useEvents } from '@as/ui';
import { api, isActive, queryClient } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { AppointmentCard } from '../components/AppointmentCard.tsx';
import { ErrorState, PageTitle, TopBar } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';

export function GuestGate({ text }: { text: string }) {
  const t = useT();
  const { requireAuth } = useAuth();
  return <Empty icon={<LogIn />} title={text} action={<Button onClick={() => requireAuth()}>{t('appt.login')}</Button>} />;
}

export function AppointmentsPage() {
  const t = useT();
  const nav = useNavigate();
  const { user, ready } = useAuth();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['appointments'], queryFn: () => api.get<Appointment[]>('/me/appointments'), enabled: !!user, refetchInterval: 45_000,
  });
  const active = (data ?? []).filter((a) => isActive(a.status)).sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart));
  const history = (data ?? []).filter((a) => !isActive(a.status));
  // Faol yozuvlar ustalari navbati o'zgarsa — "oldingizda N kishi" yangilanadi
  useEvents(api, [...new Set(active.map((a) => a.staffId))], () => queryClient.invalidateQueries({ queryKey: ['appointments'] }), active.length > 0);

  return (
    <div>
      <PageTitle title={t('appt.title')} />
      <div className="space-y-6 px-4 pt-2">
        {!ready ? <PageLoader />
          : !user ? <GuestGate text={t('appt.guest')} />
            : isPending ? <div className="space-y-3"><Skeleton className="h-52 rounded-card" /><Skeleton className="h-40 rounded-card" /></div>
              : isError ? <ErrorState onRetry={() => refetch()} />
                : !data.length ? <Empty icon={<CalendarCheck />} title={t('appt.empty')} text={t('appt.emptyText')} action={<Button onClick={() => nav('/')}>{t('appt.find')}</Button>} />
                  : (
                    <>
                      {active.length > 0 && <Section title={t('appt.active')}><div className="space-y-3">{active.map((a) => <AppointmentCard key={a.id} a={a} />)}</div></Section>}
                      {history.length > 0 && <Section title={t('appt.history')}><div className="space-y-3">{history.map((a) => <AppointmentCard key={a.id} a={a} />)}</div></Section>}
                    </>
                  )}
      </div>
    </div>
  );
}

export function AppointmentDetailPage() {
  const t = useT();
  const { id } = useParams();
  const { user, ready } = useAuth();
  const created = !!(useLocation().state as { created?: boolean } | null)?.created;
  const { data: a, isPending, error, refetch } = useQuery({
    queryKey: ['appointment', id], queryFn: () => api.get<Appointment>(`/appointments/${id}`), enabled: !!user && !!id, refetchInterval: 45_000,
  });
  useEvents(api, a && isActive(a.status) ? [a.staffId] : [], () => queryClient.invalidateQueries({ queryKey: ['appointment', id] }), !!a && isActive(a.status));

  return (
    <div className="pb-8">
      <TopBar title={t('appt.detail')} back="/appointments" />
      <div className="space-y-4 px-4 pt-1">
        {!ready ? <PageLoader />
          : !user ? <GuestGate text={t('appt.guest')} />
            : isPending ? <Skeleton className="h-72 rounded-card" />
              : error || !a ? <ErrorState title={error instanceof ApiFail && error.status < 500 && error.status > 0 ? t('appt.notFound') : undefined} onRetry={() => refetch()} />
                : (
                  <>
                    {created && isActive(a.status) && (
                      <div className="flex items-center gap-3 rounded-card bg-ok-soft p-4 animate-sheet-up">
                        <CheckCircle2 className="size-9 shrink-0 text-ok" />
                        <div>
                          <p className="text-lg font-extrabold leading-tight text-ok">{t(a.status === 'pending' ? 'appt.createdPending' : 'appt.created')}</p>
                          <p className="text-[13px] font-medium leading-snug text-ink/75">{t('book.rule')}</p>
                        </div>
                      </div>
                    )}
                    <AppointmentCard a={a} detailed />
                    <Link to="/appointments" className="block py-2 text-center text-sm font-bold text-brand">{t('appt.all')}</Link>
                  </>
                )}
      </div>
    </div>
  );
}
