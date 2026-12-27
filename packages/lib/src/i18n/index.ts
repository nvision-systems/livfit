// ============================================================================
// LIVfit — Shared Zero-Dependency i18n (English + Tamil)
// Single source of truth for Next.js Web & Expo Mobile (0 Supabase egress).
// ============================================================================

export type Locale = 'en' | 'ta';

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_STORAGE_KEY = 'livfit_locale';

export const LOCALE_OPTIONS: readonly { value: Locale; label: string; nativeLabel: string }[] = [
  { value: 'en', label: 'English', nativeLabel: 'English' },
  { value: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
] as const;

export const EN_DICT = {
  // Navigation
  'nav.home': 'Home',
  'nav.diet': 'Diet',
  'nav.workouts': 'Workouts',
  'nav.messages': 'Messages',
  'nav.profile': 'Profile',
  'nav.settings': 'Settings',
  'nav.notifications': 'Notifications',

  // Common actions
  'common.save': 'Save',
  'common.saved': 'Saved',
  'common.cancel': 'Cancel',
  'common.done': 'Done',
  'common.skip': 'Skip',
  'common.undo': 'Undo',
  'common.signIn': 'Sign in',
  'common.signUp': 'Sign up',
  'common.signOut': 'Sign out',
  'common.language': 'Language',
  'common.seeAll': 'See All',

  // Meal slots
  'meals.breakfast': 'Breakfast',
  'meals.morning_snack': 'Morning snack',
  'meals.lunch': 'Lunch',
  'meals.evening_snack': 'Evening snack',
  'meals.dinner': 'Dinner',

  // Nutrition metrics
  'metrics.calories': 'Calories',
  'metrics.protein': 'Protein',
  'metrics.salt': 'Salt limit',
  'metrics.fluid': 'Hydration',

  // Daily check-in symptoms
  'checkin.title': 'Daily check-in',
  'checkin.saved': 'Saved today',
  'checkin.save': 'Save check-in',
  'symptoms.fever': 'Fever',
  'symptoms.swelling': 'Swelling / edema',
  'symptoms.jaundice': 'Yellowing (jaundice)',
  'symptoms.low_urine': 'Low urine output',
  'symptoms.confusion': 'Confusion',
  'symptoms.fatigue': 'Fatigue',

  // Profile sections
  'profile.title': 'Profile & settings',
  'profile.account': 'Account & vitals',
  'profile.meld': 'MELD-Na Calculator',
  'profile.preferences': 'Preferences',
  'profile.support': 'Support & Contact',
} as const;

export type I18nKey = keyof typeof EN_DICT;

export const TA_DICT: Record<I18nKey, string> = {
  // Navigation
  'nav.home': 'முகப்பு',
  'nav.diet': 'உணவு',
  'nav.workouts': 'பயிற்சி',
  'nav.messages': 'செய்திகள்',
  'nav.profile': 'சுயவிவரம்',
  'nav.settings': 'அமைப்புகள்',
  'nav.notifications': 'அறிவிப்புகள்',

  // Common actions
  'common.save': 'சேமி',
  'common.saved': 'சேமிக்கப்பட்டது',
  'common.cancel': 'ரத்து',
  'common.done': 'முடிந்தது',
  'common.skip': 'தவிர்',
  'common.undo': 'மீட்டெடு',
  'common.signIn': 'உள்நுழைக',
  'common.signUp': 'பதிவு செய்க',
  'common.signOut': 'வெளியேறு',
  'common.language': 'மொழி',
  'common.seeAll': 'அனைத்தும்',

  // Meal slots
  'meals.breakfast': 'காலை உணவு',
  'meals.morning_snack': 'காலை சிற்றுண்டி',
  'meals.lunch': 'மதிய உணவு',
  'meals.evening_snack': 'மாலை சிற்றுண்டி',
  'meals.dinner': 'இரவு உணவு',

  // Nutrition metrics
  'metrics.calories': 'கலோரிகள்',
  'metrics.protein': 'புரதம்',
  'metrics.salt': 'உப்பு அளவு',
  'metrics.fluid': 'நீர் அளவு',

  // Daily check-in symptoms
  'checkin.title': 'தினசரி உடல்நிலை',
  'checkin.saved': 'இன்று சேமிக்கப்பட்டது',
  'checkin.save': 'சேமிக்கவும்',
  'symptoms.fever': 'காய்ச்சல்',
  'symptoms.swelling': 'வீக்கம்',
  'symptoms.jaundice': 'மஞ்சள் காமாலை',
  'symptoms.low_urine': 'குறைந்த சிறுநீர்',
  'symptoms.confusion': 'குழப்பம்',
  'symptoms.fatigue': 'சோர்வு',

  // Profile sections
  'profile.title': 'சுயவிவரம் & அமைப்புகள்',
  'profile.account': 'கணக்கு & விவரங்கள்',
  'profile.meld': 'MELD-Na கணிப்பான்',
  'profile.preferences': 'விருப்பங்கள்',
  'profile.support': 'உதவி & தொடர்பு',
};

const DICTS: Record<Locale, Record<I18nKey, string>> = {
  en: EN_DICT,
  ta: TA_DICT,
};

export function isLocale(value: string | null | undefined): value is Locale {
  return value === 'en' || value === 'ta';
}

export function t(key: I18nKey, locale: Locale = DEFAULT_LOCALE): string {
  return DICTS[locale]?.[key] ?? EN_DICT[key];
}
