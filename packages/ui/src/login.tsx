// Telefon + bir martalik kod orqali kirish. Mijoz va biznes ilovalari uchun umumiy.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Monitor, Moon, Sun } from 'lucide-react';
import type { AuthResult, Locale } from '@as/shared';
import type { Api } from './api.ts';
import { Button, cx, Field, Input, toastError } from './components.tsx';
import { fmtPhone } from './format.ts';
import { createI18n, getLocale, setLocale, useLocale } from './i18n.ts';
import { setTheme, useTheme, type ThemeMode } from './theme.ts';

const { useT } = createI18n({
  uz: {
    phone: 'Telefon raqamingiz', phoneHint: 'Sizga tasdiqlash kodi yuboramiz', getCode: 'Kod olish',
    code: 'Tasdiqlash kodi', codeSent: '{phone} raqamiga kod yuborildi', verify: 'Tasdiqlash', resend: 'Kodni qayta yuborish', resendIn: 'Qayta yuborish: {s} s',
    name: 'Ismingiz', nameHint: 'Usta sizni shu ism bilan ko\'radi', save: 'Davom etish', back: 'Orqaga',
    dev: 'Sinov rejimi. Kod: {code}', terms: 'Davom etish orqali foydalanish shartlariga rozilik bildirasiz.',
  },
  ru: {
    phone: 'Ваш номер телефона', phoneHint: 'Мы отправим код подтверждения', getCode: 'Получить код',
    code: 'Код подтверждения', codeSent: 'Код отправлен на {phone}', verify: 'Подтвердить', resend: 'Отправить код ещё раз', resendIn: 'Повторно через {s} с',
    name: 'Ваше имя', nameHint: 'Мастер увидит вас под этим именем', save: 'Продолжить', back: 'Назад',
    dev: 'Тестовый режим. Код: {code}', terms: 'Продолжая, вы принимаете условия использования.',
  },
});

export function LocaleSwitch({ className }: { className?: string }) {
  const l = useLocale();
  return (
    <div className={cx('inline-flex rounded-full bg-surface-2 p-0.5 text-xs font-bold', className)}>
      {(['uz', 'ru'] as Locale[]).map((x) => (
        <button key={x} type="button" onClick={() => setLocale(x)} aria-pressed={l === x}
          className={cx('h-7 rounded-full px-2.5 uppercase transition', l === x ? 'bg-surface text-ink shadow-card' : 'text-muted')}>
          {x === 'uz' ? 'O\'z' : 'Ру'}
        </button>
      ))}
    </div>
  );
}

const THEMES: { mode: ThemeMode; icon: typeof Sun; uz: string; ru: string }[] = [
  { mode: 'light', icon: Sun, uz: 'Kun', ru: 'День' },
  { mode: 'dark', icon: Moon, uz: 'Tun', ru: 'Ночь' },
  { mode: 'system', icon: Monitor, uz: 'Avto', ru: 'Авто' },
];
/** Kun / tun / avto. compact — faqat belgilar (sarlavha qatori uchun); aks holda yozuvli (sozlamalar uchun). */
export function ThemeSwitch({ compact, className }: { compact?: boolean; className?: string }) {
  const { mode } = useTheme();
  const l = useLocale();
  return (
    <div className={cx('inline-flex rounded-full bg-surface-2 p-0.5 text-xs font-bold', className)} role="radiogroup">
      {THEMES.map((x) => (
        <button key={x.mode} type="button" role="radio" aria-checked={mode === x.mode} aria-label={x[l]} title={x[l]} onClick={() => setTheme(x.mode)}
          className={cx('inline-flex h-7 items-center gap-1 rounded-full transition', compact ? 'px-2' : 'px-2.5', mode === x.mode ? 'bg-surface text-ink shadow-card' : 'text-muted')}>
          <x.icon className="size-3.5" />{!compact && x[l]}
        </button>
      ))}
    </div>
  );
}

/** Sarlavha qatori uchun bitta tugma: kun ↔ tun */
export function ThemeToggle({ className }: { className?: string }) {
  const { dark } = useTheme();
  const l = useLocale();
  const label = dark ? (l === 'ru' ? 'Светлая тема' : 'Kunduzgi rejim') : (l === 'ru' ? 'Тёмная тема' : 'Tungi rejim');
  return (
    <button type="button" aria-label={label} title={label} onClick={() => setTheme(dark ? 'light' : 'dark')}
      className={cx('grid size-10 shrink-0 place-items-center rounded-full text-ink transition hover:bg-surface-2 active:scale-95', className)}>
      {dark ? <Sun className="size-[21px]" /> : <Moon className="size-[21px]" />}
    </button>
  );
}

