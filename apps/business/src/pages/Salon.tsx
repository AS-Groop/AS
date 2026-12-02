import { useState } from 'react';
import { Navigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Camera, Copy, EyeOff, Eye, LocateFixed, UserMinus, UserPlus } from 'lucide-react';
import type { FinanceMode, Membership, TeamMember } from '@as/shared';
import { Avatar, Badge, Button, Card, Cover, Field, fmtMoney, fmtPhone, ImagePicker, Input, MapPicker, NumberInput, PageLoader, Section, Sheet, Stars, TextArea, toast, toastError } from '@as/ui';
import { api, qc, setMembership, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { FinanceCards, Page, useConfirm } from '../components/common.tsx';

export function Salon() {
  const t = useT();
  const { business: b, staff } = useMember();
  const [f, setF] = useState({ name: b.name, description: b.description, phone: b.phone.replace(/^\+998/, ''), address: b.address, landmark: b.landmark });
  const [pos, setPos] = useState<[number, number]>([b.lat, b.lng]);
  const [mapKey, setMapKey] = useState(0);
  const [mode, setMode] = useState<FinanceMode>(b.financeMode);
  const [busy, setBusy] = useState(false);
  if (staff.role !== 'owner') return <Navigate to="/more" replace />;

  async function patch(body: Record<string, unknown>, quiet = false) {
    setBusy(true);
    try {
      const r = await api.patch<{ membership: Membership }>('/biz/business', body);
      setMembership(r.membership);
      if (!quiet) toast(t('saved'), 'ok');
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  const ok = f.name.trim().length >= 2 && f.address.trim().length >= 3;
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => { setPos([p.coords.latitude, p.coords.longitude]); setMapKey((k) => k + 1); },
    () => toast(t('ob.geo.denied'), 'danger'), { timeout: 8000 });
  const input = (k: keyof typeof f, max: number) => ({ value: f[k], maxLength: max, onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });

  return (
    <Page title={t('more.salon')}>
      <Cover name={b.name} src={api.fileUrl(b.coverUrl)} className="h-40 rounded-card">
        <ImagePicker api={api} label={t('salon.cover')} onUploaded={(url) => patch({ coverUrl: url }, true)}
          className="absolute bottom-3 right-3 inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-bold text-ink shadow-pop">
          <Camera className="size-4" />{t('salon.cover')}
        </ImagePicker>
      </Cover>
      <Field label={t('salon.name')}><Input {...input('name', 80)} /></Field>
      <Field label={t('salon.desc')}><TextArea rows={3} {...input('description', 1000)} /></Field>
      <Field label={t('salon.phone')}>
        <Input type="tel" inputMode="numeric" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9) })} />
      </Field>
      <Field label={t('salon.address')}><Input {...input('address', 200)} /></Field>
      <Field label={t('salon.landmark')} hint={t('salon.landmark.hint')}><Input {...input('landmark', 200)} /></Field>
      <Field label={t('salon.map')} hint={t('salon.map.ok')}>
        <div className="relative overflow-hidden rounded-2xl border border-line">
          <MapPicker key={mapKey} value={pos} onChange={setPos} className="h-64 w-full" />
          <button type="button" onClick={locate} className="absolute left-3 top-3 z-[500] inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-bold shadow-pop">
            <LocateFixed className="size-4 text-brand" />{t('salon.locate')}
          </button>
        </div>
      </Field>
      <Section title={t('ob.s3.title')}><FinanceCards value={mode} onChange={setMode} /></Section>
      <Button size="lg" block disabled={!ok} loading={busy}
        onClick={() => patch({ name: f.name.trim(), description: f.description.trim(), phone: f.phone.length === 9 ? `+998${f.phone}` : b.phone, address: f.address.trim(), landmark: f.landmark.trim(), lat: pos[0], lng: pos[1], financeMode: mode })}>
        {t('save')}
      </Button>
    </Page>
  );
}

