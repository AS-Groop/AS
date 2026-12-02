import { useEffect, useId, useRef, useState, useSyncExternalStore, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Camera, Check, Loader2, Star, X } from 'lucide-react';
import type { Api } from './api.ts';
import { initials } from './format.ts';
import { getLocale } from './i18n.ts';

export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');

// ---------- Tugma
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
const VARIANT: Record<Variant, string> = {
  primary: 'bg-brand text-on-brand hover:bg-brand-strong active:scale-[0.98]',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2 active:scale-[0.98]',
  soft: 'bg-brand-soft text-brand hover:brightness-95 active:scale-[0.98]',
  ghost: 'text-ink hover:bg-surface-2',
  danger: 'bg-danger-soft text-danger hover:brightness-95 active:scale-[0.98]',
};
const SIZE = { sm: 'h-9 px-3 text-sm rounded-xl gap-1.5 whitespace-nowrap', md: 'h-12 px-4 text-[15px] rounded-2xl gap-2 whitespace-nowrap', lg: 'h-14 px-6 text-base rounded-2xl gap-2' };

export function Button({ variant = 'primary', size = 'md', loading, block, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: keyof typeof SIZE; loading?: boolean; block?: boolean }) {
  return (
    <button {...rest} disabled={disabled || loading}
      className={cx('inline-flex items-center justify-center font-semibold transition select-none disabled:active:scale-100',
        // O'chirilgan tugma: xira rang emas, aniq "nofaol" ko'rinish (ikkala mavzuda o'qiladi)
        !loading && 'disabled:border-transparent disabled:bg-surface-2 disabled:text-faint disabled:hover:bg-surface-2', loading && 'disabled:opacity-80',
        VARIANT[variant], SIZE[size], block && 'w-full', className)}>
      {loading ? <Loader2 className="size-5 animate-spin" /> : children}
    </button>
  );
}

export function IconButton({ className, label, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button {...rest} aria-label={label} title={label}
      className={cx('inline-grid size-10 shrink-0 place-items-center rounded-full text-ink transition hover:bg-surface-2 active:scale-95', className)}>
      {children}
    </button>
  );
}

// ---------- Konteynerlar
export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  // className o'z fonini bersa (bg-…), standart fon qo'shilmaydi — aks holda ikkala klass to'qnashib, matn ko'rinmay qoladi
  const cls = cx('rounded-card shadow-card', !/(^|s)bg-/.test(className ?? '') && 'bg-surface', onClick && 'cursor-pointer transition active:scale-[0.99] hover:shadow-pop/20 text-left w-full', className);
  return onClick ? <button type="button" onClick={onClick} className={cls}>{children}</button> : <div className={cls}>{children}</div>;
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('space-y-3', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 px-1">
          <h2 className="text-[13px] font-bold uppercase tracking-wide text-muted">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** Pastdan chiqadigan oyna (telefonda) / markazdagi oyna (katta ekranda) */
export function Sheet({ open, onClose, title, children, footer, wide }:
  { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-black/45 backdrop-blur-[2px]" onClick={onClose} />
      <div className={cx('relative flex max-h-[92dvh] w-full animate-sheet-up flex-col rounded-t-[1.75rem] bg-surface shadow-pop sm:rounded-[1.75rem]', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}>
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" />
        <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-3">
          <h3 className="text-lg font-bold leading-tight">{title}</h3>
          <IconButton label={getLocale() === 'ru' ? 'Закрыть' : 'Yopish'} onClick={onClose} className="-mr-2"><X className="size-5" /></IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}

// ---------- Forma
const INPUT = 'w-full rounded-2xl border border-line bg-surface px-4 text-[15px] text-ink placeholder:text-faint transition focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/15 disabled:opacity-60';

export function Field({ label, hint, error, children }: { label?: ReactNode; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      {label && <span className="block px-1 text-[13px] font-semibold text-muted">{label}</span>}
      {children}
      {(error || hint) && <span className={cx('block px-1 text-xs', error ? 'text-danger' : 'text-faint')}>{error || hint}</span>}
    </label>
  );
}
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(INPUT, 'h-12', className)} />;
}
export function TextArea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...rest} className={cx(INPUT, 'resize-none py-3', className)} />;
}
export function Select({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(INPUT, 'h-12 appearance-none pr-8', className)}>{children}</select>;
}
/** Pul yoki son kiritish: faqat raqam, minglik ajratgich bilan */
export function NumberInput({ value, onChange, suffix, ...rest }:
  Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { value: number | null; onChange: (v: number | null) => void; suffix?: string }) {
  const shown = value === null ? '' : String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (
    <div className="relative">
      <Input {...rest} inputMode="numeric" value={shown} className={cx('tnum', suffix && 'pr-16')}
        onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 10); onChange(d ? Number(d) : null); }} />
      {suffix && <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm text-faint">{suffix}</span>}
    </div>
  );
}
export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; hint?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-2 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">{label}</span>
        {hint && <span className="block text-[13px] leading-snug text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 shrink-0 rounded-full transition', checked ? 'bg-brand' : 'bg-line')}>
        <span className={cx('absolute top-0.5 size-6 rounded-full bg-white shadow transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </span>
    </button>
  );
}

export function Segmented<T extends string>({ options, value, onChange, className }:
  { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cx('flex rounded-2xl bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} onClick={() => onChange(o.value)}
          className={cx('h-10 min-w-0 flex-1 truncate rounded-xl px-3 text-sm font-semibold transition',
            o.value === value ? 'bg-surface text-ink shadow-card' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cx('inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition active:scale-95',
        active ? 'border-brand bg-brand text-on-brand' : 'border-line bg-surface text-ink hover:bg-surface-2', className)}>
      {children}
    </button>
  );
}

// ---------- Ko'rsatkichlar
type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'info' | 'brand';
const TONE: Record<Tone, string> = {
  neutral: 'bg-surface-2 text-muted', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn',
  danger: 'bg-danger-soft text-danger', info: 'bg-info-soft text-info', brand: 'bg-brand-soft text-brand',
};
export function Badge({ tone = 'neutral', dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold', TONE[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}{children}
    </span>
  );
}
export type { Tone };

export function Avatar({ name, src, size = 48, className }: { name: string; src?: string | null; size?: number; className?: string }) {
  const [broken, setBroken] = useState(false);
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return src && !broken ? (
    <img src={src} alt={name} onError={() => setBroken(true)} loading="lazy"
      className={cx('shrink-0 rounded-full object-cover', className)} style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className={cx('grid shrink-0 place-items-center rounded-full font-bold text-white', className)}
      style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg, hsl(${hue} 45% 42%), hsl(${(hue + 40) % 360} 50% 30%))` }}>
      {initials(name)}
    </span>
  );
}

/** Rasm bo'lmasa — nomdan hosil qilingan gradient muqova */
export function Cover({ name, src, className, children }: { name: string; src?: string | null; className?: string; children?: ReactNode }) {
  const hue = [...name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return (
    <div className={cx('relative overflow-hidden', className)}
      style={src ? undefined : { background: `linear-gradient(135deg, hsl(${hue} 35% 30%), hsl(${(hue + 50) % 360} 40% 18%))` }}>
      {src ? <img src={src} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
        : <span className="absolute -bottom-6 -right-2 select-none text-[7rem] font-black leading-none text-white/10">{initials(name)}</span>}
      {children}
    </div>
  );
}

export function Stars({ value, count, size = 14 }: { value: number; count?: number; size?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm font-bold tnum">
      <Star style={{ width: size, height: size }} className="fill-star text-star" />
      {count === 0 ? <span className="font-medium text-faint">—</span> : value.toFixed(1)}
      {count !== undefined && count > 0 && <span className="font-medium text-faint">({count})</span>}
    </span>
  );
}
export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex justify-center gap-2" role="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n}`} onClick={() => onChange(n)} className="transition active:scale-90">
          <Star className={cx('size-11', n <= value ? 'fill-star text-star' : 'text-line')} />
        </button>
      ))}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) { return <Loader2 className={cx('size-6 animate-spin text-brand', className)} />; }
