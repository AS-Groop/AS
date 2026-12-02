import { useEffect, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { ArrowLeft, CalendarCheck, Heart, Home, User } from 'lucide-react';
import { Button, cx, Empty, IconButton } from '@as/ui';
import { useT } from '../i18n.ts';

const TABS = [
  { to: '/', key: 'tab.home', icon: Home },
  { to: '/appointments', key: 'tab.appointments', icon: CalendarCheck },
  { to: '/favorites', key: 'tab.favorites', icon: Heart },
  { to: '/profile', key: 'tab.profile', icon: User },
] as const;

/** Ilova qobig'i: markazdagi ustun + asosiy sahifalarda pastki tab-bar */
export function Shell() {
  const t = useT();
  const { pathname } = useLocation();
  const showTabs = TABS.some((x) => x.to === pathname);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="mx-auto min-h-dvh w-full max-w-md bg-bg">
      <main className={cx(showTabs && 'pb-[calc(4.75rem+env(safe-area-inset-bottom))]')}><Outlet /></main>
      {showTabs && (
        <nav className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
          <div className="flex">
            {TABS.map(({ to, key, icon: Icon }) => (
              <NavLink key={to} to={to} end className={({ isActive }) =>
                cx('flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition', isActive ? 'text-brand' : 'text-faint hover:text-muted')}>
                {({ isActive }) => (<><Icon className="size-[22px]" strokeWidth={isActive ? 2.5 : 2} />{t(key)}</>)}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}

/** Ichki sahifalar sarlavhasi: orqaga tugmasi bilan */
export function TopBar({ title, right, back }: { title?: ReactNode; right?: ReactNode; back?: string }) {
  const t = useT();
  const nav = useNavigate();
  const goBack = () => (window.history.state?.idx > 0 ? nav(-1) : nav(back ?? '/', { replace: true }));
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-1 bg-bg/90 px-2 backdrop-blur">
      <IconButton label={t('common.back')} onClick={goBack}><ArrowLeft className="size-5" /></IconButton>
      <h1 className="min-w-0 flex-1 truncate text-[17px] font-bold">{title}</h1>
      {right}
    </header>
  );
}

/** Asosiy (tabli) sahifalar sarlavhasi */
export function PageTitle({ title, right }: { title: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-center justify-between gap-3 px-4 pb-2 pt-5">
      <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
      {right}
    </header>
  );
}

export function ErrorState({ onRetry, title }: { onRetry?: () => void; title?: string }) {
  const t = useT();
  return <Empty title={title ?? t('common.error')} action={onRetry && <Button variant="secondary" onClick={onRetry}>{t('common.retry')}</Button>} />;
}