/**
 * askName: yangi foydalanuvchidan ism so'raladi (mijoz ilovasi). Biznes ilovasida ism onboardingda olinadi.
 */
export function PhoneLogin({ api, app, askName = true, onDone, header }: {
  api: Api; app: 'client' | 'business'; askName?: boolean; onDone: (r: AuthResult) => void; header?: ReactNode;
}) {
  const t = useT();
  const [step, setStep] = useState<'phone' | 'code' | 'name'>('phone');
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const result = useRef<AuthResult | null>(null);
  const phone = `+998${digits}`;

  useEffect(() => {
    if (left <= 0) return;
    const i = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(i);
  }, [left]);

  const shown = digits.replace(/^(\d{0,2})(\d{0,3})(\d{0,2})(\d{0,2}).*/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '));

  async function requestCode() {
    setBusy(true);
    try {
      const r = await api.post<{ devCode?: string }>('/auth/request-code', { phone });
      setDevCode(r.devCode ?? null); setCode(''); setStep('code'); setLeft(55);
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }
  async function verify(value = code) {
    if (value.length < 6 || busy) return;
    setBusy(true);
    try {
      const r = await api.post<AuthResult>('/auth/verify', { phone, code: value, app, locale: getLocale() });
      api.setToken(r.token);
      if (askName && !r.user.name) { result.current = r; setStep('name'); } else onDone(r);
    } catch (e) { toastError(e); setCode(''); } finally { setBusy(false); }
  }
  async function saveName() {
    setBusy(true);
    try {
      const user = await api.patch<AuthResult['user']>('/me', { name: name.trim() });
      onDone({ ...result.current!, user });
    } catch (e) { toastError(e); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-5">
      {step !== 'phone' && step !== 'name' && (
        <button type="button" onClick={() => setStep('phone')} className="-ml-1 inline-flex items-center gap-1 text-sm font-semibold text-muted">
          <ArrowLeft className="size-4" /> {t('back')}
        </button>
      )}
      {header}
      {step === 'phone' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (digits.length === 9) requestCode(); }}>
          <Field label={t('phone')} hint={t('phoneHint')}>
            <div className="relative">
              <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[17px] font-semibold text-muted">+998</span>
              <Input autoFocus type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="90 123 45 67" value={shown}
                onChange={(e) => setDigits(e.target.value.replace(/\D/g, '').replace(/^998(?=\d{9})/, '').slice(0, 9))}
                className="h-14 pl-[4.25rem] text-[17px] font-semibold tracking-wide tnum" />
            </div>
          </Field>
          <Button type="submit" size="lg" block loading={busy} disabled={digits.length !== 9}>{t('getCode')}</Button>
          <p className="text-center text-xs leading-relaxed text-faint">{t('terms')}</p>
        </form>
      )}
      {step === 'code' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); verify(); }}>
          <Field label={t('code')} hint={t('codeSent', { phone: fmtPhone(phone) })}>
            <Input autoFocus inputMode="numeric" autoComplete="one-time-code" placeholder="• • • • • •" value={code} maxLength={6}
              onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setCode(v); if (v.length === 6) verify(v); }}
              className="h-14 text-center text-2xl font-bold tracking-[0.5em] tnum" />
          </Field>
          {devCode && (
            <button type="button" onClick={() => { setCode(devCode); verify(devCode); }}
              className="w-full rounded-2xl border border-dashed border-warn/50 bg-warn-soft px-4 py-2.5 text-center text-sm font-semibold text-warn">
              {t('dev', { code: devCode })}
            </button>
          )}
          <Button type="submit" size="lg" block loading={busy} disabled={code.length !== 6}>{t('verify')}</Button>
          <button type="button" disabled={left > 0 || busy} onClick={requestCode} className="w-full py-1 text-center text-sm font-semibold text-brand disabled:text-faint">
            {left > 0 ? t('resendIn', { s: left }) : t('resend')}
          </button>
        </form>
      )}
      {step === 'name' && (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) saveName(); }}>
          <Field label={t('name')} hint={t('nameHint')}>
            <Input autoFocus autoComplete="given-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="h-14 text-[17px]" />
          </Field>
          <Button type="submit" size="lg" block loading={busy} disabled={name.trim().length < 2}>{t('save')}</Button>
        </form>
      )}
    </div>
  );
}
