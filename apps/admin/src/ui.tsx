// Admin panel uchun mahalliy yordamchi komponentlar: sahifa sarlavhasi, jadval, tasdiqlash oynasi.
import { useEffect, useState, type ReactNode } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { Button, cx, Empty, Input, PageLoader, Sheet } from '@as/ui';
import { useT } from './i18n.ts';

export function PageHeader({ title, onRefresh, refreshing, children }: { title: ReactNode; onRefresh?: () => void; refreshing?: boolean; children?: ReactNode }) {
  const t = useT();
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        <p className="text-xs text-faint">{t('autoRefresh')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {children}
        {onRefresh && (
          <Button variant="secondary" size="sm" onClick={onRefresh}>
            <RefreshCw className={cx('size-4', refreshing && 'animate-spin')} /> {t('refresh')}
          </Button>
        )}
      </div>
    </div>
  );
}

export function SearchBox({ value, onChange, className }: { value: string; onChange: (v: string) => void; className?: string }) {
  const t = useT();
  return (
    <div className={cx('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-faint" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={t('search')} className="!h-9 !rounded-xl pl-9 text-sm" />
    </div>
  );
}

/** Qiymat o'zgarishi to'xtagach ms dan keyin qaytaradi */
export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => { const i = setTimeout(() => setV(value), ms); return () => clearTimeout(i); }, [value, ms]);
  return v;
}

export function Table({ head, children, minWidth = 760, loading, empty }: {
  head: ReactNode[]; children: ReactNode; minWidth?: number; loading?: boolean; empty?: boolean;
}) {
  const t = useT();
  if (loading) return <PageLoader />;
  if (empty) return <div className="rounded-card bg-surface shadow-card"><Empty title={t('empty')} /></div>;
  return (
    <div className="overflow-x-auto rounded-card bg-surface shadow-card">
      <table className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
        <thead>
          <tr className="border-b border-line">
            {head.map((h, i) => <th key={i} className="whitespace-nowrap px-4 py-3 text-xs font-bold uppercase tracking-wide text-muted">{h}</th>)}
          </tr>
        </thead>
        <tbody className="[&>tr:last-child]:border-0">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <tr onClick={onClick} tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}
      className={cx('border-b border-line align-top', onClick && 'cursor-pointer transition hover:bg-surface-2')}>
      {children}
    </tr>
  );
}
export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx('px-4 py-3', className)}>{children}</td>;
}
/** Ikki qatorli katak: asosiy matn va ostida kichik izoh */
export function Two({ top, bottom }: { top: ReactNode; bottom?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="font-semibold">{top}</div>
      {bottom && <div className="text-xs text-muted">{bottom}</div>}
    </div>
  );
}

export function ConfirmSheet({ open, title, text, confirmLabel, danger, loading, onConfirm, onClose }: {
  open: boolean; title: ReactNode; text?: ReactNode; confirmLabel: ReactNode; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void;
}) {
  const t = useT();
  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={(
        <div className="flex gap-2">
          <Button variant="secondary" block onClick={onClose}>{t('cancel')}</Button>
          <Button variant={danger ? 'danger' : 'primary'} block loading={loading} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      )}>
      {text && <p className="text-sm leading-relaxed text-muted">{text}</p>}
    </Sheet>
  );
}

export function QueryError({ error }: { error: unknown }) {
  const t = useT();
  return <div className="rounded-card bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">{t('loadError')}: {error instanceof Error ? error.message : ''}</div>;
}
