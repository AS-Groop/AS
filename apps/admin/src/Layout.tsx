import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, Outlet, useLocation } from 'react-router';
import { CalendarClock, LayoutDashboard, LogOut, Menu, MessageSquareText, ScrollText, Store, Users as UsersIcon, X } from 'lucide-react';
import type { AdminStats } from '@as/shared';
import { Avatar, cx, IconButton, ThemeToggle } from '@as/ui';
import { api } from './api.ts';
import { useT } from './i18n.ts';

const NAV = [
  { to: '/', key: 'nav.dashboard', icon: LayoutDashboard },
  { to: '/businesses', key: 'nav.businesses', icon: Store },
  { to: '/users', key: 'nav.users', icon: UsersIcon },
  { to: '/appointments', key: 'nav.appointments', icon: CalendarClock },
  { to: '/reviews', key: 'nav.reviews', icon: MessageSquareText },
  { to: '/audit', key: 'nav.audit', icon: ScrollText },
] as const;

export function Layout({ onLogout }: { onLogout: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  const me = useQuery({ queryKey: ['me'], queryFn: () => api.get<{ id: string; login: string; name: string }>('/admin/me'), refetchInterval: false });
  // Yon paneldagi "tasdiq kutmoqda" belgisi uchun
  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api.get<AdminStats>('/admin/stats') });
  const pending = stats.data?.businessesPending ?? 0;
  const name = me.data?.name || me.data?.login || '…';

  const nav = (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'}
          className={({ isActive }) => cx('flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition',
            isActive ? 'bg-brand text-on-brand' : 'text-muted hover:bg-surface-2 hover:text-ink')}>
          <n.icon className="size-[18px] shrink-0" />
          <span className="flex-1 truncate">{t(n.key)}</span>
          {n.to === '/businesses' && pending > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warn px-1.5 text-[11px] font-bold text-white tnum">{pending}</span>
          )}
        </NavLink>
      ))}
    </nav>
  );
  const brand = (
    <div className="flex items-center gap-3 px-5 py-5">
      <span className="grid size-10 place-items-center rounded-xl bg-ink text-sm font-extrabold text-bg">AS</span>
      <div className="leading-tight">
        <p className="font-extrabold">{t('brand')}</p>
        <p className="text-xs text-faint">{t('brandSub')}</p>
      </div>
    </div>
  );
  const footer = (
    <div className="flex items-center gap-3 border-t border-line p-4">
      <Avatar name={name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{name}</p>
        <p className="truncate text-xs text-faint">{me.data?.login}</p>
      </div>
      <ThemeToggle />
      <IconButton label={t('logout')} onClick={onLogout}><LogOut className="size-[18px]" /></IconButton>
    </div>
  );

  return (
    <div className="min-h-dvh lg:flex">
      {/* Kompyuter: doimiy yon panel */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        {brand}{nav}{footer}
      </aside>

      {/* Telefon: tepadagi panel va ochiladigan menyu */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-surface px-3 lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-ink text-xs font-extrabold text-bg">AS</span>
          <span className="font-extrabold">{t('brand')}</span>
        </div>
        <IconButton label={t('menu')} onClick={() => setOpen((v) => !v)}>{open ? <X className="size-5" /> : <Menu className="size-5" />}</IconButton>
      </header>
      {open && (
        <div className="fixed inset-0 top-14 z-30 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative flex max-h-full animate-fade-in flex-col border-b border-line bg-surface pt-2 shadow-pop">{nav}{footer}</div>
        </div>
      )}

      <main className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8"><Outlet /></div>
      </main>
    </div>
  );
}
