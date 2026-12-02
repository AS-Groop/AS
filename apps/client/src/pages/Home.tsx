import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { Bell, ChevronRight, Hand, LocateFixed, Scissors, Search, Sparkles, X } from 'lucide-react';
import type { Appointment, BusinessCard, StaffCard } from '@as/shared';
import { Avatar, Chip, cx, Empty, fmtDateTime, LIVE_COLOR, LocaleSwitch, MapView, Segmented, useEvents, type MapPoint } from '@as/ui';
import { api, isActive, qs, queryClient } from '../api.ts';
import { useNotifications } from '../App.tsx';
import { useAuth, useGeoParams } from '../auth.tsx';
import { BusinessCardView, CardSkeletons, StaffCardView } from '../components/cards.tsx';
import { ErrorState } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';

type View = 'salons' | 'staff' | 'map';
type Sort = 'near' | 'rating' | 'wait';

function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const i = setTimeout(() => setV(value), ms); return () => clearTimeout(i); }, [value, ms]);
  return v;
}

export function Home() {
  const t = useT();
  const { user, geo } = useAuth();
  const geoParams = useGeoParams();
  const [params, setParams] = useSearchParams();
  const view = (params.get('v') as View) || 'salons';
  const sort = (params.get('sort') as Sort) || (geo.pos ? 'near' : 'rating');
  const only = params.get('only') === '1';
  const [q, setQ] = useState(params.get('q') ?? '');
  const dq = useDebounced(q.trim());
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v === null ? next.delete(k) : next.set(k, v);
    setParams(next, { replace: true });
  };

  const salons = useQuery({
    queryKey: ['businesses', dq, sort, only && view === 'salons', geoParams],
    queryFn: () => api.get<BusinessCard[]>(`/businesses${qs({ ...geoParams, q: dq, sort, openNow: only && view === 'salons' })}`),
    enabled: view !== 'staff', placeholderData: (p) => p, refetchInterval: 60_000,
  });
  const staff = useQuery({
    queryKey: ['staffList', dq, sort, only, geoParams],
    queryFn: () => api.get<StaffCard[]>(`/staff${qs({ ...geoParams, q: dq, sort, freeNow: only })}`),
    enabled: view === 'staff', placeholderData: (p) => p, refetchInterval: 60_000,
  });
  const notif = useNotifications(!!user);
  const mine = useQuery({ queryKey: ['appointments'], queryFn: () => api.get<Appointment[]>('/me/appointments'), enabled: !!user });
  const active = mine.data?.filter((a) => isActive(a.status)).sort((a, b) => a.scheduledStart.localeCompare(b.scheduledStart))[0];

  // Ro'yxatdagi ustalar navbati o'zgarsa — jonli yangilanadi
  const staffIds = useMemo(() => (view === 'staff' ? (staff.data ?? []).slice(0, 40).map((s) => s.id) : []), [view, staff.data]);
  useEvents(api, staffIds, () => queryClient.invalidateQueries({ queryKey: ['staffList'] }), staffIds.length > 0);

  const cats = [
    { key: 'cat.barber', icon: Scissors, on: true }, { key: 'cat.beauty', icon: Sparkles, on: false },
    { key: 'cat.nails', icon: Hand, on: false }, { key: 'cat.massage', icon: Hand, on: false },
  ] as const;

  return (
    <div>
      <header className="flex items-center gap-3 px-4 pb-1 pt-4">
        <div className="grid size-11 place-items-center rounded-2xl bg-brand text-lg font-extrabold tracking-tight text-on-brand">AS</div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-extrabold leading-tight">{user?.name || 'AS'}</p>
          <p className="truncate text-xs font-medium text-muted">{t('home.tagline')}</p>
        </div>
        <LocaleSwitch />
        <Link to="/notifications" aria-label={t('common.notifications')} className="relative grid size-10 place-items-center rounded-full hover:bg-surface-2">
          <Bell className="size-[22px]" />
          {!!notif.data?.unread && (
            <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">{Math.min(notif.data.unread, 99)}</span>
          )}
        </Link>
      </header>

      <div className="space-y-4 px-4 pt-3">
        {active && <ActiveBanner a={active} />}

        <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4">
          {cats.map(({ key, icon: Icon, on }) => (
            <div key={key} aria-disabled={!on}
              className={cx('flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2.5', on ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-faint')}>
              <Icon className="size-[18px]" />
              <span className="text-sm font-bold">{t(key)}</span>
              {!on && <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] font-bold text-muted">{t('cat.soon')}</span>}
            </div>
          ))}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('home.search')} enterKeyHint="search"
            className="h-12 w-full rounded-2xl border border-line bg-surface pl-11 pr-10 text-[15px] placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15" />
          {q && <button type="button" aria-label={t('common.close')} onClick={() => setQ('')} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-faint"><X className="size-4" /></button>}
        </div>

        <Segmented value={view} onChange={(v) => set({ v: v === 'salons' ? null : v, only: null })}
          options={[{ value: 'salons', label: t('home.view.salons') }, { value: 'staff', label: t('home.view.staff') }, { value: 'map', label: t('home.view.map') }]} />

        {view !== 'map' && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {(['near', 'rating', 'wait'] as Sort[]).map((s) => <Chip key={s} active={sort === s} onClick={() => set({ sort: s })}>{t(`home.sort.${s}`)}</Chip>)}
            <span className="mx-0.5 w-px shrink-0 self-stretch bg-line" />
            <Chip active={only} onClick={() => set({ only: only ? null : '1' })}>{t(view === 'staff' ? 'home.filter.free' : 'home.filter.open')}</Chip>
          </div>
        )}

        {geo.status === 'denied' && view !== 'map' && (
          <div className="flex items-center gap-2 rounded-2xl bg-surface-2 px-3.5 py-2.5 text-[13px] text-muted">
            <LocateFixed className="size-4 shrink-0" /><span className="flex-1">{t('home.geoOff')}</span>
            <button type="button" onClick={geo.ask} className="font-bold text-brand">{t('home.geoAsk')}</button>
          </div>
        )}

        {view === 'salons' && (
          salons.isPending ? <CardSkeletons kind="salon" n={3} />
            : salons.isError ? <ErrorState onRetry={() => salons.refetch()} />
              : !salons.data.length ? <Empty icon={<Search />} title={t('home.empty')} text={t('home.emptyText')} />
                : <div className="space-y-3">{salons.data.map((b) => <BusinessCardView key={b.id} b={b} />)}</div>
        )}
        {view === 'staff' && (
          staff.isPending ? <CardSkeletons kind="staff" n={6} />
            : staff.isError ? <ErrorState onRetry={() => staff.refetch()} />
              : !staff.data.length ? <Empty icon={<Search />} title={t('home.empty')} text={t('home.emptyText')} />
                : <div className="space-y-3">{staff.data.map((s) => <StaffCardView key={s.id} s={s} />)}</div>
        )}
      </div>
      {view === 'map' && <HomeMap list={salons.data ?? []} loading={salons.isPending} />}
    </div>
  );
}

