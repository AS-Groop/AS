import { useState } from 'react';
import { ArrowLeft, KeyRound, LocateFixed, Store } from 'lucide-react';
import type { FinanceMode, Membership } from '@as/shared';
import { Button, Card, cx, Field, Input, LocaleSwitch, MapPicker, toast, toastError, Toggle } from '@as/ui';
import { api, setMembership, useTemplates } from '../api.ts';
import { useT } from '../i18n.ts';
import { FinanceCards, TemplatePick } from '../components/common.tsx';

type Path = 'choose' | 'create' | 'join';

export function Onboarding({ onLogout }: { onLogout: () => void }) {
  const t = useT();
  const [path, setPath] = useState<Path>('choose');
  return (
    <div className="mx-auto min-h-dvh max-w-md px-5 py-6">
      {path === 'choose' && (
        <div className="space-y-6 pt-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-extrabold leading-tight">{t('ob.welcome')}</h1>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{t('ob.welcome.sub')}</p>
            </div>
            <LocaleSwitch />
          </div>
          <div className="space-y-3">
            <Card onClick={() => setPath('create')} className="flex items-center gap-4 p-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand text-on-brand"><Store className="size-7" /></span>
              <span><span className="block text-lg font-bold">{t('ob.create')}</span><span className="block text-sm text-muted">{t('ob.create.hint')}</span></span>
            </Card>
            <Card onClick={() => setPath('join')} className="flex items-center gap-4 p-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-surface-2 text-ink"><KeyRound className="size-7" /></span>
              <span><span className="block text-lg font-bold">{t('ob.join')}</span><span className="block text-sm text-muted">{t('ob.join.hint')}</span></span>
            </Card>
          </div>
          <button type="button" onClick={onLogout} className="w-full py-2 text-center text-sm font-semibold text-muted">{t('logout')}</button>
        </div>
      )}
      {path === 'create' && <Create onBack={() => setPath('choose')} />}
      {path === 'join' && <Join onBack={() => setPath('choose')} />}
    </div>
  );
}

function StepHead({ step, total, title, sub, onBack }: { step: number; total: number; title: string; sub?: string; onBack: () => void }) {
  const t = useT();
  return (
    <div className="mb-6 space-y-4">
      <div className="flex items-center gap-3">
        <button type="button" aria-label={t('back')} onClick={onBack} className="-ml-2 grid size-10 place-items-center rounded-full hover:bg-surface-2"><ArrowLeft className="size-5" /></button>
        <div className="flex flex-1 gap-1.5" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={total}>
          {Array.from({ length: total }, (_, i) => <span key={i} className={cx('h-1.5 flex-1 rounded-full', i < step ? 'bg-brand' : 'bg-line')} />)}
        </div>
        <span className="text-xs font-bold text-faint tnum">{step}/{total}</span>
      </div>
      <div>
        <h1 className="text-2xl font-extrabold leading-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm leading-relaxed text-muted">{sub}</p>}
      </div>
    </div>
  );
}

