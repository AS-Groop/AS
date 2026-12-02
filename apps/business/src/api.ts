import { createContext, useContext } from 'react';
import { QueryClient, useQuery } from '@tanstack/react-query';
import type { Appointment, BizDay, Membership, Notification, Service, ServiceTemplate } from '@as/shared';
import { createApi, toastError } from '@as/ui';

export const api = createApi({ tokenKey: 'as.biz.token' });
export const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 5_000, retry: 1 } } });

export const refresh = () => qc.invalidateQueries();

export const useMe = (enabled = true) =>
  useQuery({ queryKey: ['me'], queryFn: () => api.get<{ membership: Membership | null }>('/biz/me'), enabled });
export const useDay = (date?: string) =>
  useQuery({ queryKey: ['day', date ?? 'today'], queryFn: () => api.get<BizDay>(`/biz/day${date ? `?date=${date}` : ''}`), refetchInterval: 60_000 });
export const useServices = () => useQuery({ queryKey: ['services'], queryFn: () => api.get<Service[]>('/biz/services') });
export const useTemplates = () => useQuery({ queryKey: ['templates'], queryFn: () => api.get<ServiceTemplate[]>('/biz/templates'), staleTime: 600_000 });
export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => api.get<{ items: Notification[]; unread: number }>('/notifications'), refetchInterval: 60_000 });

/** Yozuv ustidagi amal: confirm, reject, arrived, start, complete, no-show, cancel, ask, reschedule */
export async function act(id: string, action: string, body: unknown = {}): Promise<Appointment | null> {
  try {
    const a = await api.post<Appointment>(`/biz/appointments/${id}/${action}`, body);
    await refresh();
    return a;
  } catch (e) { toastError(e); await refresh(); return null; }
}

/** Joriy a'zolik (kirgan va salonga ulangan foydalanuvchi) */
export const MemberCtx = createContext<Membership | null>(null);
export function useMember(): Membership {
  const m = useContext(MemberCtx);
  if (!m) throw new Error('MemberCtx yo\'q');
  return m;
}
export const setMembership = (m: Membership | null) => qc.setQueryData(['me'], { membership: m });

export function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.connect(g); g.connect(ctx.destination); o.frequency.value = 880; g.gain.value = 0.08;
    o.start(); o.frequency.setValueAtTime(1175, ctx.currentTime + 0.12); o.stop(ctx.currentTime + 0.28);
    o.onended = () => ctx.close();
    navigator.vibrate?.(120);
  } catch { /* ovoz bloklangan */ }
}
