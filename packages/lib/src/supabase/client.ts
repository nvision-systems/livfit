import { createClient } from '@supabase/supabase-js';

export interface SupabaseAuthStorage {
  getItem: (key: string) => Promise<string | null> | string | null;
  setItem: (key: string, value: string) => Promise<void> | void;
  removeItem: (key: string) => Promise<void> | void;
}

let customAuthStorage: SupabaseAuthStorage | null = null;

/**
 * Allows React Native (@livfit/mobile) to plug in AsyncStorage before calling
 * `supabase.auth.getSession()` so sessions persist across app restarts,
 * without adding native dependencies to `@livfit/lib`.
 */
export function setSupabaseAuthStorage(storage: SupabaseAuthStorage) {
  customAuthStorage = storage;
}

const MAX_COOKIE_CHUNK = 3180;
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

function isBrowserDom(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    (typeof navigator === 'undefined' || navigator.product !== 'ReactNative')
  );
}

function toBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseCookies(): Record<string, string> {
  const result: Record<string, string> = {};
  if (!isBrowserDom() || !document.cookie) return result;
  for (const part of document.cookie.split('; ')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = decodeURIComponent(part.slice(0, idx));
    const val = decodeURIComponent(part.slice(idx + 1));
    result[name] = val;
  }
  return result;
}

function writeCookie(name: string, value: string, maxAge: number) {
  if (!isBrowserDom()) return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax${secure}`;
}

function readSsrCookie(key: string): string | null {
  const cookies = parseCookies();
  let raw = cookies[key] ?? null;
  if (raw === null) {
    const chunks: string[] = [];
    for (let i = 0; ; i += 1) {
      const chunk = cookies[`${key}.${i}`];
      if (chunk === undefined) break;
      chunks.push(chunk);
    }
    if (chunks.length > 0) raw = chunks.join('');
  }
  if (!raw) return null;
  if (raw.startsWith('base64-')) {
    try {
      return fromBase64Url(raw.slice(7));
    } catch {
      return null;
    }
  }
  return raw;
}

function removeSsrCookie(key: string) {
  const cookies = parseCookies();
  if (key in cookies) writeCookie(key, '', 0);
  for (let i = 0; `${key}.${i}` in cookies; i += 1) {
    writeCookie(`${key}.${i}`, '', 0);
  }
}

function writeSsrCookie(key: string, value: string) {
  removeSsrCookie(key);
  const encoded = `base64-${toBase64Url(value)}`;
  if (encoded.length <= MAX_COOKIE_CHUNK) {
    writeCookie(key, encoded, COOKIE_MAX_AGE);
    return;
  }
  for (let i = 0; i * MAX_COOKIE_CHUNK < encoded.length; i += 1) {
    const chunk = encoded.slice(i * MAX_COOKIE_CHUNK, (i + 1) * MAX_COOKIE_CHUNK);
    writeCookie(`${key}.${i}`, chunk, COOKIE_MAX_AGE);
  }
}

const storageDelegate: SupabaseAuthStorage = {
  getItem: (key) => {
    if (customAuthStorage) return customAuthStorage.getItem(key);
    if (isBrowserDom()) {
      return readSsrCookie(key) ?? window.localStorage.getItem(key);
    }
    return null;
  },
  setItem: (key, value) => {
    if (customAuthStorage) return customAuthStorage.setItem(key, value);
    if (isBrowserDom()) {
      writeSsrCookie(key, value);
      window.localStorage.setItem(key, value);
    }
  },
  removeItem: (key) => {
    if (customAuthStorage) return customAuthStorage.removeItem(key);
    if (isBrowserDom()) {
      removeSsrCookie(key);
      window.localStorage.removeItem(key);
    }
  },
};

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  '';

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl !== 'your-project-url' &&
    !supabaseUrl.includes('placeholder.supabase.co')
);

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder',
  {
    auth: {
      storage: storageDelegate,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: isBrowserDom(),
    },
  }
);
