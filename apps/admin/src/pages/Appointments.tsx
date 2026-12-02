import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Appointment, AppointmentStatus } from '@as/shared';
import { Chip, fmtDateTime, fmtMoney, fmtPhone, fmtRelative, StatusBadge, statusLabel } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';
import { PageHeader, QueryError, Table, Td, Tr, Two } from '../ui.tsx';

const STATUSES: AppointmentStatus[] = ['pending', 'confirmed', 'in_progress', 'completed', 'no_show', 'cancelled_by_client', 'cancelled_by_staff', 'rejected', 'expired'];

export function Appointments() {
  const t = useT();
  const [status, setStatus] = useState<AppointmentStatus | ''>('');
  const list = useQuery({ queryKey: ['appointments', status], queryFn: () => api.get<Appointment[]>(`/admin/appointments?status=${status}`) });
  const rows = list.data ?? [];

  return (
    <>
      <PageHeader title={t('nav.appointments')} onRefresh={() => list.refetch()} refreshing={list.isFetching}>
        <span className="text-xs text-faint tnum">{t('shown', { n: rows.length })}</span>
      </PageHeader>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        <Chip active={!status} onClick={() => setStatus('')}>{t('all')}</Chip>
        {STATUSES.map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(s)}>{statusLabel(s)}</Chip>)}
      </div>
      {list.isError && <QueryError error={list.error} />}
      <Table loading={list.isLoading} empty={!list.isLoading && !rows.length} minWidth={1120}
        head={[t('a.created'), t('a.business'), t('a.client'), t('a.services'), t('a.scheduled'), t('a.amount'), t('a.source'), t('a.status')]}>
        {rows.map((a) => (
          <Tr key={a.id}>
            <Td className="whitespace-nowrap text-muted">{fmtRelative(a.createdAt)}</Td>
            <Td><Two top={a.businessName} bottom={a.staffName} /></Td>
            <Td><Two top={a.clientName} bottom={fmtPhone(a.clientPhone)} /></Td>
            <Td className="max-w-56 text-muted">{a.services.map((s) => s.name).join(', ')}</Td>
            <Td className="whitespace-nowrap tnum">{fmtDateTime(a.scheduledStart)}</Td>
            <Td className="whitespace-nowrap font-semibold tnum">{fmtMoney(a.finalAmount ?? a.totalPrice)}</Td>
            <Td className="whitespace-nowrap">{t(`src.${a.source}`)}</Td>
            <Td><StatusBadge status={a.status} /></Td>
          </Tr>
        ))}
      </Table>
    </>
  );
}
