import { QueryClient } from '@tanstack/react-query';
import { ApiFail, createApi } from '@as/ui';

export const api = createApi({ tokenKey: 'as.client.token' });

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000, refetchOnWindowFocus: true,
      retry: (n, e) => !(e instanceof ApiFail && e.status >= 400 && e.status < 500) && n < 2,
    },
  },
});

/** So'rov parametrlarini yig'adi: bo'sh qiymatlar tashlab yuboriladi */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined && v !== '' && v !== false) p.set(k, v === true ? '1' : String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const isActive = (s: string) => s === 'pending' || s === 'confirmed' || s === 'in_progress';