function Create({ onBack }: { onBack: () => void }) {
  const t = useT();
  const templates = useTemplates();
  const [step, setStep] = useState(1);
  const [displayName, setDisplayName] = useState('');
  const [provides, setProvides] = useState(true);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [landmark, setLandmark] = useState('');
  const [phone, setPhone] = useState('');
  const [pos, setPos] = useState<[number, number] | null>(null);
  const [mapKey, setMapKey] = useState(0);
  const [mode, setMode] = useState<FinanceMode>('private');
  const [tpl, setTpl] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const picked = tpl ?? (templates.data ?? []).slice(0, 3).map((x) => x.id);

  const ok = [displayName.trim().length >= 2, name.trim().length >= 2 && address.trim().length >= 3 && !!pos, true, true][step - 1];
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => { setPos([p.coords.latitude, p.coords.longitude]); setMapKey((k) => k + 1); },
    () => toast(t('ob.geo.denied'), 'danger'), { timeout: 8000 });

  async function submit() {
    setBusy(true);
    try {
      const r = await api.post<{ membership: Membership }>('/biz/businesses', {
        name: name.trim(), address: address.trim(), landmark: landmark.trim(), phone: phone ? `+998${phone}` : '',
        lat: pos![0], lng: pos![1], financeMode: mode, displayName: displayName.trim(), providesServices: provides,
        templateIds: provides ? picked : [],
      });
      setMembership(r.membership);
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  const total = provides ? 4 : 3;
  const next = () => (step < total ? setStep(step + 1) : submit());

  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) next(); }}>
      <StepHead step={step} total={total} onBack={() => (step === 1 ? onBack() : setStep(step - 1))}
        title={t(`ob.s${step}.title` as 'ob.s1.title')} sub={t(`ob.s${step}.sub` as 'ob.s1.sub')} />
      <div className="space-y-4">
        {step === 1 && (
          <>
            <Field label={t('ob.displayName')} hint={t('ob.displayName.hint')}>
              <Input autoFocus value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} className="h-14 text-[17px]" />
            </Field>
            <Card className="px-4 py-2"><Toggle checked={provides} onChange={setProvides} label={t('ob.provides')} hint={t('ob.provides.hint')} /></Card>
          </>
        )}
        {step === 2 && (
          <>
            <Field label={t('salon.name')}><Input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label={t('salon.address')}><Input value={address} maxLength={200} onChange={(e) => setAddress(e.target.value)} /></Field>
            <Field label={t('salon.landmark')} hint={t('salon.landmark.hint')}><Input value={landmark} maxLength={200} onChange={(e) => setLandmark(e.target.value)} /></Field>
            <Field label={t('salon.phone')} hint={t('salon.phone.hint')}>
              <Input type="tel" inputMode="numeric" placeholder="90 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9))} />
            </Field>
            <Field label={t('salon.map')} hint={pos ? t('salon.map.ok') : t('salon.map.hint')}>
              <div className="relative overflow-hidden rounded-2xl border border-line">
                <MapPicker key={mapKey} value={pos} onChange={setPos} className="h-64 w-full" />
                <button type="button" onClick={locate} className="absolute left-3 top-3 z-[500] inline-flex h-10 items-center gap-1.5 rounded-full bg-surface px-3 text-sm font-bold shadow-pop">
                  <LocateFixed className="size-4 text-brand" />{t('salon.locate')}
                </button>
              </div>
            </Field>
          </>
        )}
        {step === 3 && <FinanceCards value={mode} onChange={setMode} />}
        {step === 4 && <TemplatePick templates={templates.data ?? []} value={picked} onChange={setTpl} />}
      </div>
      <div className="sticky bottom-0 -mx-5 mt-6 bg-gradient-to-t from-bg via-bg to-transparent px-5 pb-5 pt-6">
        <Button type="submit" size="lg" block disabled={!ok} loading={busy}>{step < total ? t('next') : t('ob.finish')}</Button>
      </div>
    </form>
  );
}

function Join({ onBack }: { onBack: () => void }) {
  const t = useT();
  const templates = useTemplates();
  const [code, setCode] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [tpl, setTpl] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const picked = tpl ?? (templates.data ?? []).slice(0, 3).map((x) => x.id);
  const ok = code.length >= 4 && displayName.trim().length >= 2;
  async function submit() {
    setBusy(true);
    try {
      const r = await api.post<{ membership: Membership }>('/biz/join', { code, displayName: displayName.trim(), templateIds: picked });
      setMembership(r.membership);
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok) submit(); }}>
      <StepHead step={1} total={1} onBack={onBack} title={t('ob.join')} sub={t('ob.join.sub')} />
      <div className="space-y-4">
        <Field label={t('ob.code')}>
          <Input autoFocus value={code} maxLength={8} autoCapitalize="characters" autoComplete="off" placeholder="A1B2C3"
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} className="h-16 text-center text-2xl font-extrabold tracking-[0.4em]" />
        </Field>
        <Field label={t('ob.displayName')} hint={t('ob.displayName.hint')}>
          <Input value={displayName} maxLength={60} onChange={(e) => setDisplayName(e.target.value)} />
        </Field>
        <div className="space-y-2">
          <span className="block px-1 text-[13px] font-semibold text-muted">{t('ob.s4.title')}</span>
          <p className="px-1 text-xs text-faint">{t('ob.s4.sub')}</p>
          <TemplatePick templates={templates.data ?? []} value={picked} onChange={setTpl} />
        </div>
      </div>
      <div className="sticky bottom-0 -mx-5 mt-6 bg-gradient-to-t from-bg via-bg to-transparent px-5 pb-5 pt-6">
        <Button type="submit" size="lg" block disabled={!ok} loading={busy}>{t('ob.join.submit')}</Button>
      </div>
    </form>
  );
}
