import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DEFAULT_LOCALE,
  isLocale,
  LOCALE_STORAGE_KEY,
  type Locale,
} from '@livfit/lib';
import { useEffect, useState } from 'react';

let cachedLocale: Locale = DEFAULT_LOCALE;
const listeners = new Set<(locale: Locale) => void>();

export async function loadMobileLocale(): Promise<Locale> {
  try {
    const stored = await AsyncStorage.getItem(LOCALE_STORAGE_KEY);
    if (isLocale(stored)) {
      cachedLocale = stored;
    }
  } catch {
    // Keep default locale
  }
  return cachedLocale;
}

export async function setMobileLocale(next: Locale): Promise<void> {
  cachedLocale = next;
  listeners.forEach((fn) => fn(next));
  try {
    await AsyncStorage.setItem(LOCALE_STORAGE_KEY, next);
  } catch {
    // Ignore storage write error
  }
}

export function useMobileLocale(): [Locale, (next: Locale) => Promise<void>] {
  const [locale, setLocaleState] = useState<Locale>(cachedLocale);

  useEffect(() => {
    let active = true;
    loadMobileLocale().then((loaded) => {
      if (active) setLocaleState(loaded);
    });
    const handler = (next: Locale) => {
      if (active) setLocaleState(next);
    };
    listeners.add(handler);
    return () => {
      active = false;
      listeners.delete(handler);
    };
  }, []);

  return [locale, setMobileLocale];
}

export function getMobileFontFamily(
  locale: Locale,
  weight: 'regular' | 'medium' | 'semibold' | 'bold' = 'regular'
): string {
  if (locale === 'ta') {
    switch (weight) {
      case 'bold':
        return 'BalooThambi2_700Bold';
      case 'semibold':
        return 'BalooThambi2_600SemiBold';
      case 'medium':
        return 'BalooThambi2_500Medium';
      default:
        return 'BalooThambi2_400Regular';
    }
  }
  switch (weight) {
    case 'bold':
      return 'Outfit_700Bold';
    case 'semibold':
      return 'Outfit_600SemiBold';
    case 'medium':
      return 'Outfit_500Medium';
    default:
      return 'Outfit_400Regular';
  }
}

export const MOBILE_LOGO_FONT = 'Audiowide_400Regular';
