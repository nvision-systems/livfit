// ============================================================================
// LIVfit Schema Types (13 Tables + 7 security_invoker Views)
// Source of truth: supabase/reset_and_recreate.sql
// ============================================================================

import { MEAL_REMINDER_SCHEDULE } from './constants';

export type AppUserRole =
  | 'donor'
  | 'recipient'
  | 'doctor'
  | 'nutritionist'
  | 'client_admin'
  | 'platform_admin';

export const STAFF_ROLES: AppUserRole[] = ['platform_admin', 'client_admin', 'doctor', 'nutritionist'];
export const ADMIN_ROLES: AppUserRole[] = ['platform_admin', 'client_admin'];
export const PATIENT_ROLES: AppUserRole[] = ['donor', 'recipient'];

export interface Organization {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PatientAssignment {
  id: string;
  organization_id: string;
  patient_id: string;
  staff_id: string;
  assigned_by: string | null;
  created_at: string;
}

export type MealType =
  | 'breakfast'
  | 'morning_snack'
  | 'lunch'
  | 'evening_snack'
  | 'dinner';

export type ServingUnit =
  | 'piece'
  | 'bowl'
  | 'glass'
  | 'cup'
  | 'plate'
  | 'tbsp'
  | 'tsp'
  | 'g'
  | 'ml'
  | 'serving';

export type WorkoutCategory =
  | 'upper_body'
  | 'lower_body'
  | 'full_body'
  | 'core'
  | 'cardio'
  | 'mobility'
  | 'breathing';

export type WorkoutIntensity = 'easy' | 'medium' | 'hard';

/** Project guardrail: YouTube Unlisted only. */
export type VideoSourceType = 'youtube';

export type WorkoutLogStatus = 'done' | 'skipped';
export type HelpRequestStatus = 'open' | 'resolved';

export interface Profile {
  id: string;
  organization_id: string | null;
  email: string;
  full_name: string;
  salutation: string | null;
  degree: string | null;
  position: string | null;
  phone: string | null;
  emergency_contact: string | null;
  avatar_url: string | null;
  role: AppUserRole;
  gender: string | null;
  date_of_birth: string | null;
  blood_group: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  surgery_date: string | null;
  paired_user_id: string | null;
  latest_meld_score: number | null;
  weekly_workout_target: number;
  email_alerts_enabled: boolean;
  in_app_alerts_enabled: boolean;
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyTarget {
  id: string;
  user_id: string | null;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
  updated_by: string | null;
  updated_at: string;
}

export interface FoodLibraryItem {
  id: string;
  name: string;
  serving_unit: ServingUnit;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type FoodLibraryInput = Pick<
  FoodLibraryItem,
  | 'name'
  | 'serving_unit'
  | 'calories_kcal'
  | 'protein_g'
  | 'carbs_g'
  | 'fat_g'
  | 'salt_g'
  | 'fluid_ml'
> & { is_active?: boolean };

export interface FoodLog {
  id: string;
  user_id: string;
  plan_id?: string | null;
  food_id: string | null;
  food_name_snapshot: string;
  serving_unit_snapshot: ServingUnit;
  log_date: string;
  meal_type: MealType;
  quantity: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
  created_at: string;
  updated_at: string;
}

export interface DietPlanRecord {
  id: string;
  patient_id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  status: 'active' | 'completed';
  created_by: string | null;
  created_at: string;
}

export interface DietPlanTemplateItem {
  meal_type: MealType;
  food_id: string;
  food_name_snapshot: string;
  serving_unit_snapshot: ServingUnit;
  quantity: number;
}

export interface DietPlanTemplate {
  id: string;
  name: string;
  description: string | null;
  duration_days: number | null;
  items: DietPlanTemplateItem[];
  created_by: string | null;
  created_at: string;
}

export interface MealPlanItem {
  id: string;
  patient_id: string;
  plan_id?: string | null;
  meal_type: MealType;
  food_id: string;
  food_name_snapshot: string;
  serving_unit_snapshot: ServingUnit;
  quantity: number;
  notes: string | null;
  assigned_by: string | null;
  created_at: string;
}

export interface WorkoutVideo {
  id: string;
  title: string;
  description: string | null;
  category: WorkoutCategory;
  intensity: WorkoutIntensity;
  duration_secs: number;
  suitable_from_week: number;
  source_type: VideoSourceType;
  video_url: string;
  thumbnail_url: string | null;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type WorkoutVideoInput = {
  title: string;
  description?: string | null;
  category: WorkoutCategory;
  intensity: WorkoutIntensity;
  duration_secs: number;
  suitable_from_week: number;
  video_url: string;
  thumbnail_url?: string | null;
  is_published?: boolean;
};

export interface WorkoutLogRecord {
  id: string;
  user_id: string;
  video_id: string | null;
  video_title_snapshot: string;
  category_snapshot: WorkoutCategory | null;
  intensity_snapshot: WorkoutIntensity | null;
  duration_secs: number;
  status: WorkoutLogStatus;
  log_date: string;
  completed_at: string;
}

export interface AssignedWorkout {
  id: string;
  patient_id: string;
  video_id: string | null;
  video_title_snapshot: string;
  description?: string | null;
  instructions?: string | null;
  sets_reps?: string | null;
  category_snapshot: WorkoutCategory | null;
  intensity_snapshot: WorkoutIntensity | null;
  duration_secs: number;
  video_url_snapshot: string | null;
  assigned_by: string | null;
  created_at: string;
}

export interface WorkoutPlanTemplateItem {
  title: string;
  description?: string | null;
  instructions?: string | null;
  sets_reps?: string | null;
  category?: WorkoutCategory | null;
  intensity?: WorkoutIntensity | null;
  duration_secs: number;
  video_id?: string | null;
  video_url?: string | null;
}

export interface WorkoutPlanTemplate {
  id: string;
  name: string;
  description: string | null;
  suitable_from_week: number;
  items: WorkoutPlanTemplateItem[];
  created_by: string | null;
  created_at: string;
  updated_at?: string;
}

export interface MeldRecord {
  id: string;
  user_id: string;
  inr: number;
  bilirubin: number;
  creatinine: number;
  sodium: number;
  meld_score: number;
  recorded_at: string;
}

export interface SupportThread {
  id: string;
  user_id: string;
  subject: string | null;
  is_help_request: boolean;
  status: HelpRequestStatus;
  unread_for_staff: number;
  unread_for_user: number;
  last_message_preview: string | null;
  last_message_at: string;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface SupportMessage {
  id: string;
  thread_id: string;
  sender_id: string;
  sender_name?: string | null;
  sender_role?: string | null;
  body: string;
  is_from_staff: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface UserOverview {
  id: string;
  organization_id?: string | null;
  full_name: string;
  email: string;
  role: 'donor' | 'recipient';
  surgery_date: string | null;
  weeks_since_surgery: number | null;
  latest_meld_score: number | null;
  weekly_workout_target: number;
  workouts_this_week: number;
  days_diet_logged_30d: number;
  diet_logged_pct_30d: number;
}

export interface DietDailyTotals {
  user_id: string;
  log_date: string;
  items_logged: number;
  calories_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  salt_g: number;
  fluid_ml: number;
}

export interface DietPeriodTotals {
  user_id: string;
  days_logged: number;
  total_calories_kcal: number;
  avg_calories_kcal: number;
  avg_protein_g: number;
  avg_carbs_g: number;
  avg_fat_g: number;
  avg_salt_g: number;
  avg_fluid_ml: number;
}

export interface DietWeeklyTotals extends DietPeriodTotals {
  week_start: string;
}

export interface DietMonthlyTotals extends DietPeriodTotals {
  month_start: string;
}

export interface WorkoutDailyTotals {
  user_id: string;
  log_date: string;
  completed_count: number;
  total_entries: number;
  total_duration_secs: number;
}

export interface WorkoutWeeklyTotals {
  user_id: string;
  week_start: string;
  active_days: number;
  completed_count: number;
  total_duration_secs: number;
}

export interface WorkoutMonthlyTotals {
  user_id: string;
  month_start: string;
  active_days: number;
  completed_count: number;
  total_duration_secs: number;
}

export function calculateMeldNa(
  inr: number,
  bilirubin: number,
  creatinine: number,
  sodium: number
): number {
  const vInr = Math.max(inr, 1.0);
  const vBili = Math.max(bilirubin, 1.0);
  const vCreat = Math.min(Math.max(creatinine, 1.0), 4.0);
  const vNa = Math.min(Math.max(sodium, 125.0), 137.0);

  let meld = Math.round(
    (0.957 * Math.log(vCreat) + 0.378 * Math.log(vBili) + 1.12 * Math.log(vInr) + 0.643) * 10
  );

  if (meld > 11) {
    meld = Math.round(meld + 1.32 * (137.0 - vNa) - 0.033 * meld * (137.0 - vNa));
  }

  return Math.min(Math.max(meld, 6), 40);
}

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;

  const patterns = [
    /(?:youtube\.com\/watch\?.*v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function parseDurationToSeconds(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return parseInt(trimmed, 10);
  const match = trimmed.match(/^(\d{1,3}):([0-5]\d)$/);
  if (!match) return null;
  return parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/**
 * Formats any Date or ISO string strictly as `dd-MMM-yyyy` (e.g. `26-Dec-2026`).
 * Avoids `dd-MM` vs `MM-dd` ambiguity and locale differences (like `Sept` vs `Sep`).
 */
export function formatDisplayDate(input: Date | string | null | undefined): string {
  if (!input) return '—';
  let date: Date;
  if (typeof input === 'string') {
    const isoDateOnly = input.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoDateOnly) {
      date = new Date(Number(isoDateOnly[1]), Number(isoDateOnly[2]) - 1, Number(isoDateOnly[3]));
    } else {
      date = new Date(input);
    }
  } else {
    date = input;
  }
  if (Number.isNaN(date.getTime())) return '—';
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = SHORT_MONTHS[date.getMonth()];
  const yyyy = date.getFullYear();
  return `${dd}-${mmm}-${yyyy}`;
}

export interface DietPlanProgress {
  currentDay: number;
  totalDays: number | null;
  percent: number | null;
  endDateLabel: string | null;
}

/**
 * Computes `Day X of Y` progress stats for an active diet plan.
 */
export function getDietPlanProgress(
  plan: Pick<DietPlanRecord, 'start_date' | 'end_date'>,
  now: Date = new Date()
): DietPlanProgress {
  const startParts = plan.start_date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const start = startParts
    ? new Date(Number(startParts[1]), Number(startParts[2]) - 1, Number(startParts[3]))
    : new Date(plan.start_date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayMs = 24 * 60 * 60 * 1000;
  const currentDay = Math.max(1, Math.floor((today.getTime() - start.getTime()) / dayMs) + 1);

  if (plan.end_date) {
    const endParts = plan.end_date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const end = endParts
      ? new Date(Number(endParts[1]), Number(endParts[2]) - 1, Number(endParts[3]))
      : new Date(plan.end_date);
    const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / dayMs) + 1);
    const shownDay = Math.min(currentDay, totalDays);
    const percent = Math.min(100, Math.max(0, Math.round((shownDay / totalDays) * 100)));
    return {
      currentDay: shownDay,
      totalDays,
      percent,
      endDateLabel: formatDisplayDate(plan.end_date),
    };
  }

  return { currentDay, totalDays: null, percent: null, endDateLabel: null };
}

/**
 * Formats an active diet plan label with `Day X of Y` (or `Day X · Ongoing`)
 * and `dd-MMM-yyyy` end date.
 */
export function formatDietPlanLabel(
  plan: Pick<DietPlanRecord, 'name' | 'start_date' | 'end_date'>,
  now: Date = new Date()
): string {
  const p = getDietPlanProgress(plan, now);
  if (p.totalDays !== null && p.endDateLabel) {
    return `${plan.name} · Day ${p.currentDay} of ${p.totalDays} · Ends ${p.endDateLabel}`;
  }
  return `${plan.name} · Day ${p.currentDay} · Ongoing`;
}

export interface BlogPostRecord {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  author: string;
  body_md: string;
  reading_minutes: number;
  is_published: boolean;
  published_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at?: string;
}

export interface DailyCheckin {
  id: string;
  user_id: string;
  checkin_date: string;
  weight_kg: number | null;
  temperature_c: number | null;
  symptoms: string[];
  notes: string | null;
  has_red_flag: boolean;
  created_at: string;
  updated_at: string;
}

export interface LocalDietReminder {
  id: string;
  title: string;
  body: string;
  type: 'diet' | 'fluid' | 'alert' | 'workout';
  meal_type?: MealType;
  timeLabel: string;
}

/**
 * Pure client-side local clock workout reminder (zero cron, zero server cost).
 * Emits at most 1 reminder per day after 17:00 local time if no workout is logged
 * today and the weekly goal has not been reached yet.
 */
export function getLocalWorkoutReminders(params: {
  workoutsToday: number;
  workoutsThisWeek: number;
  weeklyWorkoutTarget: number;
  now?: Date;
}): LocalDietReminder[] {
  const now = params.now ?? new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const reminderMinutes = 17 * 60; // 5:00 PM local time
  if (nowMinutes < reminderMinutes) return [];
  if (params.workoutsToday > 0) return [];
  if (params.weeklyWorkoutTarget > 0 && params.workoutsThisWeek >= params.weeklyWorkoutTarget) {
    return [];
  }
  return [
    {
      id: 'local-workout-daily',
      title: 'Workout not logged today',
      body: `You are at ${params.workoutsThisWeek} of ${params.weeklyWorkoutTarget} workouts this week — tap to open Workouts.`,
      type: 'workout',
      timeLabel: '5:00 PM',
    },
  ];
}

function formatReminderClock(hour: number, minute: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 || 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/**
 * Pure client-side local clock reminders (zero cron, zero server cost).
 * Checks today's local time against missing meal slots and salt/fluid thresholds.
 */
export function getLocalDietReminders(params: {
  loggedMealTypes: MealType[];
  saltG: number;
  fluidMl: number;
  saltTargetG: number;
  fluidTargetMl: number;
  now?: Date;
}): LocalDietReminder[] {
  const now = params.now ?? new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const loggedSet = new Set(params.loggedMealTypes);
  const reminders: LocalDietReminder[] = [];

  if (params.saltTargetG > 0) {
    const ratio = params.saltG / params.saltTargetG;
    if (ratio >= 1) {
      reminders.push({
        id: 'local-salt-over',
        title: 'Salt limit exceeded',
        body: `Today's sodium is ${params.saltG.toFixed(1)} / ${params.saltTargetG} g. Avoid added salt for remaining meals.`,
        type: 'alert',
        timeLabel: 'Today',
      });
    } else if (ratio >= 0.8) {
      const left = Math.max(0, params.saltTargetG - params.saltG);
      reminders.push({
        id: 'local-salt-warn',
        title: 'Approaching salt limit',
        body: `You have ${left.toFixed(1)} g of sodium left for today.`,
        type: 'alert',
        timeLabel: 'Today',
      });
    }
  }

  if (params.fluidTargetMl > 0) {
    const ratio = params.fluidMl / params.fluidTargetMl;
    if (ratio >= 1) {
      reminders.push({
        id: 'local-fluid-over',
        title: 'Fluid limit exceeded',
        body: `Today's fluid intake is ${Math.round(params.fluidMl)} / ${params.fluidTargetMl} ml.`,
        type: 'fluid',
        timeLabel: 'Today',
      });
    } else if (ratio >= 0.8) {
      const left = Math.max(0, params.fluidTargetMl - params.fluidMl);
      reminders.push({
        id: 'local-fluid-warn',
        title: 'Approaching fluid limit',
        body: `You have ${Math.round(left)} ml of fluid remaining today.`,
        type: 'fluid',
        timeLabel: 'Today',
      });
    }
  }

  const missedSlots = MEAL_REMINDER_SCHEDULE.filter((slot) => {
    const slotMinutes = slot.hour * 60 + slot.minute;
    return nowMinutes >= slotMinutes && !loggedSet.has(slot.meal_type);
  });

  if (missedSlots.length === 1) {
    const slot = missedSlots[0];
    const timeLabel = formatReminderClock(slot.hour, slot.minute);
    reminders.push({
      id: `local-meal-${slot.meal_type}`,
      title: `${slot.label} not logged yet`,
      body: `Reminder time (${timeLabel}) passed — tap to enter what you ate.`,
      type: 'diet',
      meal_type: slot.meal_type,
      timeLabel,
    });
  } else if (missedSlots.length > 1) {
    const last = missedSlots[missedSlots.length - 1];
    reminders.push({
      id: `local-meals-summary-${missedSlots.map((s) => s.meal_type).join('-')}`,
      title: `${missedSlots.length} meals not logged today`,
      body: `${missedSlots.map((s) => s.label).join(', ')} — tap to catch up.`,
      type: 'diet',
      timeLabel: formatReminderClock(last.hour, last.minute),
    });
  }

  return reminders;
}
