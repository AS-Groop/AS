import { QueryClient } from '@tanstack/react-query';
import { createApi } from '@as/ui';

export const api = createApi({ tokenKey: 'as.admin.token' });

/** Barcha ro'yxatlar har 30 soniyada o'zi yangilanadi */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchInterval: 30_000, staleTime: 10_000, retry: 1, refetchOnWindowFocus: true } },
});
