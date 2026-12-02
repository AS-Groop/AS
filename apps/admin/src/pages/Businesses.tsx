import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { ExternalLink } from 'lucide-react';
import type { AdminBusiness, Appointment, BusinessStatus } from '@as/shared';
import { Badge, Button, Chip, Cover, cx, fmtDate, fmtDateTime, fmtMoney, fmtPhone, Row, Sheet, Spinner, StatusBadge, TextArea, toast, toastError, type Tone } from '@as/ui';
import { api } from '../api.ts';
import { t, useT } from '../i18n.ts';
import { PageHeader, QueryError, SearchBox, Table, Td, Tr, Two, useDebounced } from '../ui.tsx';

const STATUSES: BusinessStatus[] = ['pending_review', 'active', 'rejected', 'suspended'];
const TONE: Record<BusinessStatus, Tone> = { pending_review: 'warn', active: 'ok', rejected: 'danger', suspended: 'neutral' };
export const BizStatusBadge = ({ status }: { status: BusinessStatus }) => <Badge tone={TONE[status]}>{t(`bs.${status}`)}</Badge>;

export function Businesses() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const tab = (STATUSES as string[]).includes(params.get('status') ?? '') ? (params.get('status') as BusinessStatus) : null;
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [openId, setOpenId] = useState<string | null>(null);

  // Tablardagi sonlar uchun hammasi olinadi, holat bo'yicha saralash — brauzerda
  const list = useQuery({ queryKey: ['businesses', q], queryFn: () => api.get<AdminBusiness[]>(`/admin/businesses?q=${encodeURIComponent(q)}`) });
  const all = list.data ?? [];
  const counts = useMemo(() => Object.fromEntries(STATUSES.map((s) => [s, all.filter((b) => b.status === s).length])), [all]);
  const rows = tab ? all.filter((b) => b.status === tab) : all;
  const selected = all.find((b) => b.id === openId) ?? null;

  return (
    <>
      <PageHeader title={t('nav.businesses')} onRefresh={() => list.refetch()} refreshing={list.isFetching}>
        <SearchBox value={search} onChange={setSearch} className="w-56" />
      </PageHeader>
      <div className="no-scrollbar mb-4 flex gap-2 overflow-x-auto">
        <Chip active={!tab} onClick={() => setParams({})}>{t('all')} <span className="opacity-70 tnum">{all.length}</span></Chip>
        {STATUSES.map((s) => (
          <Chip key={s} active={tab === s} onClick={() => setParams({ status: s })}>
            {t(`bs.${s}`)} <span className="opacity-70 tnum">{counts[s]}</span>
          </Chip>
        ))}
      </div>
      {list.isError && <QueryError error={list.error} />}
      <Table loading={list.isLoading} empty={!list.isLoading && !rows.length} minWidth={980}
        head={[t('b.name'), t('b.owner'), t('b.staff'), t('b.appts'), t('b.finance'), t('b.status'), t('b.created')]}>
        {rows.map((b) => (
          <Tr key={b.id} onClick={() => setOpenId(b.id)}>
            <Td className="max-w-72"><Two top={b.name} bottom={b.address} /></Td>
            <Td><Two top={b.ownerName || '—'} bottom={fmtPhone(b.ownerPhone)} /></Td>
            <Td className="tnum">{b.staffCount}</Td>
            <Td className="tnum">{b.appointmentsTotal}</Td>
            <Td>{t(`fm.${b.financeMode}`)}</Td>
            <Td><BizStatusBadge status={b.status} /></Td>
            <Td className="whitespace-nowrap text-muted">{fmtDate(b.createdAt, { relative: true, weekday: false })}</Td>
          </Tr>
        ))}
      </Table>
      <Detail biz={selected} onClose={() => setOpenId(null)} />
    </>
  );
}

