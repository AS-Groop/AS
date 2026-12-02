import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import type { Review } from '@as/shared';
import { Badge, Button, cx, fmtDateTime, toast, toastError } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';
import { PageHeader, QueryError, Table, Td, Tr } from '../ui.tsx';

export function Reviews() {
  const t = useT();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ['reviews'], queryFn: () => api.get<Review[]>('/admin/reviews') });
  const change = useMutation({
    mutationFn: (r: Review) => api.post(`/admin/reviews/${r.id}/status`, { status: r.status === 'hidden' ? 'published' : 'hidden' }),
    onSuccess: () => { toast(t('r.done'), 'ok'); qc.invalidateQueries({ queryKey: ['reviews'] }); qc.invalidateQueries({ queryKey: ['audit'] }); },
    onError: toastError,
  });
  const rows = list.data ?? [];

  return (
    <>
      <PageHeader title={t('nav.reviews')} onRefresh={() => list.refetch()} refreshing={list.isFetching} />
      {list.isError && <QueryError error={list.error} />}
      <Table loading={list.isLoading} empty={!list.isLoading && !rows.length} minWidth={1040}
        head={[t('r.rating'), t('r.text'), t('r.client'), t('r.staff'), t('r.date'), t('r.status'), '']}>
        {rows.map((r) => (
          <Tr key={r.id}>
            <Td>
              <span className="inline-flex items-center gap-1 font-bold tnum">
                <Star className={cx('size-4', r.rating <= 2 ? 'fill-danger text-danger' : 'fill-star text-star')} />{r.rating}
              </span>
            </Td>
            <Td className="max-w-md">
              <p className={cx('leading-snug', !r.text && 'text-faint', r.status === 'hidden' && 'line-through opacity-60')}>{r.text || t('r.noText')}</p>
              {r.replyText && <p className="mt-1.5 border-l-2 border-line pl-2 text-xs text-muted"><b>{t('r.reply')}:</b> {r.replyText}</p>}
            </Td>
            <Td className="font-semibold">{r.clientName}</Td>
            <Td>{r.staffName}</Td>
            <Td className="whitespace-nowrap text-muted">{fmtDateTime(r.createdAt)}</Td>
            <Td><Badge tone={r.status === 'hidden' ? 'neutral' : 'ok'}>{t(r.status === 'hidden' ? 'r.hidden' : 'r.published')}</Badge></Td>
            <Td className="text-right">
              <Button size="sm" variant={r.status === 'hidden' ? 'secondary' : 'danger'}
                loading={change.isPending && change.variables?.id === r.id} onClick={() => change.mutate(r)}>
                {t(r.status === 'hidden' ? 'r.publish' : 'r.hide')}
              </Button>
            </Td>
          </Tr>
        ))}
      </Table>
    </>
  );
}
