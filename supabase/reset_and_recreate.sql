-- ============================================================================
-- LIVfit — SINGLE AUTHORITATIVE RESET & RECREATE SCRIPT
-- ============================================================================
-- Drops all LIVfit objects in `public` (preserving `auth.users`) and recreates
-- the entire schema cleanly in one shot:
--   • Multi-Tenant RBAC: organizations, patient_assignments, profiles
--     Roles: platform_admin | client_admin | doctor | nutritionist | donor | recipient
--   • Nutrition: daily_targets (default + per-user), food_library, food_logs
--     (5 meal slots, kcal/protein/carbs/fat/salt_g/fluid_ml)
--   • Workouts: workout_videos (YouTube Unlisted only, suitable_from_week),
--     workout_logs
--   • Clinical: meld_records + deterministic UNOS calculate_meld_na()
--   • Support: support_threads + support_messages (Realtime; merged Help Requests)
--   • System: notifications (Realtime), audit_logs
--   • 7 security_invoker aggregation views
--   • Zero-recursion SECURITY DEFINER RLS helpers & tenant-scoped policies
--   • Starter seed data + auth.users -> profiles backfill
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Drop auth trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

-- 2. Drop views
DROP VIEW IF EXISTS public.v_user_overview CASCADE;
DROP VIEW IF EXISTS public.v_workout_monthly_totals CASCADE;
DROP VIEW IF EXISTS public.v_workout_weekly_totals CASCADE;
DROP VIEW IF EXISTS public.v_workout_daily_totals CASCADE;
DROP VIEW IF EXISTS public.v_diet_monthly_totals CASCADE;
DROP VIEW IF EXISTS public.v_diet_weekly_totals CASCADE;
DROP VIEW IF EXISTS public.v_diet_daily_totals CASCADE;

-- 3. Drop tables (current + legacy)
DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.support_messages CASCADE;
DROP TABLE IF EXISTS public.support_threads CASCADE;
DROP TABLE IF EXISTS public.meld_records CASCADE;
DROP TABLE IF EXISTS public.workout_plan_templates CASCADE;
DROP TABLE IF EXISTS public.assigned_workouts CASCADE;
DROP TABLE IF EXISTS public.workout_logs CASCADE;
DROP TABLE IF EXISTS public.workout_videos CASCADE;
DROP TABLE IF EXISTS public.diet_plan_templates CASCADE;
DROP TABLE IF EXISTS public.meal_plan_items CASCADE;
DROP TABLE IF EXISTS public.diet_plans CASCADE;
DROP TABLE IF EXISTS public.food_logs CASCADE;
DROP TABLE IF EXISTS public.food_library CASCADE;
DROP TABLE IF EXISTS public.daily_targets CASCADE;
DROP TABLE IF EXISTS public.patient_assignments CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP TABLE IF EXISTS public.organizations CASCADE;
-- Legacy tables cleanup (if ever present)
DROP TABLE IF EXISTS public.user_preferences CASCADE;
DROP TABLE IF EXISTS public.blog_posts CASCADE;
DROP TABLE IF EXISTS public.diet_logs CASCADE;
DROP TABLE IF EXISTS public.diet_meals CASCADE;
DROP TABLE IF EXISTS public.diet_plans CASCADE;
DROP TABLE IF EXISTS public.workout_exercises CASCADE;
DROP TABLE IF EXISTS public.workout_plans CASCADE;
DROP TABLE IF EXISTS public.patients CASCADE;