function Detail({ biz, onClose }: { biz: AdminBusiness | null; onClose: () => void }) {
  const t = useT();
  const qc = useQueryClient();
  const [ask, setAsk] = useState<'rejected' | 'suspended' | null>(null);
  const [reason, setReason] = useState('');
  const close = () => { setAsk(null); setReason(''); onClose(); };

  const appts = useQuery({
    queryKey: ['appointments', 'biz', biz?.id], enabled: !!biz,
    queryFn: () => api.get<Appointment[]>(`/admin/appointments?businessId=${biz!.id}`),
  });
  const change = useMutation({
    mutationFn: (v: { status: BusinessStatus; reason?: string }) => api.post(`/admin/businesses/${biz!.id}/status`, v),
    onSuccess: () => {
      toast(t('b.done'), 'ok'); setAsk(null); setReason('');
      qc.invalidateQueries({ queryKey: ['businesses'] }); qc.invalidateQueries({ queryKey: ['stats'] }); qc.invalidateQueries({ queryKey: ['audit'] });
    },
    onError: toastError,
  });

  if (!biz) return null;
  const s = biz.status;
  return (
    <Sheet open onClose={close} wide title={biz.name}>
      <div className="space-y-5">
        <Cover name={biz.name} src={api.fileUrl(biz.coverUrl)} className="h-40 rounded-2xl">
          <span className="absolute left-3 top-3"><BizStatusBadge status={s} /></span>
        </Cover>
        {s !== 'active' && s !== 'pending_review' && biz.rejectionReason && (
          <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger"><b>{t('b.reason')}:</b> {biz.rejectionReason}</p>
        )}
        <p className={cx('text-sm leading-relaxed', biz.description ? 'text-ink' : 'text-faint')}>{biz.description || t('b.noDesc')}</p>

        <div className="divide-y divide-line rounded-2xl border border-line px-4 py-1">
          <Row label={t('b.address')} value={biz.address} />
          {biz.landmark && <Row label={t('b.landmark')} value={biz.landmark} />}
          <Row label={t('b.phone')} value={<a className="text-brand" href={`tel:${biz.phone}`}>{fmtPhone(biz.phone)}</a>} />
          <Row label={t('b.owner')} value={<>{biz.ownerName || '—'} · <a className="text-brand" href={`tel:${biz.ownerPhone}`}>{fmtPhone(biz.ownerPhone)}</a></>} />
          <Row label={t('b.finance')} value={t(`fm.${biz.financeMode}`)} />
          <Row label={t('b.staff')} value={biz.staffCount} />
          <Row label={t('b.appts')} value={biz.appointmentsTotal} />
          <Row label={t('b.created')} value={fmtDateTime(biz.createdAt)} />
          <Row label={t('b.coords')} value={(
            <a className="inline-flex items-center gap-1 text-brand" target="_blank" rel="noreferrer"
              href={`https://yandex.uz/maps/?pt=${biz.lng},${biz.lat}&z=17&l=map`}>
              {biz.lat.toFixed(5)}, {biz.lng.toFixed(5)} · {t('b.openMap')} <ExternalLink className="size-3.5" />
            </a>
          )} />
        </div>

        <div className="space-y-3">
          <h4 className="text-[13px] font-bold uppercase tracking-wide text-muted">{t('b.actions')}</h4>
          {ask ? (
            <div className="space-y-3 rounded-2xl bg-surface-2 p-4">
              <TextArea autoFocus value={reason} maxLength={300} placeholder={t('b.reasonPh')} onChange={(e) => setReason(e.target.value)} />
              <div className="flex gap-2">
                <Button variant="secondary" block onClick={() => { setAsk(null); setReason(''); }}>{t('cancel')}</Button>
                <Button variant="danger" block loading={change.isPending} disabled={reason.trim().length < 3}
                  onClick={() => change.mutate({ status: ask, reason: reason.trim() })}>
                  {t(ask === 'rejected' ? 'b.reject' : 'b.suspend')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {s === 'pending_review' && <Button loading={change.isPending} onClick={() => change.mutate({ status: 'active' })}>{t('b.approve')}</Button>}
              {(s === 'rejected' || s === 'suspended') && <Button loading={change.isPending} onClick={() => change.mutate({ status: 'active' })}>{t('b.reactivate')}</Button>}
              {s === 'pending_review' && <Button variant="danger" onClick={() => setAsk('rejected')}>{t('b.reject')}</Button>}
              {s === 'active' && <Button variant="danger" onClick={() => setAsk('suspended')}>{t('b.suspend')}</Button>}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-[13px] font-bold uppercase tracking-wide text-muted">{t('b.recent')}</h4>
          {appts.isLoading ? <Spinner /> : !appts.data?.length ? <p className="text-sm text-faint">{t('b.noAppts')}</p> : (
            <ul className="divide-y divide-line rounded-2xl border border-line">
              {appts.data.slice(0, 15).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{a.clientName} → {a.staffName}</p>
                    <p className="truncate text-xs text-muted">{fmtDateTime(a.scheduledStart)} · {a.services.map((x) => x.name).join(', ')}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge status={a.status} />
                    <span className="text-xs font-semibold tnum">{fmtMoney(a.finalAmount ?? a.totalPrice)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Sheet>
  );
}
