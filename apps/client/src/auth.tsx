// Foydalanuvchi holati, kirish oynasi va joylashuv — butun ilova uchun kontekst.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { User } from '@as/shared';
import { PhoneLogin, Sheet, useGeo, useLocale, type GeoState } from '@as/ui';
import { api, queryClient } from './api.ts';
import { useT } from './i18n.ts';

interface AuthCtx {
  user: User | null;
  /** Token tekshirilib bo'lindimi (birinchi yuklanishda false) */
  ready: boolean;
  /** Kirgan bo'lsa amalni darhol bajaradi, aks holda kirish oynasini ochadi va kirgach davom ettiradi */
  requireAuth: (then?: () => void) => void;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  geo: GeoState & { ask: () => void };
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => useContext(Ctx)!;

export function AuthProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const locale = useLocale();
  const geo = useGeo(true);
  const [user, setUserState] = useState<User | null>(null);
  const [ready, setReady] = useState(!api.getToken());
  const [loginOpen, setLoginOpen] = useState(false);
  const pending = useRef<(() => void) | null>(null);
  const userRef = useRef<User | null>(null);

  const setUser = useCallback((u: User | null) => { userRef.current = u; setUserState(u); }, []);

  useEffect(() => {
    api.setOnUnauthorized(() => { setUser(null); queryClient.clear(); });
    if (!api.getToken()) return;
    api.get<User>('/me').then(setUser).catch(() => {}).finally(() => setReady(true));
  }, [setUser]);

  // Til o'zgarsa serverga ham yoziladi — bildirishnomalar shu tilda keladi
  useEffect(() => {
    if (user && user.locale !== locale) api.patch<User>('/me', { locale }).then(setUser).catch(() => {});
  }, [locale, user, setUser]);

  const requireAuth = useCallback((then?: () => void) => {
    if (userRef.current) return then?.();
    pending.current = then ?? null;
    setLoginOpen(true);
  }, []);

  const logout = useCallback(async () => {
    await api.post('/auth/logout').catch(() => {});
    api.setToken(null); setUser(null); queryClient.clear();
  }, [setUser]);

  const value = useMemo(() => ({ user, ready, requireAuth, setUser, logout, geo }), [user, ready, requireAuth, setUser, logout, geo]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Sheet open={loginOpen} onClose={() => { setLoginOpen(false); pending.current = null; }} title={t('login.title')}>
        <PhoneLogin api={api} app="client" header={<p className="text-sm leading-relaxed text-muted">{t('login.sub')}</p>}
          onDone={(r) => {
            setUser(r.user); setLoginOpen(false);
            queryClient.invalidateQueries();
            const fn = pending.current; pending.current = null;
            // Holat yangilanib ulgurishi uchun keyingi kadrda davom ettiriladi
            if (fn) setTimeout(fn, 0);
          }} />
      </Sheet>
    </Ctx.Provider>
  );
}

/** lat/lng so'rov parametrlari (joylashuv bo'lmasa bo'sh) */
export function useGeoParams(): { lat?: number; lng?: number } {
  const { geo } = useAuth();
  return geo.pos ? { lat: Number(geo.pos[0].toFixed(5)), lng: Number(geo.pos[1].toFixed(5)) } : {};
}
