import { useState } from 'react';
import { Plus, Scissors, Sparkles } from 'lucide-react';
import type { Service } from '@as/shared';
import { Badge, Button, Card, Empty, Field, fmtDuration, fmtMoney, Input, NumberInput, PageLoader, Sheet, toast, toastError, Toggle } from '@as/ui';
import { api, qc, useServices, useTemplates } from '../api.ts';
import { useT } from '../i18n.ts';
import { Page, useConfirm } from '../components/common.tsx';

type Draft = { id: string | null; name: string; price: number | null; durationMin: number | null; isActive: boolean };

export function Services() {
  const t = useT();
  const list = useServices();
  const templates = useTemplates();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [tplOpen, setTplOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ask, confirmEl] = useConfirm();
  const reload = () => qc.invalidateQueries({ queryKey: ['services'] });
  const edit = (s?: Service) => setDraft(s ? { id: s.id, name: s.name, price: s.price, durationMin: s.durationMin, isActive: s.isActive } : { id: null, name: '', price: null, durationMin: 30, isActive: true });
  const ok = !!draft && draft.name.trim().length >= 1 && draft.price !== null && (draft.durationMin ?? 0) >= 5 && (draft.durationMin ?? 0) <= 600;

  async function save() {
    if (!draft) return;
    setBusy(true);
    const body = { name: draft.name.trim(), price: draft.price, durationMin: draft.durationMin, isActive: draft.isActive };
    try {
      if (draft.id) await api.patch(`/biz/services/${draft.id}`, body); else await api.post('/biz/services', body);
      toast(t('saved'), 'ok'); setDraft(null);
    } catch (e) { toastError(e); } finally { setBusy(false); reload(); }
  }
  async function remove(id: string) {
    try { await api.del(`/biz/services/${id}`); setDraft(null); } catch (e) { toastError(e); }
    reload();
  }

  return (
    <Page title={t('more.services')}>
      <p className="-mt-2 text-sm text-muted">{t('svc.intro')}</p>
      {list.isLoading ? <PageLoader /> : !list.data?.length ? (
        <Card><Empty icon={<Scissors />} title={t('svc.empty')} text={t('svc.empty.text')} /></Card>
      ) : (
        <div className="space-y-2">
          {list.data.map((s) => (
            <Card key={s.id} onClick={() => edit(s)} className="flex items-center gap-3 px-4 py-3.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-bold">{s.name}</span>
                <span className="text-sm text-muted tnum">{fmtDuration(s.durationMin)}</span>
              </span>
              {!s.isActive && <Badge>{t('svc.off')}</Badge>}
              <span className="shrink-0 text-[15px] font-extrabold tnum">{fmtMoney(s.price)}</span>
            </Card>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Button variant="secondary" onClick={() => setTplOpen(true)}><Sparkles className="size-4" />{t('svc.fromTpl')}</Button>
        <Button onClick={() => edit()}><Plus className="size-5" />{t('svc.add')}</Button>
      </div>

      <Sheet open={!!draft} onClose={() => setDraft(null)} title={draft?.id ? t('svc.edit') : t('svc.add')}
        footer={<div className="flex gap-3">
          {draft?.id && <Button variant="danger" onClick={() => ask({ title: t('svc.delete.q'), text: draft.name, yes: t('delete'), danger: true, onYes: () => remove(draft.id!) })}>{t('delete')}</Button>}
          <Button block disabled={!ok} loading={busy} onClick={save}>{t('save')}</Button>
        </div>}>
        {draft && (
          <div className="space-y-4">
            <Field label={t('svc.name')}><Input autoFocus={!draft.id} value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('svc.price')}><NumberInput value={draft.price} onChange={(price) => setDraft({ ...draft, price })} suffix={t('sum')} /></Field>
              <Field label={t('svc.duration')} hint={t('svc.duration.hint')}><NumberInput value={draft.durationMin} onChange={(durationMin) => setDraft({ ...draft, durationMin })} suffix={t('min')} /></Field>
            </div>
            <Toggle checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label={t('svc.active')} hint={t('svc.active.hint')} />
          </div>
        )}
      </Sheet>

      <Sheet open={tplOpen} onClose={() => setTplOpen(false)} title={t('svc.fromTpl')}>
        <div className="space-y-2">
          {(templates.data ?? []).map((x) => (
            <button key={x.id} type="button" onClick={() => { setTplOpen(false); setDraft({ id: null, name: x.name, price: x.price, durationMin: x.durationMin, isActive: true }); }}
              className="flex w-full items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3 text-left transition hover:bg-surface-2 active:scale-[0.99]">
              <span className="min-w-0 truncate text-[15px] font-semibold">{x.name}</span>
              <span className="shrink-0 text-sm text-muted tnum">{fmtMoney(x.price)} · {fmtDuration(x.durationMin)}</span>
            </button>
          ))}
        </div>
      </Sheet>
      {confirmEl}
    </Page>
  );
}
