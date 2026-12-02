import { useState } from 'react';
import { MessageSquare, Trash2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import type { PortfolioItem, Review } from '@as/shared';
import { Button, Card, Chip, Empty, Field, fmtRelative, ImagePicker, PageLoader, Section, Sheet, Stars, TextArea, toast, toastError, Toggle } from '@as/ui';
import { api, qc, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { Page, useConfirm } from '../components/common.tsx';
import { patchProfile } from './Profile.tsx';

export function Settings() {
  const t = useT();
  const { staff } = useMember();
  const save = async (body: Record<string, unknown>) => { if (await patchProfile(body)) toast(t('saved'), 'ok'); };
  const Opts = ({ field, values, unit }: { field: 'slotStepMin' | 'bufferMin' | 'maxAdvanceDays'; values: number[]; unit: string }) => (
    <div className="flex flex-wrap gap-2">
      {values.map((v) => <Chip key={v} active={staff[field] === v} onClick={() => save({ [field]: v })} className="h-11 px-4 tnum">{v} {unit}</Chip>)}
    </div>
  );
  return (
    <Page title={t('more.settings')}>
      <Section title={t('set.time')}>
        <Card className="space-y-4 p-4">
          <Field label={t('set.step')} hint={t('set.step.hint')}><Opts field="slotStepMin" values={[10, 15, 20, 30, 45, 60]} unit={t('min')} /></Field>
          <Field label={t('set.buffer')} hint={t('set.buffer.hint')}><Opts field="bufferMin" values={[0, 5, 10, 15]} unit={t('min')} /></Field>
          <Field label={t('set.advance')} hint={t('set.advance.hint')}><Opts field="maxAdvanceDays" values={[0, 3, 7, 14, 30]} unit={t('days')} /></Field>
        </Card>
      </Section>
      <Section title={t('set.online')}>
        <Card className="divide-y divide-line px-4 py-1">
          <Toggle checked={staff.acceptsOnline} onChange={(v) => save({ acceptsOnline: v })} label={t('set.accepts')} hint={t('set.accepts.hint')} />
          <Toggle checked={staff.autoConfirm} onChange={(v) => save({ autoConfirm: v })} label={t('set.autoConfirm')} hint={t('set.autoConfirm.hint')} />
          <Toggle checked={staff.autoNoShow} onChange={(v) => save({ autoNoShow: v })} label={t('set.autoNoShow')} hint={t('set.autoNoShow.hint')} />
        </Card>
      </Section>
    </Page>
  );
}

export function Portfolio() {
  const t = useT();
  const q = useQuery({ queryKey: ['portfolio'], queryFn: () => api.get<PortfolioItem[]>('/biz/portfolio') });
  const [ask, confirmEl] = useConfirm();
  const reload = () => qc.invalidateQueries({ queryKey: ['portfolio'] });
  const add = async (url: string) => { try { await api.post('/biz/portfolio', { url }); } catch (e) { toastError(e); } reload(); };
  const remove = async (id: string) => { try { await api.del(`/biz/portfolio/${id}`); } catch (e) { toastError(e); } reload(); };
  return (
    <Page title={t('more.portfolio')}>
      <p className="-mt-2 text-sm text-muted">{t('port.intro')}</p>
      {q.isLoading ? <PageLoader /> : (
        <div className="grid grid-cols-3 gap-2">
          <ImagePicker api={api} onUploaded={add} label={t('port.add')}
            className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-line bg-surface text-brand transition hover:bg-surface-2" />
          {q.data?.map((p) => (
            <div key={p.id} className="relative aspect-square overflow-hidden rounded-2xl bg-surface-2">
              <img src={api.fileUrl(p.url)!} alt="" loading="lazy" className="size-full object-cover" />
              <button type="button" aria-label={t('delete')} onClick={() => ask({ title: t('port.delete.q'), yes: t('delete'), danger: true, onYes: () => remove(p.id) })}
                className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-full bg-black/55 text-white"><Trash2 className="size-4" /></button>
            </div>
          ))}
        </div>
      )}
      {confirmEl}
    </Page>
  );
}

export function Reviews() {
  const t = useT();
  const { staff } = useMember();
  const q = useQuery({ queryKey: ['reviews'], queryFn: () => api.get<Review[]>('/biz/reviews') });
  const [target, setTarget] = useState<Review | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  async function reply() {
    setBusy(true);
    try { await api.post(`/biz/reviews/${target!.id}/reply`, { text: text.trim() }); toast(t('saved'), 'ok'); setTarget(null); }
    catch (e) { toastError(e); } finally { setBusy(false); qc.invalidateQueries({ queryKey: ['reviews'] }); }
  }
  return (
    <Page title={t('more.reviews')} action={<Stars value={staff.ratingAvg} count={staff.ratingCount} size={16} />}>
      {q.isLoading ? <PageLoader /> : !q.data?.length ? <Card><Empty icon={<MessageSquare />} title={t('rev.empty')} text={t('rev.empty.text')} /></Card> : q.data.map((r) => (
        <Card key={r.id} className="space-y-2 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className="truncate text-[15px] font-bold">{r.clientName}</span>
            <span className="flex shrink-0 items-center gap-2"><Stars value={r.rating} /><span className="text-xs text-faint">{fmtRelative(r.createdAt)}</span></span>
          </div>
          {r.text && <p className="text-sm leading-relaxed">{r.text}</p>}
          {r.replyText && <p className="rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted"><b className="text-ink">{t('rev.yourReply')}:</b> {r.replyText}</p>}
          <Button variant="ghost" size="sm" className="-ml-2 text-brand" onClick={() => { setTarget(r); setText(r.replyText ?? ''); }}>{r.replyText ? t('rev.editReply') : t('rev.reply')}</Button>
        </Card>
      ))}
      <Sheet open={!!target} onClose={() => setTarget(null)} title={t('rev.reply')}
        footer={<Button size="lg" block loading={busy} disabled={!text.trim()} onClick={reply}>{t('save')}</Button>}>
        <Field hint={t('rev.reply.hint')}><TextArea autoFocus rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></Field>
      </Sheet>
    </Page>
  );
}
