import type { ApiError } from '@as/shared';

export class ApiFail extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string | null) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* xususiy rejim */ } },
};
export { store as safeStorage };

export function createApi(opts: { tokenKey: string; onUnauthorized?: () => void }) {
  const env = (import.meta as any).env ?? {};
  const origin: string = env.VITE_API_URL || `${location.protocol}//${location.hostname}:4100`;
  const base = `${origin}/v1`;
  let onUnauthorized = opts.onUnauthorized;

  async function request<T>(method: string, path: string, body?: unknown, headers: Record<string, string> = {}): Promise<T> {
    const token = store.get(opts.tokenKey);
    let res: Response;
    try {
      res = await fetch(base + path, {
        method,
        headers: {
          ...(body !== undefined && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers,
        },
        body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
      });
    } catch {
      throw new ApiFail(0, 'NETWORK', 'Internetga ulanib bo\'lmadi');
    }
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      const e = (json ?? {}) as Partial<ApiError>;
      if (res.status === 401 || e.code === 'BLOCKED') { store.set(opts.tokenKey, null); onUnauthorized?.(); }
      throw new ApiFail(res.status, e.code ?? 'ERROR', e.message ?? 'Xatolik yuz berdi');
    }
    return json as T;
  }

  return {
    origin,
    get: <T>(path: string) => request<T>('GET', path),
    post: <T>(path: string, body: unknown = {}, headers?: Record<string, string>) => request<T>('POST', path, body, headers),
    put: <T>(path: string, body: unknown = {}) => request<T>('PUT', path, body),
    patch: <T>(path: string, body: unknown = {}) => request<T>('PATCH', path, body),
    del: <T>(path: string) => request<T>('DELETE', path),
    async upload(file: File): Promise<string> {
      const fd = new FormData(); fd.append('file', file);
      return (await request<{ url: string }>('POST', '/upload', fd)).url;
    },
    /** Serverdagi nisbiy rasm yo'lini to'liq manzilga aylantiradi */
    fileUrl: (url: string | null | undefined) => (!url ? null : url.startsWith('http') ? url : origin + url),
    eventsUrl(staffIds: string[] = []) {
      const p = new URLSearchParams();
      if (staffIds.length) p.set('staff', staffIds.join(','));
      const token = store.get(opts.tokenKey);
      if (token) p.set('token', token);
      return `${base}/events?${p}`;
    },
    getToken: () => store.get(opts.tokenKey),
    setToken: (t: string | null) => store.set(opts.tokenKey, t),
    setOnUnauthorized(fn: () => void) { onUnauthorized = fn; },
  };
}
export type Api = ReturnType<typeof createApi>;

/** Takroriy bosishdan himoya uchun kalit */
export const idemKey = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now());