export function Team() {
  const t = useT();
  const { staff, business } = useMember();
  const owner = staff.role === 'owner';
  const q = useQuery({ queryKey: ['team'], queryFn: () => api.get<TeamMember[]>('/biz/team') });
  const [code, setCode] = useState<string | null>(null);
  const [rentFor, setRentFor] = useState<TeamMember | null>(null);
  const [rent, setRent] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [ask, confirmEl] = useConfirm();
  const reload = () => qc.invalidateQueries({ queryKey: ['team'] });

  async function invite() {
    setBusy(true);
    try { setCode((await api.post<{ code: string }>('/biz/invites')).code); } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  async function patch(id: string, body: Record<string, unknown>) {
    try { await api.patch(`/biz/team/${id}`, body); toast(t('saved'), 'ok'); } catch (e) { toastError(e); }
    reload();
  }
  const copy = async () => { try { await navigator.clipboard.writeText(code!); toast(t('team.copied'), 'ok'); } catch { /* clipboard yo'q */ } };

  return (
    <Page title={t('more.team')}>
      {owner && <Button size="lg" block loading={busy} onClick={invite}><UserPlus className="size-5" />{t('team.invite')}</Button>}
      {q.isLoading ? <PageLoader /> : q.data?.map((m) => (
        <Card key={m.id} className="space-y-3 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={m.displayName} src={api.fileUrl(m.avatarUrl)} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold">{m.displayName}{m.id === staff.id && <span className="font-medium text-faint"> · {t('team.you')}</span>}</p>
              <p className="truncate text-sm text-muted">{t(`role.${m.role}`)}{m.phone ? ` · ${fmtPhone(m.phone)}` : ''}</p>
            </div>
            <div className="shrink-0 text-right"><Stars value={m.ratingAvg} count={m.ratingCount} />{m.status === 'hidden' && <Badge className="mt-1">{t('team.hidden')}</Badge>}</div>
          </div>
          {owner && m.role !== 'owner' && (
            <>
              {business.financeMode === 'rent' && (
                <button type="button" onClick={() => { setRentFor(m); setRent(m.rentAmount); }} className="flex w-full items-center justify-between rounded-xl bg-surface-2 px-3 py-2.5 text-sm">
                  <span className="text-muted">{t('rent.amount')}</span><span className="font-bold tnum">{m.rentAmount === null ? t('team.rent.set') : fmtMoney(m.rentAmount)}</span>
                </button>
              )}
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" className="flex-1" onClick={() => patch(m.id, { status: m.status === 'hidden' ? 'active' : 'hidden' })}>
                  {m.status === 'hidden' ? <><Eye className="size-4" />{t('team.show')}</> : <><EyeOff className="size-4" />{t('team.hide')}</>}
                </Button>
                <Button variant="danger" size="sm" className="flex-1"
                  onClick={() => ask({ title: t('team.remove.q', { name: m.displayName }), text: t('team.remove.text'), yes: t('team.remove'), danger: true, onYes: () => patch(m.id, { status: 'removed' }) })}>
                  <UserMinus className="size-4" />{t('team.remove')}
                </Button>
              </div>
            </>
          )}
        </Card>
      ))}

      <Sheet open={!!code} onClose={() => setCode(null)} title={t('team.code.title')}>
        <div className="space-y-4 text-center">
          <button type="button" onClick={copy} className="w-full rounded-3xl bg-brand-soft py-7 text-5xl font-black tracking-[0.25em] text-brand tnum">{code}</button>
          <Button variant="secondary" block onClick={copy}><Copy className="size-4" />{t('team.copy')}</Button>
          <p className="text-sm leading-relaxed text-muted">{t('team.code.hint')}</p>
        </div>
      </Sheet>
      <Sheet open={!!rentFor} onClose={() => setRentFor(null)} title={`${t('rent.amount')} · ${rentFor?.displayName ?? ''}`}
        footer={<Button size="lg" block onClick={async () => { await patch(rentFor!.id, { rentAmount: rent }); setRentFor(null); }}>{t('save')}</Button>}>
        <Field label={t('team.rent.label')} hint={t('team.rent.hint')}><NumberInput autoFocus value={rent} onChange={setRent} suffix={t('sum')} className="h-14 text-xl font-extrabold" /></Field>
      </Sheet>
      {confirmEl}
    </Page>
  );
}
