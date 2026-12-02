import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminUser } from '@as/shared';
import { Badge, Button, fmtDate, fmtPhone, toast, toastError } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';
import { ConfirmSheet, PageHeader, QueryError, SearchBox, Table, Td, Tr, useDebounced } from '../ui.tsx';

export function Users() {
  const t = useT();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [target, setTarget] = useState<AdminUser | null>(null);

  const list = useQuery({ queryKey: ['users', q], queryFn: () => api.get<AdminUser[]>(`/admin/users?q=${encodeURIComponent(q)}`) });
  const change = useMutation({
    mutationFn: (u: AdminUser) => api.post(`/admin/users/${u.id}/status`, { status: u.status === 'blocked' ? 'active' : 'blocked' }),
    onSuccess: () => { toast(t('u.done'), 'ok'); setTarget(null); qc.invalidateQueries({ queryKey: ['users'] }); qc.invalidateQueries({ queryKey: ['audit'] }); },
    onError: toastError,
  });
  const rows = list.data ?? [];
  const blocking = target?.status !== 'blocked';
  const targetName = target ? target.name || fmtPhone(target.phone) : '';

  return (
    <>
      <PageHeader title={t('nav.users')} onRefresh={() => list.refetch()} refreshing={list.isFetching}>
        <SearchBox value={search} onChange={setSearch} className="w-56" />
      </PageHeader>
      {list.isError && <QueryError error={list.error} />}
      <Table loading={list.isLoading} empty={!list.isLoading && !rows.length} minWidth={880}
        head={[t('u.name'), t('u.phone'), t('u.role'), t('u.appts'), t('u.noShows'), t('u.status'), t('u.created'), '']}>
        {rows.map((u) => (
          <Tr key={u.id}>
            <Td className="font-semibold">{u.name || <span className="font-normal text-faint">{t('u.noName')}</span>}</Td>
            <Td className="whitespace-nowrap tnum">{fmtPhone(u.phone)}</Td>
            <Td><Badge tone={u.isStaff ? 'brand' : 'neutral'}>{t(u.isStaff ? 'u.staff' : 'u.client')}</Badge></Td>
            <Td className="tnum">{u.appointments}</Td>
            <Td className="tnum">{u.noShows >= 3 ? <Badge tone="danger">{u.noShows}</Badge> : u.noShows}</Td>
            <Td><Badge tone={u.status === 'blocked' ? 'danger' : 'ok'}>{t(u.status === 'blocked' ? 'u.blocked' : 'u.active')}</Badge></Td>
            <Td className="whitespace-nowrap text-muted">{fmtDate(u.createdAt, { relative: true, weekday: false })}</Td>
            <Td className="text-right">
              <Button size="sm" variant={u.status === 'blocked' ? 'secondary' : 'danger'} onClick={() => setTarget(u)}>
                {t(u.status === 'blocked' ? 'u.unblock' : 'u.block')}
              </Button>
            </Td>
          </Tr>
        ))}
      </Table>
      <ConfirmSheet open={!!target} onClose={() => setTarget(null)} danger={blocking} loading={change.isPending}
        title={t(blocking ? 'u.blockQ' : 'u.unblockQ', { name: targetName })} text={blocking ? t('u.blockHint') : undefined}
        confirmLabel={t(blocking ? 'u.block' : 'u.unblock')} onConfirm={() => target && change.mutate(target)} />
    </>
  );
}
