-- ============================================================================
-- LIVfit — Optional DEV / TESTING Demo Seed Data
-- ============================================================================
-- DO NOT RUN IN PRODUCTION.
-- Replace 'CHANGE_ME_DEMO_PASSWORD' below before executing in Supabase SQL Editor.
-- Prerequisite: Run supabase/reset_and_recreate.sql first.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
DECLARE
  v_demo_pw     TEXT := 'CHANGE_ME_DEMO_PASSWORD';
  v_org_id      UUID;
  v_doc_id      UUID;
  v_nut_id      UUID;
  v_arun_id     UUID;
  v_ravi_id     UUID;
  v_meena_id    UUID;
  v_idli_id     UUID;
  v_sambar_id   UUID;
  v_sprouts_id  UUID;
  v_water_id    UUID;
BEGIN
  -- 1. Ensure default organization exists
  INSERT INTO public.organizations (name, slug, is_active)
  VALUES ('LIVfit Care Clinic', 'livfit-care', true)
  ON CONFLICT (slug) DO UPDATE SET is_active = true
  RETURNING id INTO v_org_id;

  -- Helper pattern: reuse existing auth.users row if email already exists
  -- Doctor: Dr. Alice
  SELECT id INTO v_doc_id FROM auth.users WHERE LOWER(email) = 'alice@livercenter.org';
  IF v_doc_id IS NULL THEN
    v_doc_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_doc_id, 'authenticated', 'authenticated',
      'alice@livercenter.org', crypt(v_demo_pw, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Alice Nair"}'::jsonb, NOW(), NOW()
    );
  END IF;
  INSERT INTO public.profiles (id, organization_id, email, full_name, salutation, degree, position, phone, role, onboarding_completed)
  VALUES (v_doc_id, v_org_id, 'alice@livercenter.org', 'Alice Nair', 'Dr.', 'MD, DM (Hepatology)', 'Senior Hepatologist', '+919876543201', 'doctor', true)
  ON CONFLICT (id) DO UPDATE SET
    organization_id = v_org_id,
    salutation = 'Dr.',
    degree = 'MD, DM (Hepatology)',
    position = 'Senior Hepatologist',
    phone = '+919876543201',
    role = 'doctor',
    onboarding_completed = true;

  -- Nutritionist: Ms. Sarah
  SELECT id INTO v_nut_id FROM auth.users WHERE LOWER(email) = 'sarah@livfit.app';
  IF v_nut_id IS NULL THEN
    v_nut_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_nut_id, 'authenticated', 'authenticated',
      'sarah@livfit.app', crypt(v_demo_pw, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Sarah Thomas"}'::jsonb, NOW(), NOW()
    );
  END IF;
  INSERT INTO public.profiles (id, organization_id, email, full_name, salutation, degree, position, phone, role, onboarding_completed)
  VALUES (v_nut_id, v_org_id, 'sarah@livfit.app', 'Sarah Thomas', 'Ms.', 'MSc Clinical Nutrition', 'Lead Transplant Dietitian', '+919876543202', 'nutritionist', true)
  ON CONFLICT (id) DO UPDATE SET
    organization_id = v_org_id,
    salutation = 'Ms.',
    degree = 'MSc Clinical Nutrition',
    position = 'Lead Transplant Dietitian',
    phone = '+919876543202',
    role = 'nutritionist',
    onboarding_completed = true;

  -- Recipient 1: Arun Kumar (stable, Week 6)
  SELECT id INTO v_arun_id FROM auth.users WHERE LOWER(email) = 'arun@example.com';
  IF v_arun_id IS NULL THEN
    v_arun_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_arun_id, 'authenticated', 'authenticated',
      'arun@example.com', crypt(v_demo_pw, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Arun Kumar","role":"recipient","phone":"+919876543210","emergency_contact":"+919876500000"}'::jsonb, NOW(), NOW()
    );
  END IF;
  INSERT INTO public.profiles (
    id, organization_id, email, full_name, phone, emergency_contact, role,
    gender, date_of_birth, blood_group, height_cm, weight_kg, surgery_date,
    latest_meld_score, weekly_workout_target, onboarding_completed
  ) VALUES (
    v_arun_id, v_org_id, 'arun@example.com', 'Arun Kumar', '+919876543210', '+919876500000', 'recipient',
    'male', '1988-05-14', 'O+', 172, 68, CURRENT_DATE - INTERVAL '42 days',
    14, 5, true
  ) ON CONFLICT (id) DO UPDATE SET
    organization_id = v_org_id,
    gender = 'male',
    date_of_birth = '1988-05-14',
    blood_group = 'O+',
    height_cm = 172,
    weight_kg = 68,
    latest_meld_score = 14,
    onboarding_completed = true;

  -- Recipient 2: Ravi Prakash (recent red flag, Week 2)
  SELECT id INTO v_ravi_id FROM auth.users WHERE LOWER(email) = 'ravi@example.com';
  IF v_ravi_id IS NULL THEN
    v_ravi_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_ravi_id, 'authenticated', 'authenticated',
      'ravi@example.com', crypt(v_demo_pw, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Ravi Prakash","role":"recipient","phone":"+919876543220","emergency_contact":"+919876500011"}'::jsonb, NOW(), NOW()
    );
  END IF;
  INSERT INTO public.profiles (
    id, organization_id, email, full_name, phone, emergency_contact, role,
    gender, date_of_birth, blood_group, height_cm, weight_kg, surgery_date,
    latest_meld_score, weekly_workout_target, onboarding_completed
  ) VALUES (
    v_ravi_id, v_org_id, 'ravi@example.com', 'Ravi Prakash', '+919876543220', '+919876500011', 'recipient',
    'male', '1979-11-02', 'B+', 168, 71, CURRENT_DATE - INTERVAL '14 days',
    18, 3, true
  ) ON CONFLICT (id) DO UPDATE SET
    organization_id = v_org_id,
    gender = 'male',
    date_of_birth = '1979-11-02',
    blood_group = 'B+',
    height_cm = 168,
    weight_kg = 71,
    latest_meld_score = 18,
    onboarding_completed = true;

  -- Donor: Meena Sundaram (Week 3)
  SELECT id INTO v_meena_id FROM auth.users WHERE LOWER(email) = 'meena@example.com';
  IF v_meena_id IS NULL THEN
    v_meena_id := gen_random_uuid();
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000', v_meena_id, 'authenticated', 'authenticated',
      'meena@example.com', crypt(v_demo_pw, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Meena Sundaram","role":"donor","phone":"+919840123456","emergency_contact":"+919840099988"}'::jsonb, NOW(), NOW()
    );
  END IF;
  INSERT INTO public.profiles (
    id, organization_id, email, full_name, phone, emergency_contact, role,
    gender, date_of_birth, blood_group, height_cm, weight_kg, surgery_date,
    weekly_workout_target, onboarding_completed
  ) VALUES (
    v_meena_id, v_org_id, 'meena@example.com', 'Meena Sundaram', '+919840123456', '+919840099988', 'donor',
    'female', '1994-09-22', 'A+', 160, 58, CURRENT_DATE - INTERVAL '21 days',
    5, true
  ) ON CONFLICT (id) DO UPDATE SET
    organization_id = v_org_id,
    gender = 'female',
    date_of_birth = '1994-09-22',
    blood_group = 'A+',
    height_cm = 160,
    weight_kg = 58,
    onboarding_completed = true;

  -- 2. Care team assignments (Arun & Ravi assigned; Meena unassigned so "Needs team" tab lights up)
  INSERT INTO public.patient_assignments (organization_id, patient_id, staff_id) VALUES
    (v_org_id, v_arun_id, v_doc_id),
    (v_org_id, v_arun_id, v_nut_id),
    (v_org_id, v_ravi_id, v_doc_id)
  ON CONFLICT (patient_id, staff_id) DO NOTHING;

  -- 3. Sample daily check-ins (Ravi has a red-flag example so Staff /home Needs Attention lights up)
  INSERT INTO public.daily_checkins (user_id, checkin_date, weight_kg, temperature_c, symptoms, has_red_flag)
  VALUES
    (v_arun_id, CURRENT_DATE, 68.0, 36.7, ARRAY['fatigue'], false),
    (v_ravi_id, CURRENT_DATE, 72.1, 38.2, ARRAY['fever', 'swelling'], true)
  ON CONFLICT (user_id, checkin_date) DO NOTHING;

  -- 4. Starter workout plan template (text-only cues, Week 0+)
  IF NOT EXISTS (SELECT 1 FROM public.workout_plan_templates WHERE name = 'Early Post-Op Mobility') THEN
    INSERT INTO public.workout_plan_templates (name, description, suitable_from_week, items, created_by)
    VALUES (
      'Early Post-Op Mobility',
      'Gentle breathing and chair-based movement for early recovery weeks.',
      0,
      jsonb_build_array(
        jsonb_build_object(
          'title', 'Diaphragmatic Deep Breathing',
          'description', 'Gentle lung expansion while seated comfortably.',
          'instructions', 'Sit upright with one hand on your chest and one on your belly. Inhale slowly through the nose for 4 seconds, pause 1 second, exhale softly for 6 seconds. Stop if dizzy.',
          'sets_reps', '2 × 10 breaths',
          'category', 'breathing',
          'intensity', 'easy',
          'duration_secs', 300,
          'video_url', NULL
        ),
        jsonb_build_object(
          'title', 'Seated Ankle Pumps & Shoulder Rolls',
          'description', 'Supports circulation without straining the abdomen.',
          'instructions', 'Sit on a sturdy chair. Slowly flex and point both feet 15 times, then gently roll shoulders backward 10 times. Keep breathing steady.',
          'sets_reps', '2 sets',
          'category', 'mobility',
          'intensity', 'easy',
          'duration_secs', 600,
          'video_url', NULL
        )
      ),
      v_doc_id
    );
  END IF;

  -- 5. Starter diet plan template (14 days, referencing food_library)
  SELECT id INTO v_idli_id    FROM public.food_library WHERE name = 'Idli'    LIMIT 1;
  SELECT id INTO v_sambar_id  FROM public.food_library WHERE name = 'Sambar'  LIMIT 1;
  SELECT id INTO v_sprouts_id FROM public.food_library WHERE name = 'Sprouts' LIMIT 1;
  SELECT id INTO v_water_id   FROM public.food_library WHERE name = 'Water'   LIMIT 1;

  IF NOT EXISTS (SELECT 1 FROM public.diet_plan_templates WHERE name = 'High Protein Low Salt') THEN
    INSERT INTO public.diet_plan_templates (name, description, duration_days, items, created_by)
    VALUES (
      'High Protein Low Salt',
      'Balanced starter template for recovery nutrition.',
      14,
      jsonb_build_array(
        jsonb_build_object('meal_type', 'breakfast',     'food_id', v_idli_id,    'food_name_snapshot', 'Idli',    'serving_unit_snapshot', 'piece', 'quantity', 3),
        jsonb_build_object('meal_type', 'breakfast',     'food_id', v_sambar_id,  'food_name_snapshot', 'Sambar',  'serving_unit_snapshot', 'bowl',  'quantity', 1),
        jsonb_build_object('meal_type', 'morning_snack', 'food_id', v_water_id,   'food_name_snapshot', 'Water',   'serving_unit_snapshot', 'glass', 'quantity', 2),
        jsonb_build_object('meal_type', 'evening_snack', 'food_id', v_sprouts_id, 'food_name_snapshot', 'Sprouts', 'serving_unit_snapshot', 'bowl',  'quantity', 1)
      ),
      v_nut_id
    );
  END IF;
END $$;

-- Verify demo rows
SELECT email, full_name, role, latest_meld_score, onboarding_completed
FROM public.profiles
ORDER BY role, email;
