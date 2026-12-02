import { useState } from 'react';
import { Camera } from 'lucide-react';
import type { Membership } from '@as/shared';
import { Avatar, Button, Card, Field, ImagePicker, Input, NumberInput, TextArea, toast, toastError, Toggle } from '@as/ui';
import { api, setMembership, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { Page } from '../components/common.tsx';

/** PATCH /biz/profile — profil va bron sozlamalari uchun umumiy */
export async function patchProfile(body: Record<string, unknown>): Promise<boolean> {
  try {
    const r = await api.patch<{ membership: Membership }>('/biz/profile', body);
    setMembership(r.membership);
    return true;
  } catch (e) { toastError(e); return false; }
}

export function Profile() {
  const t = useT();
  const { staff } = useMember();
  const [name, setName] = useState(staff.displayName);
  const [bio, setBio] = useState(staff.bio);
  const [exp, setExp] = useState<number | null>(staff.experienceYears);
  const [busy, setBusy] = useState(false);
  const dirty = name !== staff.displayName || bio !== staff.bio || exp !== staff.experienceYears;

  async function save() {
    setBusy(true);
    if (await patchProfile({ displayName: name.trim(), bio: bio.trim(), experienceYears: exp })) toast(t('saved'), 'ok');
    setBusy(false);
  }

  return (
    <Page title={t('more.profile')}>
      <div className="flex flex-col items-center gap-2">
        <div className="relative">
          <Avatar name={staff.displayName} src={api.fileUrl(staff.avatarUrl)} size={112} />
          <ImagePicker api={api} label={t('prof.photo')} onUploaded={(url) => patchProfile({ avatarUrl: url })}
            className="absolute -bottom-1 -right-1 grid size-11 place-items-center rounded-full border-4 border-bg bg-brand text-on-brand">
            <Camera className="size-5" />
          </ImagePicker>
        </div>
        {staff.avatarUrl && <button type="button" onClick={() => patchProfile({ avatarUrl: null })} className="text-xs font-semibold text-danger">{t('prof.photo.remove')}</button>}
      </div>
      <Field label={t('ob.displayName')} hint={t('ob.displayName.hint')}><Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></Field>
      <Field label={t('prof.bio')} hint={t('prof.bio.hint')}><TextArea value={bio} maxLength={500} rows={4} onChange={(e) => setBio(e.target.value)} /></Field>
      <Field label={t('prof.exp')}><NumberInput value={exp} onChange={(v) => setExp(v === null ? null : Math.min(70, v))} suffix={t('years')} /></Field>
      <Card className="px-4 py-2">
        <Toggle checked={staff.providesServices} onChange={(v) => patchProfile({ providesServices: v })} label={t('ob.provides')} hint={t('ob.provides.hint')} />
      </Card>
      <Button size="lg" block disabled={!dirty || name.trim().length < 2} loading={busy} onClick={save}>{t('save')}</Button>
    </Page>
  );
}
