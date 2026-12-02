import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { MapPin, Navigation, Phone, Users } from 'lucide-react';
import type { BusinessDetail } from '@as/shared';
import { ApiFail, Badge, Cover, Empty, fmtDistance, fmtPhone, PageLoader, routeUrl, Section, Stars, useEvents } from '@as/ui';
import { api, qs, queryClient } from '../api.ts';
import { useGeoParams } from '../auth.tsx';
import { bizState, StaffCardView } from '../components/cards.tsx';
import { ErrorState, TopBar } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';

const LINK_BTN = 'inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold transition active:scale-[0.98]';

export function BusinessPage() {
  const t = useT();
  const { id } = useParams();
  const geoParams = useGeoParams();
  const { data: b, isPending, error, refetch } = useQuery({
    queryKey: ['business', id, geoParams],
    queryFn: () => api.get<BusinessDetail>(`/businesses/${id}${qs(geoParams)}`), refetchInterval: 60_000,
  });
  const staffIds = useMemo(() => b?.staff.map((s) => s.id) ?? [], [b]);
  useEvents(api, staffIds, () => queryClient.invalidateQueries({ queryKey: ['business', id] }), staffIds.length > 0);

  if (isPending) return <><TopBar /><PageLoader /></>;
  if (error || !b) {
    const missing = error instanceof ApiFail && (error.status === 404 || error.status === 400);
    return <><TopBar /><ErrorState title={missing ? t('biz.notFound') : undefined} onRetry={missing ? undefined : () => refetch()} /></>;
  }
  const s = bizState(b);
  const photos = b.photos.map((p) => api.fileUrl(p)!).filter(Boolean);

  return (
    <div className="pb-8">
      <TopBar title={b.name} />
      <Cover name={b.name} src={api.fileUrl(b.coverUrl) ?? photos[0]} className="mx-4 h-44 rounded-card">
        <div className="absolute left-3 top-3"><Badge tone={s.tone} dot className="shadow-card">{s.label}</Badge></div>
      </Cover>

      <div className="space-y-6 px-4 pt-4">
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-2xl font-extrabold leading-tight tracking-tight">{b.name}</h2>
            <Stars value={b.ratingAvg} count={b.ratingCount} size={16} />
          </div>
          <p className="flex items-start gap-1.5 text-sm text-muted">
            <MapPin className="mt-0.5 size-4 shrink-0" />
            <span>{b.address}{b.distanceKm !== null && <span className="text-faint"> · {fmtDistance(b.distanceKm)}</span>}
              {b.landmark && <span className="block text-faint">{t('biz.landmark', { text: b.landmark })}</span>}
            </span>
          </p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
            <span className="inline-flex items-center gap-1 text-muted"><Users className="size-3.5" />{t('biz.staffCount', { n: b.staffCount })}</span>
            {s.hint && <span className={s.tone === 'ok' ? 'text-ok' : 'text-warn'}>{s.hint}</span>}
          </div>
        </div>

        <div className="flex gap-3">
          {b.phone && <a href={`tel:${b.phone}`} title={fmtPhone(b.phone)} className={`${LINK_BTN} border border-line bg-surface text-ink`}><Phone className="size-[18px]" />{t('common.call')}</a>}
          <a href={routeUrl(b.lat, b.lng)} target="_blank" rel="noreferrer" className={`${LINK_BTN} bg-brand-soft text-brand`}><Navigation className="size-[18px]" />{t('common.route')}</a>
        </div>

        {b.description && (
          <Section title={t('biz.about')}>
            <p className="whitespace-pre-line rounded-card bg-surface p-4 text-[15px] leading-relaxed shadow-card">{b.description}</p>
          </Section>
        )}

        {photos.length > 1 && (
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4">
            {photos.map((p) => <img key={p} src={p} alt="" loading="lazy" className="h-28 w-40 shrink-0 rounded-2xl object-cover" />)}
          </div>
        )}

        <Section title={t('biz.masters')}>
          {b.staff.length ? <div className="space-y-3">{b.staff.map((m) => <StaffCardView key={m.id} s={m} showBusiness={false} />)}</div>
            : <Empty icon={<Users />} title={t('biz.noMasters')} />}
        </Section>
      </div>
    </div>
  );
}
