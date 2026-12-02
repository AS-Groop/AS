import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { Button, Empty, LocaleSwitch, PageLoader, PhoneLogin, ThemeToggle, Toaster, useLocale } from '@as/ui';
import { api, MemberCtx, qc, useMe } from './api.ts';
import { useT } from './i18n.ts';
import { Shell } from './layout.tsx';
import { Onboarding } from './pages/Onboarding.tsx';
import { Today } from './pages/Today.tsx';
import { CalendarPage } from './pages/Calendar.tsx';
import { Reports } from './pages/Reports.tsx';
import { More } from './pages/More.tsx';
import { Profile } from './pages/Profile.tsx';
import { Services } from './pages/Services.tsx';
import { Hours } from './pages/Hours.tsx';
import { Portfolio, Reviews, Settings } from './pages/Settings.tsx';
import { Salon, Team } from './pages/Salon.tsx';

function Brand() {
  const t = useT();
  return (
    <div className="mb-8">
      <div className="mb-5 flex items-center justify-between">
        <div className="grid size-14 place-items-center rounded-2xl bg-ink text-xl font-black text-bg">AS</div>
        <div className="flex items-center gap-1"><ThemeToggle /><LocaleSwitch /></div>
      </div>
      <h1 className="text-3xl font-extrabold leading-tight">{t('brand')}</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{t('brand.sub')}</p>
    </div>
  );
}

function Gate() {
  const t = useT();
  const [authed, setAuthed] = useState(() => !!api.getToken());
  useEffect(() => { api.setOnUnauthorized(() => { qc.clear(); setAuthed(false); }); }, []);
  const me = useMe(authed);

  if (!authed) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
        <PhoneLogin api={api} app="business" askName={false} header={<Brand />} onDone={() => setAuthed(true)} />
      </div>
    );
  }
  if (me.isLoading) return <PageLoader />;
  if (me.isError || !me.data) {
    return <Empty title={t('err.load')} text={(me.error as Error | null)?.message} action={<Button onClick={() => me.refetch()}>{t('retry')}</Button>} />;
  }
  if (!me.data.membership) return <Onboarding onLogout={() => { api.setToken(null); qc.clear(); setAuthed(false); }} />;

  return (
    <MemberCtx.Provider value={me.data.membership}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Today />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="reports" element={<Reports />} />
          <Route path="more" element={<More onLogout={async () => { await api.post('/auth/logout').catch(() => {}); api.setToken(null); qc.clear(); setAuthed(false); }} />} />
          <Route path="more/profile" element={<Profile />} />
          <Route path="more/services" element={<Services />} />
          <Route path="more/hours" element={<Hours />} />
          <Route path="more/settings" element={<Settings />} />
          <Route path="more/portfolio" element={<Portfolio />} />
          <Route path="more/reviews" element={<Reviews />} />
          <Route path="more/salon" element={<Salon />} />
          <Route path="more/team" element={<Team />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </MemberCtx.Provider>
  );
}

export function App() {
  const locale = useLocale();
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
      <Toaster />
    </QueryClientProvider>
  );
}
