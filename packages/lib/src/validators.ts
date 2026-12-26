/**
 * Canonical zero-dependency email & international phone validators (E.164-friendly).
 */

export interface CountryCodeOption {
  code: string;
  label: string;
}

export const DEFAULT_COUNTRY_CODE = '+91';

export const COUNTRY_CODE_OPTIONS: readonly CountryCodeOption[] = [
  { code: '+91', label: 'IN (+91)' },
  { code: '+1', label: 'US/CA (+1)' },
  { code: '+44', label: 'UK (+44)' },
  { code: '+61', label: 'AU (+61)' },
  { code: '+65', label: 'SG (+65)' },
  { code: '+971', label: 'AE (+971)' },
  { code: '+966', label: 'SA (+966)' },
  { code: '+49', label: 'DE (+49)' },
  { code: '+33', label: 'FR (+33)' },
  { code: '+81', label: 'JP (+81)' },
  { code: '+60', label: 'MY (+60)' },
  { code: '+94', label: 'LK (+94)' },
  { code: '+977', label: 'NP (+977)' },
  { code: '+880', label: 'BD (+880)' },
] as const;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_REGEX = /^\+?[\d\s\-()]+$/;

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed.length > 254) return false;
  return EMAIL_REGEX.test(trimmed);
}

/**
 * Validates an international or local phone number.
 * Allows optional leading `+`, digits, spaces, hyphens, and parentheses.
 * Total digits must be between 7 and 15 (E.164 standard).
 */
export function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || !PHONE_CHARS_REGEX.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Normalizes a phone number into E.164-style `+<country><digits>`.
 * If `value` already starts with `+`, keeps its country code.
 */
export function normalizePhone(
  value: string,
  countryCode: string = DEFAULT_COUNTRY_CODE
): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) {
    return `+${trimmed.replace(/\D/g, '')}`;
  }
  const ccDigits = countryCode.replace(/\D/g, '') || DEFAULT_COUNTRY_CODE.replace(/\D/g, '');
  const localDigits = trimmed.replace(/\D/g, '');
  if (!localDigits) return '';
  return `+${ccDigits}${localDigits}`;
}

/**
 * Splits a stored phone string (e.g. `+919876543210`) into `{ countryCode, number }`
 * using the longest matching entry in `COUNTRY_CODE_OPTIONS`.
 */
export function splitPhone(
  value: string | null | undefined,
  fallbackCode: string = DEFAULT_COUNTRY_CODE
): { countryCode: string; number: string } {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return { countryCode: fallbackCode, number: '' };

  if (trimmed.startsWith('+')) {
    const compact = `+${trimmed.replace(/\D/g, '')}`;
    const sorted = [...COUNTRY_CODE_OPTIONS].sort((a, b) => b.code.length - a.code.length);
    for (const opt of sorted) {
      if (compact.startsWith(opt.code)) {
        return {
          countryCode: opt.code,
          number: compact.slice(opt.code.length),
        };
      }
    }
    return { countryCode: fallbackCode, number: trimmed.replace(/\D/g, '') };
  }

  return { countryCode: fallbackCode, number: trimmed.replace(/\D/g, '') };
}
