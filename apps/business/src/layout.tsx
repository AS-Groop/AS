import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router';
import { BarChart3, Bell, CalendarDays, Clock, Menu, ShieldAlert, Hourglass } from 'lucide-react';
import { cx, Empty, fmtRelative, IconButton, Sheet, toast, useEvents, useTick } from '@as/ui';
import { api, beep, refresh, useMember, useNotifications } from './api.ts';
import { useT } from './i18n.ts';

function StatusBanner() {
  const t = useT();
  const nav = useNavigate();
  const { business, staff } = useMember();
  if (business.status === 'active') return null;
  const pending = business.status === 'pending_review';
  return (
    <div className={cx('flex items-start gap-3 px-4 py-3 text-sm', pending ? 'bg-info-soft text-info' : 'bg-danger-soft text-danger')}>
      {pending ? <Hourglass className="mt-0.5 size-4 shrink-0" /> : <ShieldAlert className="mt-0.5 size-4 shrink-0" />}
      <div className="min-w-0 flex-1">
        <p className="font-bold">{t(`ban.${business.status}`)}</p>
        <p className="leading-snug opacity-90">{pending ? t('ban.pending.text') : business.rejectionReason}</p>
      </div>
      {business.status === 'rejected' && staff.role === 'owner' && (
        <button type="button" onClick={() => nav('/more/salon')} className="shrink-0 rounded-full bg-danger px-3 py-1.5 text-xs font-bold text-on-danger">{t('edit')}</button>
      )}
    </div>
  );
}

/** Yangi bildirishnoma kelganda ovozli signal va qisqa xabar (ilovaning istalgan sahifasida) */
function useNotifySignal() {
  const q = useNotifications();
  const unread = q.data?.unread ?? 0;
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (q.data === undefined) return;
    if (prev.current !== null && unread > prev.current) {
      beep();
      const n = q.data.items[0];
      if (n) toast(`${n.title}${n.body ? ` — ${n.body}` : ''}`);
    }
    prev.current = unread;
  }, [unread, q.data]);
}

export function NotificationsBell() {
  const t = useT();
  const q = useNotifications();
  const [open, setOpen] = useState(false);
  const unread = q.data?.unread ?? 0;
  async function show() {
    setOpen(true);
    if (unread) await api.post('/notifications/read').catch(() => {});
  }
  return (
    <>
      <IconButton label={t('notif.title')} onClick={show} className="relative">
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-on-danger">{unread > 9 ? '9+' : unread}</span>}
      </IconButton>
      <Sheet open={open} onClose={() => { setOpen(false); q.refetch(); }} title={t('notif.title')}>
        {!q.data?.items.length ? <Empty icon={<Bell />} title={t('notif.empty')} /> : (
          <ul className="divide-y divide-line">
            {q.data.items.map((n) => (
              <li key={n.id} className="py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <p className={cx('text-[15px]', n.readAt ? 'font-semibold' : 'font-extrabold')}>{n.title}</p>
                  <span className="shrink-0 text-xs text-faint">{fmtRelative(n.createdAt)}</span>
                </div>
                {n.body && <p className="mt-0.5 text-sm leading-snug text-muted">{n.body}</p>}
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

/** Asosiy tablar sarlavhasi */
export function TabHeader({ title, sub, action }: { title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-center gap-2 px-4 pb-2 pt-4">
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-2xl font-extrabold leading-tight">{title}</h1>
        {sub && <p className="truncate text-sm text-muted">{sub}</p>}
      </div>
      {action}
      <NotificationsBell />
    </header>
  );
}

export function Shell() {
  const t = useT();
  const { staff } = useMember();
  useEvents(api, [staff.id], refresh);
  useTick(30);
  useNotifySignal();
  const tabs = [
    { to: '/', icon: Clock, label: t('tab.today') },
    { to: '/calendar', icon: CalendarDays, label: t('tab.calendar') },
    { to: '/reports', icon: BarChart3, label: t('tab.reports') },
    { to: '/more', icon: Menu, label: t('tab.more') },
  ];
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col bg-bg">
      <StatusBanner />
      <main className="flex-1 pb-24"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-md border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        {tabs.map(({ to, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={to === '/'}
            className={({ isActive }) => cx('flex h-16 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-bold transition', isActive ? 'text-brand' : 'text-faint')}>
            <Icon className="size-6" />{label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
