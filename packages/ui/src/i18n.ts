import { useSyncExternalStore } from 'react';
import type { Locale } from '@as/shared';
import { safeStorage } from './api.ts';

const KEY = 'as.locale';
// Standart til — o'zbekcha; foydalanuvchi o'zi almashtirsa, tanlovi saqlanadi
let current: Locale = safeStorage.get(KEY) === 'ru' ? 'ru' : 'uz';
const listeners = new Set<() => void>();

export const getLocale = () => current;
export function setLocale(l: Locale) {
  current = l; safeStorage.set(KEY, l);
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}
export function useLocale(): Locale {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => current);
}

type Params = Record<string, string | number>;
const fill = (s: string, p?: Params) => (p ? s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? '')) : s);

/**
 * Lug'at yaratadi: const { useT } = createI18n({ uz: {...}, ru: {...} }).
 * ru lug'atida kalit bo'lmasa — uz varianti ko'rsatiladi.
 */
export function createI18n<K extends string>(dict: { uz: Record<K, string>; ru: Partial<Record<K, string>> }) {
  const t = (key: K, p?: Params) => fill(dict[current][key] ?? dict.uz[key] ?? key, p);
  function useT() { useLocale(); return t; }
  return { t, useT };
}
