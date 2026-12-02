import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Globe, Info, LogOut, SunMoon, Trash2, UserRound } from 'lucide-react';
import type { User } from '@as/shared';
import { Avatar, Button, Field, fmtPhone, Input, LocaleSwitch, PageLoader, ThemeSwitch, Section, Sheet, toast, toastError } from '@as/ui';
import { api, queryClient } from '../api.ts';
import { useAuth } from '../auth.tsx';
import { PageTitle } from '../components/Layout.tsx';
import { useT } from '../i18n.ts';

const VERSION = '0.1.0';

export function ProfilePage() {
  const t = useT();
  const nav = useNavigate();
  const { user, ready, requireAuth, setUser, logout } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [del, setDel] = useState(false);
  useEffect(() => { setName(user?.name ?? ''); }, [user?.name]);

  const save = useMutation({
    mutationFn: () => api.patch<User>('/me', { name: name.trim() }),
    onSuccess: (u) => { setUser(u); toast(t('profile.saved'), 'ok'); },
    onError: toastError,
  });
  const remove = useMutation({
    mutationFn: () => api.del('/me'),
    onSuccess: () => { api.setToken(null); setUser(null); queryClient.clear(); setDel(false); nav('/'); },
    onError: (e) => { toastError(e); setDel(false); },
  });
  const out = useMutation({ mutationFn: logout, onSuccess: () => nav('/') });

  const about = (
    <Section title={t('profile.about')}>
      <div className="flex items-start gap-3 rounded-card bg-surface p-4 shadow-card">
        <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-hero text-base font-extrabold text-on-hero">AS</div>
        <div className="min-w-0">
          <p className="text-sm leading-relaxed text-muted">{t('profile.aboutText')}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-faint"><Info className="size-3.5" />{t('profile.version', { v: VERSION })}</p>
        </div>
      </div>
    </Section>
  );
  const lang = (
    <div className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
      <Globe className="size-5 text-muted" /><span className="flex-1 text-[15px] font-semibold">{t('profile.lang')}</span><LocaleSwitch />
    </div>
  );
  const theme = (
    <div className="flex items-center gap-3 rounded-card bg-surface p-4 shadow-card">
      <SunMoon className="size-5 text-muted" /><span className="flex-1 text-[15px] font-semibold">{t('profile.theme')}</span><ThemeSwitch />
    </div>
  );

  if (!ready) return <><PageTitle title={t('profile.title')} /><PageLoader /></>;

  if (!user) {
    return (
      <div>
        <PageTitle title={t('profile.title')} />
        <div className="space-y-6 px-4 pt-2">
          <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-6 text-center shadow-card">
            <div className="grid size-16 place-items-center rounded-full bg-surface-2 text-muted"><UserRound className="size-7" /></div>
            <p className="text-lg font-bold">{t('profile.guest')}</p>
            <p className="max-w-xs text-sm leading-relaxed text-muted">{t('profile.guestText')}</p>
            <Button block size="lg" onClick={() => requireAuth()}>{t('appt.login')}</Button>
          </div>
          {lang}
          {theme}
          {about}
        </div>
      </div>
    );
  }

  const dirty = name.trim() !== user.name && name.trim().length >= 2;
  return (
    <div>
      <PageTitle title={t('profile.title')} />
      <div className="space-y-6 px-4 pt-2">
        <div className="flex items-center gap-4 rounded-card bg-surface p-4 shadow-card">
          <Avatar name={user.name || '?'} src={api.fileUrl(user.avatarUrl)} size={64} />
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold leading-tight">{user.name}</p>
            <p className="text-sm text-muted tnum">{fmtPhone(user.phone)}</p>
          </div>
        </div>

        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (dirty) save.mutate(); }}>
          <Field label={t('profile.name')}>
            <Input value={name} maxLength={60} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />
          </Field>
          {dirty && <Button type="submit" block loading={save.isPending}>{t('common.save')}</Button>}
        </form>

        {lang}
        {theme}
        {about}

        <div className="space-y-2.5 pb-4">
          <Button block variant="secondary" loading={out.isPending} onClick={() => out.mutate()}><LogOut className="size-[18px]" />{t('profile.logout')}</Button>
          <Button block variant="ghost" className="text-danger" onClick={() => setDel(true)}><Trash2 className="size-[18px]" />{t('profile.delete')}</Button>
        </div>
      </div>

      <Sheet open={del} onClose={() => setDel(false)} title={t('profile.deleteTitle')}
        footer={<div className="flex gap-2.5">
          <Button block variant="secondary" onClick={() => setDel(false)}>{t('common.cancel')}</Button>
          <Button block variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>{t('profile.deleteYes')}</Button>
        </div>}>
        <p className="text-[15px] leading-relaxed text-muted">{t('profile.deleteText')}</p>
      </Sheet>
    </div>
  );
}
