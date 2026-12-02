// Kun / tun mavzusi. Tanlov brauzerda saqlanadi; 'system' — qurilma sozlamasiga ergashadi.
import { useSyncExternalStore } from 'react';
import { safeStorage } from './api.ts';

export type ThemeMode = 'light' | 'dark' | 'system';
const KEY = 'as.theme';
let mode: ThemeMode = (safeStorage.get(KEY) as ThemeMode) || 'system';
const listeners = new Set<() => void>();
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export const isDark = () => mode === 'dark' || (mode === 'system' && !!media?.matches);

function apply() {
  const root = document.documentElement;
  if (mode === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', mode);
  // Brauzer paneli rangi sahifa foniga mos bo'lsin
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isDark() ? '#0f0e0d' : '#f4f2ee');
}
apply();
media?.addEventListener('change', () => { apply(); listeners.forEach((f) => f()); });

export const getTheme = () => mode;
export function setTheme(m: ThemeMode) {
  mode = m; safeStorage.set(KEY, m === 'system' ? null : m);
  apply(); listeners.forEach((f) => f());
}
export function useTheme(): { mode: ThemeMode; dark: boolean } {
  const key = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => `${mode}:${isDark()}`);
  return { mode: key.split(':')[0] as ThemeMode, dark: key.endsWith('true') };
}
