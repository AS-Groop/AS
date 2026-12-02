import { useQuery } from '@tanstack/react-query';
import type { AuditEntry } from '@as/shared';
import { Badge, fmtDateTime } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';
import { PageHeader, QueryError, Table, Td, Tr, Two } from '../ui.tsx';

/** Bo'sh bo'lmagan payload ni qisqa JSON ko'rinishida */
function payloadText(p: unknown): string {
  if (!p || typeof p !== 'object') return '';
  const entries = Object.entries(p as Record<string, unknown>).filter(([, v]) => v !== '' && v !== null && v !== undefined);
  if (!entries.length) return '';
  const s = JSON.stringify(Object.fromEntries(entries));
  return s.length > 160 ? `${s.slice(0, 160)}…` : s;
}

export function Audit() {
  const t = useT();
  const list = useQuery({ queryKey: ['audit'], queryFn: () => api.get<AuditEntry[]>('/admin/audit') });
  const rows = list.data ?? [];
  return (
    <>
      <PageHeader title={t('nav.audit')} onRefresh={() => list.refetch()} refreshing={list.isFetching} />
      {list.isError && <QueryError error={list.error} />}
      <Table loading={list.isLoading} empty={!list.isLoading && !rows.length} minWidth={860}
        head={[t('l.time'), t('l.admin'), t('l.action'), t('l.target'), t('l.details')]}>
        {rows.map((l) => (
          <Tr key={l.id}>
            <Td className="whitespace-nowrap text-muted tnum">{fmtDateTime(l.createdAt)}</Td>
            <Td className="font-semibold">{l.adminName}</Td>
            <Td><Badge tone={/reject|suspend|block|hidden/.test(l.action) && !/unblock/.test(l.action) ? 'danger' : 'brand'}>{l.action}</Badge></Td>
            <Td><Two top={l.targetType} bottom={<span className="font-mono">{l.targetId.slice(0, 8)}</span>} /></Td>
            <Td className="max-w-md break-all font-mono text-xs text-muted">{payloadText(l.payload)}</Td>
          </Tr>
        ))}
      </Table>
    </>
  );
}
