import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router';
import { Check, Clock, Heart, Images, MessageSquare, Phone, Scissors, Users, X } from 'lucide-react';
import type { QueueItem, Review, Service, StaffDetail, WorkingHour } from '@as/shared';
import {
  ApiFail, Avatar, Badge, Button, cx, Empty, fmtDate, fmtDuration, fmtMinutes, fmtMoney, fmtTime, IconButton, LiveBadge, liveSummary,
  PageLoader, Section, Stars, toastError, useEvents, useTick, weekdayName, weekdayOf, localDate,
} from '@as/ui';
import { api, qs, queryClient } from '../api.ts';
import { useAuth, useGeoParams } from '../auth.tsx';
import { ErrorState, TopBar } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';

export const useStaff = (id: string | undefined) => {
  const geoParams = useGeoParams();
  return useQuery({
    queryKey: ['staff', id, geoParams],
    queryFn: () => api.get<StaffDetail>(`/staff/${id}${qs(geoParams)}`), enabled: !!id, refetchInterval: 60_000,
  });
};

export function StaffPage() {
  const t = useT();
  const { id } = useParams();
  const nav = useNavigate();
  const { requireAuth } = useAuth();
  const { data: s, isPending, error, refetch } = useStaff(id);
  const [picked, setPicked] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  useTick(30);
  useEvents(api, id ? [id] : [], () => queryClient.invalidateQueries({ queryKey: ['staff', id] }), !!id);

  const fav = useMutation({
    mutationFn: (on: boolean) => (on ? api.put(`/favorites/${id}`) : api.del(`/favorites/${id}`)),
    onMutate: (on) => queryClient.setQueriesData<StaffDetail>({ queryKey: ['staff', id] }, (old) => old && { ...old, isFavorite: on }),
    onError: (e) => { toastError(e); queryClient.invalidateQueries({ queryKey: ['staff', id] }); },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['favorites'] }),
  });

  if (isPending) return <><TopBar /><PageLoader /></>;
  if (error || !s) {
    const missing = error instanceof ApiFail && (error.status === 404 || error.status === 400);
    return <><TopBar /><ErrorState title={missing ? t('staff.notFound') : undefined} onRetry={missing ? undefined : () => refetch()} /></>;
  }

  const chosen = s.services.filter((x) => picked.includes(x.id));
  const total = chosen.reduce((a, x) => a + x.price, 0);
  const duration = chosen.reduce((a, x) => a + x.durationMin, 0);
  const toggle = (sid: string) => setPicked((p) => (p.includes(sid) ? p.filter((x) => x !== sid) : p.length >= 6 ? p : [...p, sid]));
  const summary = liveSummary(s.live);

  return (
    <div className="pb-32">
      <TopBar title={s.displayName} right={
        <IconButton label={t(s.isFavorite ? 'staff.favRemove' : 'staff.favAdd')} onClick={() => requireAuth(() => fav.mutate(!s.isFavorite))}>
          <Heart className={cx('size-[22px] transition', s.isFavorite && 'fill-danger text-danger')} />
        </IconButton>} />

      <div className="space-y-6 px-4 pt-1">
        <div className="rounded-card bg-surface p-4 shadow-card">
          <div className="flex items-center gap-4">
            <Avatar name={s.displayName} src={api.fileUrl(s.avatarUrl)} size={76} />
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="truncate text-xl font-extrabold leading-tight">{s.displayName}</h2>
              <Link to={`/b/${s.businessId}`} className="block truncate text-sm font-semibold text-brand">{s.businessName}</Link>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
                <Stars value={s.ratingAvg} count={s.ratingCount} />
                {s.experienceYears !== null && <span>{t('staff.experience', { n: s.experienceYears })}</span>}
              </div>
            </div>
          </div>
          {s.bio && <p className="mt-3 text-[15px] leading-relaxed text-muted">{s.bio}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
            <LiveBadge live={s.live} />
            {summary && <span className="text-[13px] font-semibold text-muted">{summary}</span>}
          </div>
          <TodayHours hours={s.workingHours} />
        </div>

        <Section title={t('staff.queue')}><Queue items={s.queue} /></Section>

        <Section title={t('staff.services')}>
          {!s.acceptsOnline && (
            <div className="space-y-3 rounded-card bg-warn-soft p-4">
              <p className="text-sm font-semibold leading-relaxed text-warn">{t('staff.offline')}</p>
              {s.phone && <a href={`tel:${s.phone}`} className="inline-flex h-11 items-center gap-2 rounded-2xl bg-surface px-4 text-sm font-bold text-ink"><Phone className="size-4" />{t('common.call')}</a>}
            </div>
          )}
          {s.services.length ? (
            <div className="overflow-hidden rounded-card bg-surface shadow-card">
              {s.services.map((x, i) => <ServiceRow key={x.id} s={x} on={picked.includes(x.id)} first={i === 0} selectable={s.acceptsOnline} onToggle={() => toggle(x.id)} />)}
            </div>
          ) : <Empty icon={<Scissors />} title={t('staff.noServices')} />}
        </Section>

        {s.portfolio.length > 0 && (
          <Section title={<span className="inline-flex items-center gap-1.5"><Images className="size-3.5" />{t('staff.portfolio')}</span>}>
            <div className="grid grid-cols-3 gap-2">
              {s.portfolio.map((p) => (
                <button key={p.id} type="button" onClick={() => setPhoto(api.fileUrl(p.url))} className="aspect-square overflow-hidden rounded-2xl bg-surface-2 transition active:scale-95">
                  <img src={api.fileUrl(p.url)!} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          </Section>
        )}

        <Section title={`${t('staff.reviews')}${s.ratingCount ? ` · ${s.ratingCount}` : ''}`}>
          {s.reviews.length ? <div className="space-y-3">{s.reviews.map((r) => <ReviewItem key={r.id} r={r} />)}</div>
            : <Empty icon={<MessageSquare />} title={t('staff.noReviews')} />}
        </Section>
      </div>

      {s.acceptsOnline && s.services.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-line bg-surface/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              {chosen.length ? (
                <>
                  <p className="truncate text-lg font-extrabold leading-tight tnum">{fmtMoney(total)}</p>
                  <p className="truncate text-xs font-medium text-muted">{t('staff.selected', { n: chosen.length })} · {fmtDuration(duration)}</p>
                </>
              ) : <p className="text-sm font-semibold text-muted">{t('staff.pick')}</p>}
            </div>
            <Button size="lg" disabled={!chosen.length} className="min-w-36" onClick={() => nav(`/s/${s.id}/book?services=${picked.join(',')}`)}>{t('staff.book')}</Button>
          </div>
        </div>
      )}

      {photo && (
        <div className="fixed inset-0 z-50 grid animate-fade-in place-items-center bg-black/90 p-3" onClick={() => setPhoto(null)} role="dialog" aria-modal="true">
          <img src={photo} alt="" className="max-h-full max-w-full rounded-2xl object-contain" />
          <button type="button" aria-label={t('common.close')} className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-white/15 text-white"><X className="size-5" /></button>
        </div>
      )}
    </div>
  );
}

function TodayHours({ hours }: { hours: WorkingHour[] }) {
  const t = useT();
  const wd = weekdayOf(localDate());
  const today = hours.filter((h) => h.weekday === wd);
  return (
    <p className="mt-2.5 flex items-center gap-1.5 text-[13px] text-muted">
      <Clock className="size-3.5 shrink-0" />
      <span>{weekdayName(wd)}: {today.length ? today.map((h) => `${fmtMinutes(h.startMin)}–${fmtMinutes(h.endMin)}`).join(', ') : t('staff.dayOff')}</span>
    </p>
  );
}

function Queue({ items }: { items: QueueItem[] }) {
  const t = useT();
  if (!items.length) return <div className="rounded-card bg-ok-soft p-4"><p className="font-bold text-ok">{t('staff.queueEmpty')}</p><p className="text-sm text-ok/80">{t('staff.queueEmptyText')}</p></div>;
  let n = 0;
  return (
    <ol className="overflow-hidden rounded-card bg-surface shadow-card">
      {items.map((q, i) => {
        const current = q.status === 'in_progress';
        if (!q.mine) n++;
        return (
          <li key={i} className={cx('flex items-center gap-3 px-4 py-3', i > 0 && 'border-t border-line', q.mine && 'bg-brand-soft')}>
            <span className={cx('grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold', current ? 'bg-ok text-white' : q.mine ? 'bg-brand text-on-brand' : 'bg-surface-2 text-muted')}>
              {current ? <Scissors className="size-4" /> : i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{q.mine ? t('staff.you') : t('staff.client', { n })}</span>
            {current && <Badge tone="ok">{t('staff.now')}</Badge>}
            {q.status === 'pending' && <Badge tone="warn" dot>…</Badge>}
            <span className="text-sm font-semibold text-muted tnum">{fmtTime(q.start)}–{fmtTime(q.end)}</span>
          </li>
        );
      })}
      <li className="flex items-center gap-2 border-t border-line bg-surface-2/60 px-4 py-2 text-xs font-medium text-muted"><Users className="size-3.5" />{items.length}</li>
    </ol>
  );
}

function ServiceRow({ s, on, first, selectable, onToggle }: { s: Service; on: boolean; first: boolean; selectable: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} disabled={!selectable} onClick={onToggle}
      className={cx('flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition disabled:cursor-default', !first && 'border-t border-line', on && 'bg-brand-soft')}>
      {selectable && (
        <span className={cx('grid size-6 shrink-0 place-items-center rounded-lg border-2 transition', on ? 'border-brand bg-brand text-on-brand' : 'border-line')}>
          {on && <Check className="size-4" strokeWidth={3} />}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{s.name}</span>
        <span className="block text-[13px] text-muted">{fmtDuration(s.durationMin)}</span>
      </span>
      <span className="text-[15px] font-bold tnum">{fmtMoney(s.price)}</span>
    </button>
  );
}

export function ReviewItem({ r }: { r: Review }) {
  const t = useT();
  return (
    <div className="space-y-2 rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2.5">
        <Avatar name={r.clientName} size={32} />
        <span className="min-w-0 flex-1 truncate text-sm font-bold">{r.clientName}</span>
        <Stars value={r.rating} />
      </div>
      {r.text && <p className="text-[15px] leading-relaxed">{r.text}</p>}
      <p className="text-xs text-faint">{fmtDate(r.createdAt, { relative: true, weekday: false })}</p>
      {r.replyText && (
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="text-xs font-bold text-muted">{t('staff.reply')}</p>
          <p className="mt-0.5 text-sm leading-relaxed">{r.replyText}</p>
        </div>
      )}
    </div>
  );
}
