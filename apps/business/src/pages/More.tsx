import { useEffect, type ReactNode } from 'react';
import { Link } from 'react-router';
import { CalendarCog, ChevronRight, Clock4, Images, Languages, LogOut, Scissors, Star, Store, SunMoon, User, Users } from 'lucide-react';
import { Avatar, Card, LocaleSwitch, Stars, ThemeSwitch, useLocale } from '@as/ui';
import { api, qc, useMember } from '../api.ts';
import { useT } from '../i18n.ts';
import { TabHeader } from '../layout.tsx';
import { useConfirm } from '../components/common.tsx';

function Item({ to, icon, label, hint }: { to: string; icon: ReactNode; label: string; hint?: string }) {
  return (
    <Link to={to} className="flex h-[60px] items-center gap-3 px-4 transition hover:bg-surface-2 active:bg-surface-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-ink [&>svg]:size-[18px]">{icon}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-semibold">{label}</span>{hint && <span className="block truncate text-xs text-faint">{hint}</span>}</span>
      <ChevronRight className="size-4 shrink-0 text-faint" />
    </Link>
  );
}

export function More({ onLogout }: { onLogout: () => void }) {
  const t = useT();
  const { staff, business } = useMember();
  const locale = useLocale();
  const [ask, confirmEl] = useConfirm();
  const owner = staff.role === 'owner';
  // Til o'zgarsa serverga ham yoziladi: bildirishnoma va shablonlar shu tilda keladi
  useEffect(() => { api.patch('/me', { locale }).then(() => qc.invalidateQueries({ queryKey: ['templates'] })).catch(() => {}); }, [locale]);

  return (
    <>
      <TabHeader title={t('tab.more')} />
      <div className="space-y-4 px-4">
        <Card className="flex items-center gap-4 p-4">
          <Avatar name={staff.displayName} src={api.fileUrl(staff.avatarUrl)} size={60} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-extrabold">{staff.displayName}</p>
            <p className="truncate text-sm text-muted">{business.name} · {t(`role.${staff.role}`)}</p>
            <Stars value={staff.ratingAvg} count={staff.ratingCount} />
          </div>
        </Card>

        <Card className="divide-y divide-line overflow-hidden">
          <Item to="/more/profile" icon={<User />} label={t('more.profile')} />
          <Item to="/more/services" icon={<Scissors />} label={t('more.services')} hint={t('more.services.hint')} />
          <Item to="/more/hours" icon={<Clock4 />} label={t('more.hours')} />
          <Item to="/more/settings" icon={<CalendarCog />} label={t('more.settings')} hint={t('more.settings.hint')} />
          <Item to="/more/portfolio" icon={<Images />} label={t('more.portfolio')} />
          <Item to="/more/reviews" icon={<Star />} label={t('more.reviews')} />
        </Card>

        <Card className="divide-y divide-line overflow-hidden">
          {owner && <Item to="/more/salon" icon={<Store />} label={t('more.salon')} hint={business.address} />}
          <Item to="/more/team" icon={<Users />} label={t('more.team')} hint={owner ? t('more.team.hint') : undefined} />
        </Card>

        <Card className="divide-y divide-line overflow-hidden">
          <div className="flex h-[60px] items-center gap-3 px-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2"><Languages className="size-[18px]" /></span>
            <span className="flex-1 text-[15px] font-semibold">{t('more.lang')}</span>
            <LocaleSwitch />
          </div>
          <div className="flex h-[60px] items-center gap-3 px-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2"><SunMoon className="size-[18px]" /></span>
            <span className="flex-1 text-[15px] font-semibold">{t('more.theme')}</span>
            <ThemeSwitch />
          </div>
          <button type="button" onClick={() => ask({ title: t('logout.q'), yes: t('logout'), danger: true, onYes: onLogout })}
            className="flex h-[60px] w-full items-center gap-3 px-4 text-left text-danger transition hover:bg-danger-soft">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-danger-soft"><LogOut className="size-[18px]" /></span>
            <span className="text-[15px] font-semibold">{t('logout')}</span>
          </button>
        </Card>
        <p className="pb-2 text-center text-xs text-faint">AS Biznes · v0.1</p>
      </div>
      {confirmEl}
    </>
  );
}