-- 4. Drop functions
DROP FUNCTION IF EXISTS public.prevent_role_escalation() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
DROP FUNCTION IF EXISTS public.can_view_patient(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.is_staff() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.is_client_admin() CASCADE;
DROP FUNCTION IF EXISTS public.is_platform_admin() CASCADE;
DROP FUNCTION IF EXISTS public.current_org_id() CASCADE;
DROP FUNCTION IF EXISTS public.current_user_role() CASCADE;
DROP FUNCTION IF EXISTS public.update_thread_on_message() CASCADE;
DROP FUNCTION IF EXISTS public.update_profile_latest_meld() CASCADE;
DROP FUNCTION IF EXISTS public.sync_meld_score() CASCADE;
DROP FUNCTION IF EXISTS public.calculate_meld_na(NUMERIC, NUMERIC, NUMERIC, NUMERIC) CASCADE;
DROP FUNCTION IF EXISTS public.compute_workout_log_snapshot() CASCADE;
DROP FUNCTION IF EXISTS public.compute_food_log_snapshot() CASCADE;
DROP FUNCTION IF EXISTS public.set_updated_at() CASCADE;

-- 5. Drop enums
DROP TYPE IF EXISTS public.help_request_status CASCADE;
DROP TYPE IF EXISTS public.workout_log_status CASCADE;
DROP TYPE IF EXISTS public.video_source_type CASCADE;
DROP TYPE IF EXISTS public.workout_intensity CASCADE;
DROP TYPE IF EXISTS public.workout_category CASCADE;
DROP TYPE IF EXISTS public.serving_unit CASCADE;
DROP TYPE IF EXISTS public.meal_type CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- ============================================================================
-- 6. Enums
-- ============================================================================
CREATE TYPE public.user_role AS ENUM (
  'donor',
  'recipient',
  'doctor',
  'nutritionist',
  'client_admin',
  'platform_admin'
);

CREATE TYPE public.meal_type AS ENUM (
  'breakfast',
  'morning_snack',
  'lunch',
  'evening_snack',
  'dinner'
);

CREATE TYPE public.serving_unit AS ENUM (
  'piece', 'bowl', 'glass', 'cup', 'plate', 'tbsp', 'tsp', 'g', 'ml', 'serving'
);

CREATE TYPE public.workout_category AS ENUM (
  'upper_body', 'lower_body', 'full_body', 'core', 'cardio', 'mobility', 'breathing'
);

CREATE TYPE public.workout_intensity AS ENUM ('easy', 'medium', 'hard');

-- YouTube Unlisted only (no file upload / storage hosting)
CREATE TYPE public.video_source_type AS ENUM ('youtube');

CREATE TYPE public.workout_log_status AS ENUM ('done', 'skipped');
CREATE TYPE public.help_request_status AS ENUM ('open', 'resolved');

-- Utility trigger
CREATE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ============================================================================
-- 7. Tables
-- ============================================================================

-- 7.1 Organizations (Multi-Tenant Clients)
CREATE TABLE public.organizations (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL,
  slug       TEXT UNIQUE NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.2 Profiles
CREATE TABLE public.profiles (
  id                    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id       UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  email                 TEXT UNIQUE NOT NULL,
  full_name             TEXT NOT NULL DEFAULT '',
  salutation            TEXT,
  degree                TEXT,
  position              TEXT,
  phone                 TEXT,
  emergency_contact     TEXT,
  avatar_url            TEXT,
  role                  public.user_role NOT NULL DEFAULT 'recipient',
  gender                TEXT CHECK (gender IS NULL OR gender IN ('male', 'female', 'other', 'prefer_not_to_say')),
  date_of_birth         DATE,
  blood_group           TEXT,
  height_cm             NUMERIC(5,1) CHECK (height_cm IS NULL OR height_cm > 0),
  weight_kg             NUMERIC(5,1) CHECK (weight_kg IS NULL OR weight_kg > 0),
  surgery_date          DATE,
  paired_user_id        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  latest_meld_score     INTEGER CHECK (latest_meld_score IS NULL OR latest_meld_score BETWEEN 6 AND 40),
  weekly_workout_target INTEGER NOT NULL DEFAULT 5 CHECK (weekly_workout_target BETWEEN 1 AND 14),
  email_alerts_enabled  BOOLEAN NOT NULL DEFAULT true,
  in_app_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
  onboarding_completed  BOOLEAN NOT NULL DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_profiles_org_role ON public.profiles (organization_id, role);
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.3 Patient Assignments (doctor/nutritionist -> assigned patients only)
CREATE TABLE public.patient_assignments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  patient_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  staff_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (patient_id, staff_id)
);
CREATE INDEX idx_patient_assignments_staff ON public.patient_assignments (staff_id, organization_id);
CREATE INDEX idx_patient_assignments_patient ON public.patient_assignments (patient_id);

-- 7.4 Daily Targets (global default row has user_id IS NULL)
CREATE TABLE public.daily_targets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  calories_kcal INTEGER NOT NULL DEFAULT 2200 CHECK (calories_kcal > 0),
  protein_g     NUMERIC(6,1) NOT NULL DEFAULT 90 CHECK (protein_g >= 0),
  carbs_g       NUMERIC(6,1) NOT NULL DEFAULT 280 CHECK (carbs_g >= 0),
  fat_g         NUMERIC(6,1) NOT NULL DEFAULT 70 CHECK (fat_g >= 0),
  salt_g        NUMERIC(5,2) NOT NULL DEFAULT 5 CHECK (salt_g >= 0),
  fluid_ml      INTEGER NOT NULL DEFAULT 2000 CHECK (fluid_ml >= 0),
  updated_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX idx_daily_targets_global_default
  ON public.daily_targets ((user_id IS NULL)) WHERE user_id IS NULL;
CREATE TRIGGER trg_daily_targets_updated_at
  BEFORE UPDATE ON public.daily_targets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.5 Food Library (per single serving unit)
CREATE TABLE public.food_library (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  serving_unit  public.serving_unit NOT NULL DEFAULT 'piece',
  calories_kcal NUMERIC(7,2) NOT NULL CHECK (calories_kcal >= 0),
  protein_g     NUMERIC(6,2) NOT NULL CHECK (protein_g >= 0),
  carbs_g       NUMERIC(6,2) NOT NULL CHECK (carbs_g >= 0),
  fat_g         NUMERIC(6,2) NOT NULL CHECK (fat_g >= 0),
  salt_g        NUMERIC(6,2) NOT NULL CHECK (salt_g >= 0),
  fluid_ml      NUMERIC(7,2) NOT NULL CHECK (fluid_ml >= 0),
  is_active     BOOLEAN NOT NULL DEFAULT true,
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_food_library_name ON public.food_library (LOWER(name));
CREATE TRIGGER trg_food_library_updated_at
  BEFORE UPDATE ON public.food_library
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.6 Food Logs (5 meal slots + snapshot nutrition totals)
CREATE TABLE public.food_logs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  food_id               UUID REFERENCES public.food_library(id) ON DELETE SET NULL,
  food_name_snapshot    TEXT NOT NULL,
  serving_unit_snapshot public.serving_unit NOT NULL DEFAULT 'piece',
  log_date              DATE NOT NULL DEFAULT CURRENT_DATE,
  meal_type             public.meal_type NOT NULL,
  quantity              NUMERIC(6,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  calories_kcal         NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (calories_kcal >= 0),
  protein_g             NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (protein_g >= 0),
  carbs_g               NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (carbs_g >= 0),
  fat_g                 NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (fat_g >= 0),
  salt_g                NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (salt_g >= 0),
  fluid_ml              NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (fluid_ml >= 0),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_food_logs_user_date ON public.food_logs (user_id, log_date DESC, meal_type);
CREATE TRIGGER trg_food_logs_updated_at
  BEFORE UPDATE ON public.food_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE FUNCTION public.compute_food_log_snapshot()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_food public.food_library%ROWTYPE;
BEGIN
  IF NEW.food_id IS NOT NULL THEN
    SELECT * INTO v_food FROM public.food_library WHERE id = NEW.food_id;
    IF FOUND THEN
      NEW.food_name_snapshot    := v_food.name;
      NEW.serving_unit_snapshot := v_food.serving_unit;
      NEW.calories_kcal         := ROUND(v_food.calories_kcal * NEW.quantity, 2);
      NEW.protein_g             := ROUND(v_food.protein_g     * NEW.quantity, 2);
      NEW.carbs_g               := ROUND(v_food.carbs_g       * NEW.quantity, 2);
      NEW.fat_g                 := ROUND(v_food.fat_g         * NEW.quantity, 2);
      NEW.salt_g                := ROUND(v_food.salt_g        * NEW.quantity, 2);
      NEW.fluid_ml              := ROUND(v_food.fluid_ml      * NEW.quantity, 2);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_food_logs_snapshot
  BEFORE INSERT OR UPDATE OF food_id, quantity ON public.food_logs
  FOR EACH ROW EXECUTE FUNCTION public.compute_food_log_snapshot();

-- 7.7 Workout Videos (YouTube Unlisted only)
CREATE TABLE public.workout_videos (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title              TEXT NOT NULL,
  description        TEXT,
  category           public.workout_category NOT NULL,
  intensity          public.workout_intensity NOT NULL,
  duration_secs      INTEGER NOT NULL CHECK (duration_secs > 0),
  suitable_from_week INTEGER NOT NULL DEFAULT 0 CHECK (suitable_from_week >= 0),
  source_type        public.video_source_type NOT NULL DEFAULT 'youtube',
  video_url          TEXT NOT NULL,
  thumbnail_url      TEXT,
  is_published       BOOLEAN NOT NULL DEFAULT true,
  created_by         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_workout_videos_filters
  ON public.workout_videos (is_published, category, intensity, suitable_from_week);
CREATE TRIGGER trg_workout_videos_updated_at
  BEFORE UPDATE ON public.workout_videos
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.8 Workout Logs
CREATE TABLE public.workout_logs (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id             UUID REFERENCES public.workout_videos(id) ON DELETE SET NULL,
  video_title_snapshot TEXT NOT NULL,
  category_snapshot    public.workout_category,
  intensity_snapshot   public.workout_intensity,
  duration_secs        INTEGER NOT NULL DEFAULT 0 CHECK (duration_secs >= 0),
  status               public.workout_log_status NOT NULL DEFAULT 'done',
  log_date             DATE NOT NULL DEFAULT CURRENT_DATE,
  completed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_workout_logs_user_date ON public.workout_logs (user_id, log_date DESC);

CREATE FUNCTION public.compute_workout_log_snapshot()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_video public.workout_videos%ROWTYPE;
BEGIN
  IF NEW.video_id IS NOT NULL THEN
    SELECT * INTO v_video FROM public.workout_videos WHERE id = NEW.video_id;
    IF FOUND THEN
      NEW.video_title_snapshot := v_video.title;
      NEW.category_snapshot    := v_video.category;
      NEW.intensity_snapshot   := v_video.intensity;
      IF COALESCE(NEW.duration_secs, 0) = 0 THEN
        NEW.duration_secs := v_video.duration_secs;
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_workout_logs_snapshot
  BEFORE INSERT OR UPDATE OF video_id ON public.workout_logs
  FOR EACH ROW EXECUTE FUNCTION public.compute_workout_log_snapshot();

-- 7.8b Assigned Workout Routine (Optional Staff -> Patient; snapshots for low egress)
CREATE TABLE public.assigned_workouts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id            UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  video_id              UUID REFERENCES public.workout_videos(id) ON DELETE SET NULL,
  video_title_snapshot  TEXT NOT NULL,
  description           TEXT,
  instructions          TEXT,
  sets_reps             TEXT,
  category_snapshot     public.workout_category,
  intensity_snapshot    public.workout_intensity,
  duration_secs         INTEGER NOT NULL DEFAULT 0 CHECK (duration_secs >= 0),
  video_url_snapshot    TEXT,
  assigned_by           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_assigned_workouts_patient ON public.assigned_workouts (patient_id, created_at DESC);

-- 7.8c Reusable Workout Plan Templates (single-row JSONB items for low egress)
CREATE TABLE public.workout_plan_templates (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name               TEXT NOT NULL,
  description        TEXT,
  suitable_from_week INTEGER NOT NULL DEFAULT 0 CHECK (suitable_from_week >= 0),
  items              JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TRIGGER trg_workout_plan_templates_updated_at
  BEFORE UPDATE ON public.workout_plan_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7.9 Deterministic UNOS MELD-Na + MELD Records
CREATE FUNCTION public.calculate_meld_na(
  p_inr NUMERIC, p_bilirubin NUMERIC, p_creatinine NUMERIC, p_sodium NUMERIC
)
RETURNS INTEGER LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  v_inr   DOUBLE PRECISION := GREATEST(p_inr::DOUBLE PRECISION, 1.0);
  v_bili  DOUBLE PRECISION := GREATEST(p_bilirubin::DOUBLE PRECISION, 1.0);
  v_creat DOUBLE PRECISION := LEAST(GREATEST(p_creatinine::DOUBLE PRECISION, 1.0), 4.0);
  v_na    DOUBLE PRECISION := LEAST(GREATEST(p_sodium::DOUBLE PRECISION, 125.0), 137.0);
  v_meld  DOUBLE PRECISION;
BEGIN
  v_meld := ROUND((0.957 * LN(v_creat) + 0.378 * LN(v_bili) + 1.120 * LN(v_inr) + 0.643) * 10);
  IF v_meld > 11 THEN
    v_meld := ROUND(v_meld + 1.32 * (137.0 - v_na) - (0.033 * v_meld * (137.0 - v_na)));
  END IF;
  RETURN LEAST(GREATEST(v_meld::INTEGER, 6), 40);
END;
$$;

CREATE TABLE public.meld_records (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  inr         NUMERIC(5,2) NOT NULL CHECK (inr > 0),
  bilirubin   NUMERIC(6,2) NOT NULL CHECK (bilirubin > 0),
  creatinine  NUMERIC(5,2) NOT NULL CHECK (creatinine > 0),
  sodium      NUMERIC(5,1) NOT NULL CHECK (sodium BETWEEN 100 AND 160),
  meld_score  INTEGER NOT NULL CHECK (meld_score BETWEEN 6 AND 40),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_meld_records_user_date ON public.meld_records (user_id, recorded_at DESC);

CREATE FUNCTION public.sync_meld_score()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.meld_score := public.calculate_meld_na(NEW.inr, NEW.bilirubin, NEW.creatinine, NEW.sodium);
  RETURN NEW;
END;
$$;
CREATE FUNCTION public.update_profile_latest_meld()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.profiles SET latest_meld_score = NEW.meld_score WHERE id = NEW.user_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_meld_compute
  BEFORE INSERT OR UPDATE OF inr, bilirubin, creatinine, sodium ON public.meld_records
  FOR EACH ROW EXECUTE FUNCTION public.sync_meld_score();
CREATE TRIGGER trg_meld_sync_profile
  AFTER INSERT ON public.meld_records
  FOR EACH ROW EXECUTE FUNCTION public.update_profile_latest_meld();

-- 7.10 Support Threads & Messages (Merged Inbox + Help Requests)
CREATE TABLE public.support_threads (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject              TEXT,
  is_help_request      BOOLEAN NOT NULL DEFAULT false,
  status               public.help_request_status NOT NULL DEFAULT 'open',
  unread_for_staff     INTEGER NOT NULL DEFAULT 0 CHECK (unread_for_staff >= 0),
  unread_for_user      INTEGER NOT NULL DEFAULT 0 CHECK (unread_for_user >= 0),
  last_message_preview TEXT,
  last_message_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_by          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at          TIMESTAMPTZ,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_support_threads_status_date
  ON public.support_threads (is_help_request, status, last_message_at DESC);

CREATE TABLE public.support_messages (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id     UUID NOT NULL REFERENCES public.support_threads(id) ON DELETE CASCADE,
  sender_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_name   TEXT,
  sender_role   TEXT,
  body          TEXT NOT NULL CHECK (char_length(trim(body)) > 0),
  is_from_staff BOOLEAN NOT NULL DEFAULT false,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_support_messages_thread_date ON public.support_messages (thread_id, created_at ASC);

CREATE FUNCTION public.update_thread_on_message()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.support_threads SET
    last_message_preview = LEFT(NEW.body, 140),
    last_message_at      = NEW.created_at,
    unread_for_staff     = CASE WHEN NEW.is_from_staff THEN unread_for_staff ELSE unread_for_staff + 1 END,
    unread_for_user      = CASE WHEN NEW.is_from_staff THEN unread_for_user + 1 ELSE unread_for_user END
  WHERE id = NEW.thread_id;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_support_message_thread_sync
  AFTER INSERT ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.update_thread_on_message();

-- 7.11 Notifications & Audit Logs
CREATE TABLE public.notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  type       TEXT NOT NULL DEFAULT 'general',
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE public.audit_logs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- 7.12 Diet Plans & Assigned Meal Plan Items (Optional Nutritionist -> Patient Templates)
CREATE TABLE public.diet_plans (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  start_date  DATE NOT NULL DEFAULT CURRENT_DATE,
  end_date    DATE,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
  created_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_diet_plans_patient ON public.diet_plans (patient_id, status, start_date DESC);

ALTER TABLE public.food_logs
  ADD COLUMN IF NOT EXISTS plan_id UUID REFERENCES public.diet_plans(id) ON DELETE SET NULL;

CREATE TABLE public.meal_plan_items (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id            UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id               UUID REFERENCES public.diet_plans(id) ON DELETE SET NULL,
  meal_type             public.meal_type NOT NULL,
  food_id               UUID NOT NULL REFERENCES public.food_library(id) ON DELETE CASCADE,
  food_name_snapshot    TEXT NOT NULL,
  serving_unit_snapshot public.serving_unit NOT NULL,
  quantity              NUMERIC(6,2) NOT NULL DEFAULT 1 CHECK (quantity > 0),
  notes                 TEXT,
  assigned_by           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_meal_plan_items_patient ON public.meal_plan_items (patient_id, meal_type);

-- 7.13 Reusable Diet Plan Templates (single-row JSONB items for low egress)
CREATE TABLE public.diet_plan_templates (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  description   TEXT,
  duration_days INTEGER CHECK (duration_days IS NULL OR duration_days > 0),
  items         JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 8. SECURITY DEFINER RBAC Helpers (Zero Recursion)
-- ============================================================================
CREATE FUNCTION public.current_user_role()
RETURNS public.user_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE FUNCTION public.current_org_id()
RETURNS UUID LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organization_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(public.current_user_role() = 'platform_admin', false);
$$;

CREATE FUNCTION public.is_client_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(public.current_user_role() = 'client_admin', false);
$$;

CREATE FUNCTION public.is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_platform_admin() OR public.is_client_admin();
$$;

CREATE FUNCTION public.is_staff()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE(
    public.current_user_role() IN ('platform_admin', 'client_admin', 'doctor', 'nutritionist'),
    false
  );
$$;

CREATE FUNCTION public.can_view_patient(p_patient_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT
    p_patient_id = auth.uid()
    OR public.is_platform_admin()
    OR (
      public.is_client_admin()
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = p_patient_id
          AND p.organization_id IS NOT NULL
          AND p.organization_id = public.current_org_id()
      )
    )
    OR (
      public.current_user_role() IN ('doctor', 'nutritionist')
      AND EXISTS (
        SELECT 1 FROM public.patient_assignments pa
        WHERE pa.patient_id = p_patient_id
          AND pa.staff_id = auth.uid()
      )
    );
$$;

-- Auto-create profile on auth.users signup (defaults to first active org for single-clinic mode)
CREATE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_org_id UUID;
BEGIN
  SELECT id INTO v_org_id
  FROM public.organizations
  WHERE is_active = true
    AND (
      NULLIF(TRIM(NEW.raw_user_meta_data->>'org_slug'), '') IS NULL
      OR slug = LOWER(TRIM(NEW.raw_user_meta_data->>'org_slug'))
    )
  ORDER BY created_at ASC
  LIMIT 1;

  INSERT INTO public.profiles (id, organization_id, email, full_name, phone, emergency_contact, role)
  VALUES (
    NEW.id,
    v_org_id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'phone'), ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'emergency_contact'), ''),
    CASE
      WHEN NEW.raw_user_meta_data->>'role' IN ('donor', 'recipient')
        THEN (NEW.raw_user_meta_data->>'role')::public.user_role
      ELSE 'recipient'::public.user_role
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Prevent non-admins from escalating roles
CREATE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Allow privileged SQL Editor / service_role calls (no authenticated user JWT)
  IF auth.uid() IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
    IF NOT (OLD.role IN ('donor', 'recipient') AND NEW.role IN ('donor', 'recipient')) THEN
      RAISE EXCEPTION 'Only administrators can assign staff roles.';
    END IF;
  END IF;
  IF NEW.role = 'platform_admin' AND NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform admins can assign platform_admin role.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_profiles_prevent_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- ============================================================================
-- 9. Row-Level Security Policies
-- ============================================================================
ALTER TABLE public.organizations       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patient_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_targets       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_library        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_logs           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_videos      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_logs        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meld_records        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_threads     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs          ENABLE ROW LEVEL SECURITY;

-- organizations
CREATE POLICY "orgs_select_own_or_platform" ON public.organizations
  FOR SELECT USING (public.is_platform_admin() OR id = public.current_org_id());
CREATE POLICY "orgs_manage_platform" ON public.organizations
  FOR ALL USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- profiles
CREATE POLICY "profiles_select_scoped" ON public.profiles
  FOR SELECT USING (
    auth.uid() = id
    OR public.is_platform_admin()
    OR (public.is_client_admin() AND organization_id = public.current_org_id())
    OR public.can_view_patient(id)
  );
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (
    auth.uid() = id
    OR public.is_platform_admin()
    OR (public.is_client_admin() AND organization_id = public.current_org_id())
  );
CREATE POLICY "profiles_insert_own_or_admin" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id OR public.is_admin());

-- patient_assignments
CREATE POLICY "assignments_select_scoped" ON public.patient_assignments
  FOR SELECT USING (
    public.is_platform_admin()
    OR (public.is_client_admin() AND organization_id = public.current_org_id())
    OR staff_id = auth.uid()
    OR patient_id = auth.uid()
  );
CREATE POLICY "assignments_manage_admin" ON public.patient_assignments
  FOR ALL
  USING (public.is_platform_admin() OR (public.is_client_admin() AND organization_id = public.current_org_id()))
  WITH CHECK (public.is_platform_admin() OR (public.is_client_admin() AND organization_id = public.current_org_id()));

-- daily_targets
CREATE POLICY "daily_targets_select_scoped" ON public.daily_targets
  FOR SELECT USING (user_id IS NULL OR public.can_view_patient(user_id));
CREATE POLICY "daily_targets_manage_staff" ON public.daily_targets
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- food_library
CREATE POLICY "food_library_select_auth" ON public.food_library
  FOR SELECT USING (auth.role() = 'authenticated' AND (is_active = true OR public.is_staff()));
CREATE POLICY "food_library_manage_nutrition_admin" ON public.food_library
  FOR ALL
  USING (public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin'))
  WITH CHECK (public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin'));

ALTER TABLE public.diet_plan_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meal_plan_items ENABLE ROW LEVEL SECURITY;

-- diet_plan_templates
CREATE POLICY "diet_plan_templates_select_staff" ON public.diet_plan_templates
  FOR SELECT USING (public.is_staff());
CREATE POLICY "diet_plan_templates_manage_nutrition_admin" ON public.diet_plan_templates
  FOR ALL
  USING (public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin'))
  WITH CHECK (public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin'));

-- diet_plans
CREATE POLICY "diet_plans_select_scoped" ON public.diet_plans
  FOR SELECT USING (patient_id = auth.uid() OR public.can_view_patient(patient_id));
CREATE POLICY "diet_plans_manage_nutrition_admin" ON public.diet_plans
  FOR ALL
  USING (
    public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin')
    AND public.can_view_patient(patient_id)
  )
  WITH CHECK (
    public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin')
    AND public.can_view_patient(patient_id)
  );

-- meal_plan_items
CREATE POLICY "meal_plan_select_scoped" ON public.meal_plan_items
  FOR SELECT USING (patient_id = auth.uid() OR public.can_view_patient(patient_id));
CREATE POLICY "meal_plan_manage_nutrition_admin" ON public.meal_plan_items
  FOR ALL
  USING (
    public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin')
    AND public.can_view_patient(patient_id)
  )
  WITH CHECK (
    public.current_user_role() IN ('nutritionist', 'client_admin', 'platform_admin')
    AND public.can_view_patient(patient_id)
  );

-- food_logs
CREATE POLICY "food_logs_manage_own" ON public.food_logs
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "food_logs_select_scoped" ON public.food_logs
  FOR SELECT USING (public.can_view_patient(user_id));

-- workout_videos
CREATE POLICY "workout_videos_select_auth" ON public.workout_videos
  FOR SELECT USING (auth.role() = 'authenticated' AND (is_published = true OR public.is_staff()));
CREATE POLICY "workout_videos_manage_staff" ON public.workout_videos
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

ALTER TABLE public.assigned_workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_plan_templates ENABLE ROW LEVEL SECURITY;

-- workout_plan_templates
CREATE POLICY "workout_templates_select_staff" ON public.workout_plan_templates
  FOR SELECT USING (public.is_staff());
CREATE POLICY "workout_templates_manage_staff" ON public.workout_plan_templates
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- assigned_workouts
CREATE POLICY "assigned_workouts_select_scoped" ON public.assigned_workouts
  FOR SELECT USING (patient_id = auth.uid() OR public.can_view_patient(patient_id));
CREATE POLICY "assigned_workouts_manage_staff" ON public.assigned_workouts
  FOR ALL
  USING (public.is_staff() AND public.can_view_patient(patient_id))
  WITH CHECK (public.is_staff() AND public.can_view_patient(patient_id));

-- workout_logs
CREATE POLICY "workout_logs_manage_own" ON public.workout_logs
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "workout_logs_select_scoped" ON public.workout_logs
  FOR SELECT USING (public.can_view_patient(user_id));

-- meld_records
CREATE POLICY "meld_records_manage_own" ON public.meld_records
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "meld_records_select_scoped" ON public.meld_records
  FOR SELECT USING (public.can_view_patient(user_id));

-- support_threads
CREATE POLICY "support_threads_select_scoped" ON public.support_threads
  FOR SELECT USING (public.can_view_patient(user_id));
CREATE POLICY "support_threads_insert_own" ON public.support_threads
  FOR INSERT WITH CHECK (user_id = auth.uid() OR public.is_staff());
CREATE POLICY "support_threads_update_scoped" ON public.support_threads
  FOR UPDATE USING (public.can_view_patient(user_id));

-- support_messages
CREATE POLICY "support_messages_select_scoped" ON public.support_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.support_threads t
      WHERE t.id = thread_id AND public.can_view_patient(t.user_id)
    )
  );
CREATE POLICY "support_messages_insert_scoped" ON public.support_messages
  FOR INSERT WITH CHECK (
    sender_id = auth.uid()
    AND (
      (
        is_from_staff = true
        AND public.is_staff()
        AND EXISTS (
          SELECT 1 FROM public.support_threads t
          WHERE t.id = thread_id AND public.can_view_patient(t.user_id)
        )
      )
      OR (
        is_from_staff = false
        AND EXISTS (SELECT 1 FROM public.support_threads t WHERE t.id = thread_id AND t.user_id = auth.uid())
      )
    )
  );

-- notifications
CREATE POLICY "notifications_manage_own" ON public.notifications
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "notifications_insert_staff" ON public.notifications
  FOR INSERT WITH CHECK (public.is_staff());

-- audit_logs
CREATE POLICY "audit_logs_select_admin" ON public.audit_logs
  FOR SELECT USING (public.is_admin());
CREATE POLICY "audit_logs_insert_staff" ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_staff());

-- ============================================================================
-- 10. Aggregation Views (security_invoker = true)
-- ============================================================================
CREATE VIEW public.v_diet_daily_totals WITH (security_invoker = true) AS
SELECT
  user_id, log_date,
  COUNT(*)                     AS items_logged,
  ROUND(SUM(calories_kcal), 1) AS calories_kcal,
  ROUND(SUM(protein_g), 1)     AS protein_g,
  ROUND(SUM(carbs_g), 1)       AS carbs_g,
  ROUND(SUM(fat_g), 1)         AS fat_g,
  ROUND(SUM(salt_g), 2)        AS salt_g,
  ROUND(SUM(fluid_ml), 0)      AS fluid_ml
FROM public.food_logs
GROUP BY user_id, log_date;

CREATE VIEW public.v_diet_weekly_totals WITH (security_invoker = true) AS
SELECT
  user_id,
  DATE_TRUNC('week', log_date)::DATE AS week_start,
  COUNT(*)                           AS days_logged,
  ROUND(SUM(calories_kcal), 1)       AS total_calories_kcal,
  ROUND(AVG(calories_kcal), 1)       AS avg_calories_kcal,
  ROUND(AVG(protein_g), 1)           AS avg_protein_g,
  ROUND(AVG(carbs_g), 1)             AS avg_carbs_g,
  ROUND(AVG(fat_g), 1)               AS avg_fat_g,
  ROUND(AVG(salt_g), 2)              AS avg_salt_g,
  ROUND(AVG(fluid_ml), 0)            AS avg_fluid_ml
FROM public.v_diet_daily_totals
GROUP BY user_id, DATE_TRUNC('week', log_date)::DATE;

CREATE VIEW public.v_diet_monthly_totals WITH (security_invoker = true) AS
SELECT
  user_id,
  DATE_TRUNC('month', log_date)::DATE AS month_start,
  COUNT(*)                            AS days_logged,
  ROUND(SUM(calories_kcal), 1)        AS total_calories_kcal,
  ROUND(AVG(calories_kcal), 1)        AS avg_calories_kcal,
  ROUND(AVG(protein_g), 1)            AS avg_protein_g,
  ROUND(AVG(carbs_g), 1)              AS avg_carbs_g,
  ROUND(AVG(fat_g), 1)                AS avg_fat_g,
  ROUND(AVG(salt_g), 2)               AS avg_salt_g,
  ROUND(AVG(fluid_ml), 0)             AS avg_fluid_ml
FROM public.v_diet_daily_totals
GROUP BY user_id, DATE_TRUNC('month', log_date)::DATE;

CREATE VIEW public.v_workout_daily_totals WITH (security_invoker = true) AS
SELECT
  user_id, log_date,
  COUNT(*) FILTER (WHERE status = 'done')                      AS completed_count,
  COUNT(*)                                                     AS total_entries,
  COALESCE(SUM(duration_secs) FILTER (WHERE status = 'done'), 0) AS total_duration_secs
FROM public.workout_logs
GROUP BY user_id, log_date;

CREATE VIEW public.v_workout_weekly_totals WITH (security_invoker = true) AS
SELECT
  user_id,
  DATE_TRUNC('week', log_date)::DATE                           AS week_start,
  COUNT(DISTINCT log_date) FILTER (WHERE status = 'done')      AS active_days,
  COUNT(*) FILTER (WHERE status = 'done')                      AS completed_count,
  COALESCE(SUM(duration_secs) FILTER (WHERE status = 'done'), 0) AS total_duration_secs
FROM public.workout_logs
GROUP BY user_id, DATE_TRUNC('week', log_date)::DATE;

CREATE VIEW public.v_workout_monthly_totals WITH (security_invoker = true) AS
SELECT
  user_id,
  DATE_TRUNC('month', log_date)::DATE                          AS month_start,
  COUNT(DISTINCT log_date) FILTER (WHERE status = 'done')      AS active_days,
  COUNT(*) FILTER (WHERE status = 'done')                      AS completed_count,
  COALESCE(SUM(duration_secs) FILTER (WHERE status = 'done'), 0) AS total_duration_secs
FROM public.workout_logs
GROUP BY user_id, DATE_TRUNC('month', log_date)::DATE;

CREATE VIEW public.v_user_overview WITH (security_invoker = true) AS
SELECT
  p.id, p.organization_id, p.full_name, p.email, p.role, p.surgery_date,
  CASE
    WHEN p.surgery_date IS NOT NULL AND p.surgery_date <= CURRENT_DATE
      THEN GREATEST(1, ((CURRENT_DATE - p.surgery_date) / 7) + 1)
    ELSE NULL
  END AS weeks_since_surgery,
  p.latest_meld_score, p.weekly_workout_target,
  COALESCE((
    SELECT COUNT(*) FROM public.workout_logs wl
    WHERE wl.user_id = p.id AND wl.status = 'done'
      AND wl.log_date >= DATE_TRUNC('week', CURRENT_DATE)::DATE
  ), 0) AS workouts_this_week,
  COALESCE((
    SELECT COUNT(DISTINCT fl.log_date) FROM public.food_logs fl
    WHERE fl.user_id = p.id AND fl.log_date >= CURRENT_DATE - INTERVAL '29 days'
  ), 0) AS days_diet_logged_30d,
  ROUND(COALESCE((
    SELECT COUNT(DISTINCT fl.log_date) FROM public.food_logs fl
    WHERE fl.user_id = p.id AND fl.log_date >= CURRENT_DATE - INTERVAL '29 days'
  ), 0)::NUMERIC / 30.0 * 100, 0) AS diet_logged_pct_30d
FROM public.profiles p
WHERE p.role IN ('donor', 'recipient');

-- 10. Daily Check-Ins (Symptom Red-Flags & Daily Weight/Temp)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.daily_checkins (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  checkin_date   DATE NOT NULL DEFAULT CURRENT_DATE,
  weight_kg      NUMERIC(5,1) CHECK (weight_kg IS NULL OR weight_kg > 0),
  temperature_c  NUMERIC(4,1) CHECK (temperature_c IS NULL OR temperature_c BETWEEN 34.0 AND 43.0),
  symptoms       TEXT[] NOT NULL DEFAULT '{}',
  notes          TEXT,
  has_red_flag   BOOLEAN NOT NULL DEFAULT false,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, checkin_date)
);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_user_date ON public.daily_checkins (user_id, checkin_date DESC);
CREATE INDEX IF NOT EXISTS idx_daily_checkins_red_flag ON public.daily_checkins (has_red_flag, checkin_date DESC) WHERE has_red_flag = true;
CREATE TRIGGER trg_daily_checkins_updated_at
  BEFORE UPDATE ON public.daily_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "daily_checkins_select_scoped" ON public.daily_checkins
  FOR SELECT USING (public.can_view_patient(user_id));
CREATE POLICY "daily_checkins_manage_own" ON public.daily_checkins
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 10b. Public SEO Blog Posts (staff-editable; public read when published)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.blog_posts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug            TEXT UNIQUE NOT NULL,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL DEFAULT '',
  category        TEXT NOT NULL DEFAULT 'Recovery',
  author          TEXT NOT NULL DEFAULT 'LIVfit Care Team',
  body_md         TEXT NOT NULL DEFAULT '',
  reading_minutes INTEGER NOT NULL DEFAULT 4 CHECK (reading_minutes > 0),
  is_published    BOOLEAN NOT NULL DEFAULT false,
  published_at    TIMESTAMPTZ,
  created_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published ON public.blog_posts (is_published, published_at DESC);
CREATE TRIGGER trg_blog_posts_updated_at
  BEFORE UPDATE ON public.blog_posts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.blog_posts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "blog_posts_select_public" ON public.blog_posts
  FOR SELECT USING (is_published = true OR public.is_staff());
CREATE POLICY "blog_posts_manage_staff" ON public.blog_posts
  FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ============================================================================
-- 11. Realtime Publication
-- ============================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.support_threads; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages; EXCEPTION WHEN duplicate_object THEN NULL; END;
    BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications; EXCEPTION WHEN duplicate_object THEN NULL; END;
  END IF;
END $$;

-- ============================================================================
-- 12. Seed Defaults & Backfill Existing auth.users
-- ============================================================================
INSERT INTO public.organizations (name, slug, is_active)
VALUES ('LIVfit Care Clinic', 'livfit-care', true)
ON CONFLICT (slug) DO UPDATE SET is_active = true;

INSERT INTO public.daily_targets (user_id, calories_kcal, protein_g, carbs_g, fat_g, salt_g, fluid_ml)
VALUES (NULL, 2200, 90, 280, 70, 5, 2000)
ON CONFLICT DO NOTHING;

INSERT INTO public.food_library (name, serving_unit, calories_kcal, protein_g, carbs_g, fat_g, salt_g, fluid_ml) VALUES
  ('Idli',       'piece',  60,  2.0, 12.0,  0.3, 0.20,  30),
  ('Sambar',     'bowl',  130,  6.0, 18.0,  4.0, 0.90, 150),
  ('Biscuits',   'piece',  35,  0.6,  5.2,  1.2, 0.12,   0),
  ('Buttermilk', 'glass',  90,  2.0, 14.0,  3.0, 0.40, 200),
  ('Curd rice',  'bowl',  320,  9.0, 48.0, 10.0, 0.80, 150),
  ('Samosa',     'piece', 260,  4.0, 30.0, 14.0, 0.60,  10),
  ('Pasta',      'bowl',  360, 12.0, 62.0,  7.0, 0.80,  80),
  ('Sprouts',    'bowl',  120,  9.0, 20.0,  2.0, 0.20,  60),
  ('Water',      'glass',   0,  0.0,  0.0,  0.0, 0.00, 200);

INSERT INTO public.profiles (id, organization_id, email, full_name, phone, emergency_contact, role)
SELECT
  u.id,
  (SELECT id FROM public.organizations WHERE slug = 'livfit-care' LIMIT 1),
  u.email,
  COALESCE(u.raw_user_meta_data->>'full_name', ''),
  NULLIF(TRIM(u.raw_user_meta_data->>'phone'), ''),
  NULLIF(TRIM(u.raw_user_meta_data->>'emergency_contact'), ''),
  CASE
    WHEN NEW_ROLE IN ('donor', 'recipient') THEN NEW_ROLE::public.user_role
    ELSE 'recipient'::public.user_role
  END
FROM auth.users u,
LATERAL (SELECT u.raw_user_meta_data->>'role' AS NEW_ROLE) r
WHERE u.email IS NOT NULL
ON CONFLICT (id) DO NOTHING;

-- Promote Platform Admin & first Client Admin (password-free; users must exist in auth.users)
UPDATE public.profiles
SET
  full_name = 'SEYON NEXA LABS',
  role = 'platform_admin',
  organization_id = NULL,
  onboarding_completed = true
WHERE LOWER(email) = 'seyonnexalabs@gmail.com';

UPDATE public.profiles
SET
  full_name = 'Clinic Admin',
  role = 'client_admin',
  organization_id = (SELECT id FROM public.organizations WHERE slug = 'livfit-care' LIMIT 1),
  onboarding_completed = true
WHERE LOWER(email) = 'admin@livfit.app';
