export type PatientRole = 'recipient' | 'donor';

export const ROLE_PALETTES = {
  recipient: {
    primary: '#0B4F33',
    primaryForeground: '#FFFFFF',
    secondary: '#E6EEE9',
    secondaryForeground: '#0B4F33',
    border: '#D6E2DC',
    input: '#CFDCD5',
    muted: '#EFF4F1',
    mutedForeground: '#5C7066',
  },
  donor: {
    primary: '#5B21B6',
    primaryForeground: '#FFFFFF',
    secondary: '#EDE9FE',
    secondaryForeground: '#5B21B6',
    border: '#DDD6FE',
    input: '#D1C4FA',
    muted: '#F3F0FF',
    mutedForeground: '#64548C',
  },
} as const;

export const NEUTRALS = {
  background: '#FFFFFF',
  card: '#FFFFFF',
  foreground: '#0F172A',
  destructive: '#BE123C',
  destructiveForeground: '#FFFFFF',
  success: '#15803D',
  successBg: '#ECFDF5',
  successBorder: '#A7F3D0',
  warning: '#B45309',
  warningBg: '#FFFBEB',
  warningBorder: '#FDE68A',
  danger: '#BE123C',
  dangerBg: '#FFF1F2',
  dangerBorder: '#FECDD3',
  fluid: '#0369A1',
  fluidBg: '#F0F9FF',
  fluidBorder: '#BAE6FD',
} as const;