function ActiveBanner({ a }: { a: Appointment }) {
  const t = useT();
  const today = a.aheadCount !== null;
  return (
    <Link to={`/appointments/${a.id}`} className="flex items-center gap-3 rounded-card bg-brand p-3.5 text-on-brand shadow-card transition active:scale-[0.99]">
      <Avatar name={a.staffName} src={api.fileUrl(a.staffAvatarUrl)} size={44} className="ring-2 ring-white/30" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-wide opacity-80">{t('home.active')}</p>
        <p className="truncate text-[15px] font-bold leading-tight">{a.staffName} · {fmtDateTime(a.estimatedStart ?? a.scheduledStart)}</p>
        <p className="truncate text-xs font-medium opacity-85">
          {a.status === 'in_progress' ? t('appt.inProgress') : today ? (a.aheadCount ? t('appt.ahead', { n: a.aheadCount! }) : t('appt.aheadNone')) : a.businessName}
        </p>
      </div>
      <ChevronRight className="size-5 shrink-0 opacity-80" />
    </Link>
  );
}

function HomeMap({ list, loading }: { list: BusinessCard[]; loading: boolean }) {
  const t = useT();
  const { geo } = useAuth();
  const [activeId, setActiveId] = useState<string | null>(null);
  const points: MapPoint[] = useMemo(() => list.map((b) => ({
    id: b.id, lat: b.lat, lng: b.lng,
    color: !b.openNow ? LIVE_COLOR.closed : b.freeStaff > 0 ? LIVE_COLOR.free : LIVE_COLOR.busy,
    label: !b.openNow ? '–' : b.freeStaff > 0 || b.minWaitMin === 0 ? '✓' : b.minWaitMin !== null ? `${b.minWaitMin}'` : '•',
  })), [list]);
  const active = list.find((b) => b.id === activeId);
  return (
    <div className="relative mt-4">
      <MapView points={points} me={geo.pos} activeId={activeId} onSelect={setActiveId}
        className="z-0 h-[calc(100dvh-21rem-env(safe-area-inset-bottom))] min-h-80 w-full" />
      {!active && !loading && (
        <div className="pointer-events-none absolute inset-x-0 top-3 z-10 flex justify-center">
          <span className="rounded-full bg-surface/95 px-3 py-1.5 text-xs font-semibold text-muted shadow-card">{t('home.mapHint')}</span>
        </div>
      )}
      {active && (
        <div className="absolute inset-x-3 bottom-3 z-10 animate-sheet-up">
          <button type="button" aria-label={t('common.close')} onClick={() => setActiveId(null)}
            className="absolute -top-3 right-1 z-10 grid size-8 place-items-center rounded-full bg-surface text-muted shadow-card"><X className="size-4" /></button>
          <BusinessCardView b={active} compact />
        </div>
      )}
    </div>
  );
}
