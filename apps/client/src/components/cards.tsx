import { Link } from 'react-router';
import { MapPin, Users } from 'lucide-react';
import type { BusinessCard, StaffCard } from '@as/shared';
import { Avatar, Badge, Cover, cx, fmtDistance, fmtDuration, fmtMoney, LiveBadge, liveSummary, Skeleton, Stars } from '@as/ui';
import { api } from '../api.ts';
import { t, useT } from '../i18n.ts';

/** Salon holati: yorliq va rang */
export function bizState(b: BusinessCard): { tone: 'ok' | 'warn' | 'neutral'; label: string; hint: string } {
  if (!b.openNow) return { tone: 'neutral', label: t('biz.closed'), hint: '' };
  if (b.freeStaff > 0) return { tone: 'ok', label: t('biz.open'), hint: t('biz.freeStaff', { n: b.freeStaff }) };
  return { tone: 'warn', label: t('biz.open'), hint: b.minWaitMin !== null ? t('biz.wait', { time: fmtDuration(b.minWaitMin) }) : '' };
}

export function BusinessCardView({ b, compact }: { b: BusinessCard; compact?: boolean }) {
  useT();
  const s = bizState(b);
  return (
    <Link to={`/b/${b.id}`} className="block overflow-hidden rounded-card bg-surface shadow-card transition active:scale-[0.99]">
      <Cover name={b.name} src={api.fileUrl(b.coverUrl)} className={compact ? 'h-20' : 'h-32'}>
        <div className="absolute left-3 top-3"><Badge tone={s.tone} dot className="shadow-card">{s.label}</Badge></div>
        {b.distanceKm !== null && (
          <span className="absolute right-3 top-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white backdrop-blur">{fmtDistance(b.distanceKm)}</span>
        )}
      </Cover>
      <div className="space-y-1.5 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 truncate text-[17px] font-bold leading-tight">{b.name}</h3>
          <Stars value={b.ratingAvg} count={b.ratingCount} />
        </div>
        <p className="flex items-center gap-1 truncate text-sm text-muted"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{b.address}</span></p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[13px] font-semibold">
          <span className="inline-flex items-center gap-1 text-muted"><Users className="size-3.5" />{t('biz.staffCount', { n: b.staffCount })}</span>
          {s.hint && <span className={cx(s.tone === 'ok' ? 'text-ok' : 'text-warn')}>{s.hint}</span>}
          {b.minPrice !== null && <span className="ml-auto tnum text-ink">{t('common.from', { price: fmtMoney(b.minPrice) })}</span>}
        </div>
      </div>
    </Link>
  );
}

export function StaffCardView({ s, showBusiness = true }: { s: StaffCard; showBusiness?: boolean }) {
  useT();
  const summary = liveSummary(s.live);
  return (
    <Link to={`/s/${s.id}`} className="flex items-center gap-3.5 rounded-card bg-surface p-3.5 shadow-card transition active:scale-[0.99]">
      <Avatar name={s.displayName} src={api.fileUrl(s.avatarUrl)} size={60} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h3 className="min-w-0 truncate text-base font-bold leading-tight">{s.displayName}</h3>
          <Stars value={s.ratingAvg} count={s.ratingCount} />
        </div>
        {showBusiness && (
          <p className="truncate text-[13px] text-muted">
            {s.businessName}{s.distanceKm !== null && <span className="text-faint"> · {fmtDistance(s.distanceKm)}</span>}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5">
          <LiveBadge live={s.live} />
          {summary && <span className="text-xs font-semibold text-muted">{summary}</span>}
          {s.minPrice !== null && <span className="ml-auto text-[13px] font-bold tnum">{t('common.from', { price: fmtMoney(s.minPrice) })}</span>}
        </div>
      </div>
    </Link>
  );
}

export function CardSkeletons({ kind, n = 4 }: { kind: 'salon' | 'staff'; n?: number }) {
  return <div className="space-y-3">{Array.from({ length: n }, (_, i) => <Skeleton key={i} className={kind === 'salon' ? 'h-56 rounded-card' : 'h-[88px] rounded-card'} />)}</div>;
}
