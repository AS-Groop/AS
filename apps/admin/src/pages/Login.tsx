import { useState } from 'react';
import { Button, Field, Input, toastError } from '@as/ui';
import { api } from '../api.ts';
import { useT } from '../i18n.ts';

export function Login({ onDone }: { onDone: () => void }) {
  const t = useT();
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api.post<{ token: string }>('/admin/login', { login, password });
      api.setToken(r.token);
      onDone();
    } catch (err) { toastError(err); } finally { setBusy(false); }
  }

  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-card bg-surface p-7 shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-ink text-base font-extrabold text-bg">AS</span>
          <div className="leading-tight">
            <p className="text-lg font-extrabold">{t('brand')}</p>
            <p className="text-sm text-muted">{t('login.title')}</p>
          </div>
        </div>
        <Field label={t('login.login')}>
          <Input autoFocus autoComplete="username" value={login} onChange={(e) => setLogin(e.target.value)} />
        </Field>
        <Field label={t('login.password')}>
          <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Button type="submit" block loading={busy} disabled={!login.trim() || !password}>{t('login.submit')}</Button>
      </form>
    </div>
  );
}
