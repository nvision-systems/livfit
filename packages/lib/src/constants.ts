// ============================================================================
// LIVfit — Production Shared Constants
// Safe for production bundles (zero mock/dev data).
// ============================================================================

import type { MealType, ServingUnit, WorkoutCategory, WorkoutIntensity } from './schema.types';

export const SYSTEM_ROLES = {
  platform_admin: { id: 'platform_admin', name: 'Platform Admin', color: 'slate', description: 'System-wide oversight across all organizations' },
  client_admin: { id: 'client_admin', name: 'Client Admin', color: 'slate', description: 'Manages staff invites, assignments, and own organization' },
  doctor: { id: 'doctor', name: 'Doctor', color: 'navy', description: 'Monitors assigned patients, MELD-Na, and clinical progress' },
  nutritionist: { id: 'nutritionist', name: 'Nutritionist', color: 'olive', description: 'Manages food library, meal plans, and daily targets' },
  donor: { id: 'donor', name: 'Donor', color: 'teal', description: 'Living liver donor tracking recovery and nutrition' },
  recipient: { id: 'recipient', name: 'Recipient', color: 'emerald', description: 'Liver transplant recipient tracking recovery and nutrition' },
} as const;

export const ROLE_REGISTRY = Object.values(SYSTEM_ROLES);

export const ROLE_LABELS: Record<string, string> = {
  platform_admin: 'Platform Admin',
  client_admin: 'Client Admin',
  doctor: 'Doctor',
  nutritionist: 'Nutritionist',
  donor: 'Donor',
  recipient: 'Recipient',
};

export const ROLE_MESSAGE_COLORS: Record<string, { bg: string; border: string; badgeBg: string; text: string }> = {
  doctor: { bg: '#DBEAFE', border: '#1E3A5F', badgeBg: '#1E3A5F', text: '#1E3A5F' },
  nutritionist: { bg: '#ECFCCB', border: '#4D5E26', badgeBg: '#4D5E26', text: '#4D5E26' },
  client_admin: { bg: '#E2E8F0', border: '#1F2937', badgeBg: '#1F2937', text: '#1F2937' },
  platform_admin: { bg: '#E2E8F0', border: '#1F2937', badgeBg: '#1F2937', text: '#1F2937' },
  recipient: { bg: '#D1FAE5', border: '#0B4F33', badgeBg: '#0B4F33', text: '#0B4F33' },
  donor: { bg: '#EDE9FE', border: '#5B21B6', badgeBg: '#5B21B6', text: '#5B21B6' },
};

export const MEAL_TYPE_OPTIONS: { value: MealType; label: string }[] = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'morning_snack', label: 'Morning snack' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'evening_snack', label: 'Evening snack' },
  { value: 'dinner', label: 'Dinner' },
];

export const SERVING_UNIT_OPTIONS: { value: ServingUnit; label: string }[] = [
  { value: 'piece', label: 'Piece' },
  { value: 'bowl', label: 'Bowl' },
  { value: 'glass', label: 'Glass' },
  { value: 'cup', label: 'Cup' },
  { value: 'plate', label: 'Plate' },
  { value: 'tbsp', label: 'Tbsp' },
  { value: 'tsp', label: 'Tsp' },
  { value: 'g', label: 'Grams (g)' },
  { value: 'ml', label: 'Milliliters (ml)' },
  { value: 'serving', label: 'Serving' },
];

export const WORKOUT_CATEGORY_OPTIONS: { value: WorkoutCategory; label: string }[] = [
  { value: 'upper_body', label: 'Upper body' },
  { value: 'lower_body', label: 'Lower body' },
  { value: 'full_body', label: 'Full body' },
  { value: 'core', label: 'Core' },
  { value: 'cardio', label: 'Cardio' },
  { value: 'mobility', label: 'Mobility' },
  { value: 'breathing', label: 'Breathing' },
];

export const WORKOUT_INTENSITY_OPTIONS: { value: WorkoutIntensity; label: string }[] = [
  { value: 'easy', label: 'Easy' },
  { value: 'medium', label: 'Medium' },
  { value: 'hard', label: 'Hard' },
];

export const DEFAULT_DAILY_TARGET = {
  calories_kcal: 2200,
  protein_g: 90,
  carbs_g: 280,
  fat_g: 70,
  salt_g: 5,
  fluid_ml: 2000,
};

export const MEAL_REMINDER_SCHEDULE: { meal_type: MealType; label: string; hour: number; minute: number }[] = [
  { meal_type: 'breakfast', label: 'Breakfast', hour: 8, minute: 0 },
  { meal_type: 'morning_snack', label: 'Morning snack', hour: 10, minute: 30 },
  { meal_type: 'lunch', label: 'Lunch', hour: 13, minute: 0 },
  { meal_type: 'evening_snack', label: 'Evening snack', hour: 16, minute: 30 },
  { meal_type: 'dinner', label: 'Dinner', hour: 20, minute: 0 },
];

export const GENDER_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
] as const;

export const BLOOD_GROUP_OPTIONS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

export const SYMPTOM_OPTIONS = [
  { value: 'fever', label: 'Fever', redFlag: true },
  { value: 'swelling', label: 'Swelling / edema', redFlag: true },
  { value: 'jaundice', label: 'Yellowing (jaundice)', redFlag: true },
  { value: 'low_urine', label: 'Low urine output', redFlag: true },
  { value: 'confusion', label: 'Confusion', redFlag: true },
  { value: 'fatigue', label: 'Fatigue', redFlag: false },
] as const;

export type SymptomKey = (typeof SYMPTOM_OPTIONS)[number]['value'];

export const RED_FLAG_SYMPTOMS: ReadonlySet<string> = new Set(
  SYMPTOM_OPTIONS.filter((s) => s.redFlag).map((s) => s.value)
);

export const SALUTATION_OPTIONS = ['Dr.', 'Mr.', 'Ms.', 'Mrs.', 'Prof.'] as const;

export function formatStaffDisplayName(
  fullName: string | null | undefined,
  salutation?: string | null
): string {
  const name = (fullName ?? '').trim();
  const sal = (salutation ?? '').trim();
  if (!sal || !name) return name;
  if (name.toLowerCase().startsWith(sal.toLowerCase())) return name;
  return `${sal} ${name}`;
}

export function calculateBmi(heightCm: number | null | undefined, weightKg: number | null | undefined): number | null {
  if (!heightCm || !weightKg || heightCm <= 0 || weightKg <= 0) return null;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

export function calculateAge(dateOfBirth: string | null | undefined): number | null {
  if (!dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return null;
  const [y, m, d] = dateOfBirth.split('-').map(Number);
  const today = new Date();
  let age = today.getFullYear() - y;
  const monthDiff = today.getMonth() + 1 - m;
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < d)) {
    age -= 1;
  }
  return age >= 0 && age < 130 ? age : null;
}
