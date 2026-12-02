import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Heart } from 'lucide-react';
import type { StaffCard } from '@as/shared';
import { Empty, PageLoader, useEvents } from '@as/ui';
import { api, qs, queryClient } from '../api.ts';
import { useAuth, useGeoParams } from '../auth.tsx';
import { CardSkeletons, StaffCardView } from '../components/cards.tsx';
import { ErrorState, PageTitle } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';
import { GuestGate } from './Appointments.tsx';

export function FavoritesPage() {
  const t = useT();
  const { user, ready } = useAuth();
  const geoParams = useGeoParams();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['favorites', geoParams],
    queryFn: () => api.get<StaffCard[]>(`/staff${qs({ ...geoParams, favorites: true, sort: 'wait' })}`), enabled: !!user, refetchInterval: 60_000,
  });
  const ids = useMemo(() => (data ?? []).map((s) => s.id), [data]);
  useEvents(api, ids, () => queryClient.invalidateQueries({ queryKey: ['favorites'] }), ids.length > 0);

  return (
    <div>
      <PageTitle title={t('fav.title')} />
      <div className="px-4 pt-2">
        {!ready ? <PageLoader />
          : !user ? <GuestGate text={t('fav.guest')} />
            : isPending ? <CardSkeletons kind="staff" n={3} />
              : isError ? <ErrorState onRetry={() => refetch()} />
                : !data.length ? <Empty icon={<Heart />} title={t('fav.empty')} text={t('fav.emptyText')} />
                  : <div className="space-y-3">{data.map((s) => <StaffCardView key={s.id} s={s} />)}</div>}
      </div>
    </div>
  );
}