export function PageLoader() { return <div className="grid min-h-[40dvh] place-items-center"><Spinner className="size-8" /></div>; }
export function Skeleton({ className }: { className?: string }) { return <div className={cx('animate-pulse rounded-2xl bg-surface-2', className)} />; }

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: ReactNode; text?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-4 grid size-16 place-items-center rounded-full bg-surface-2 text-muted [&>svg]:size-7">{icon}</div>}
      <p className="text-base font-bold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Row({ label, value, strong }: { label: ReactNode; value: ReactNode; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <span className="text-sm text-muted">{label}</span>
      <span className={cx('text-right tnum', strong ? 'text-base font-bold' : 'text-sm font-semibold')}>{value}</span>
    </div>
  );
}

// ---------- Xabarlar (toast)
interface ToastItem { id: number; text: string; tone: 'ok' | 'danger' | 'neutral' }
let toasts: ToastItem[] = []; let toastId = 0;
const toastSubs = new Set<() => void>();
export function toast(text: string, tone: ToastItem['tone'] = 'neutral') {
  const item = { id: ++toastId, text, tone };
  toasts = [...toasts.slice(-2), item]; toastSubs.forEach((f) => f());
  setTimeout(() => { toasts = toasts.filter((t) => t !== item); toastSubs.forEach((f) => f()); }, tone === 'danger' ? 5000 : 3200);
}
/** Xatoni foydalanuvchiga ko'rsatadi (mutatsiyalarning onError uchun) */
export const toastError = (e: unknown) => toast(e instanceof Error ? e.message : 'Xatolik yuz berdi', 'danger');

export function Toaster() {
  const list = useSyncExternalStore((cb) => { toastSubs.add(cb); return () => toastSubs.delete(cb); }, () => toasts);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {list.map((t) => (
        <div key={t.id} className={cx('pointer-events-auto flex max-w-md animate-sheet-up items-start gap-2 rounded-2xl px-4 py-3 text-sm font-semibold shadow-pop',
          t.tone === 'danger' ? 'bg-danger text-white' : t.tone === 'ok' ? 'bg-brand text-on-brand' : 'bg-ink text-bg')}>
          {t.tone === 'ok' && <Check className="mt-0.5 size-4 shrink-0" />}{t.text}
        </div>
      ))}
    </div>
  );
}

// ---------- Rasm yuklash
export function ImagePicker({ api, onUploaded, children, className, label = 'Rasm yuklash' }:
  { api: Api; onUploaded: (url: string) => void; children?: ReactNode; className?: string; label?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const id = useId();
  const [busy, setBusy] = useState(false);
  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try { onUploaded(await api.upload(await shrinkImage(file))); }
    catch (e) { toastError(e); }
    finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  }
  return (
    <>
      <input ref={ref} id={id} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <button type="button" aria-label={label} disabled={busy} onClick={() => ref.current?.click()} className={className}>
        {busy ? <Spinner /> : children ?? <Camera className="size-5" />}
      </button>
    </>
  );
}

/** Yuklashdan oldin rasmni kichraytiradi (uzun tomoni ≤ 1600px, JPEG) */
async function shrinkImage(file: File, max = 1600): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 900_000) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob: Blob | null = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
