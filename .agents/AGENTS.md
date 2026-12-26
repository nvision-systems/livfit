# AGENTS.md — LIVfit Engineering Guide

Source of truth for AI coding agents and developers working in this monorepo.

## 1. Product Guardrails (Hard Rules)

- **Zero-AI scope:** Do not add AI features. (`packages/lib/src/ai` has been removed.)
- **YouTube Unlisted only for workout videos:** Never add video file upload inputs, Cloudflare R2, or Supabase Storage buckets for workout videos. Store YouTube URLs/IDs only.
- **Merged Staff Inbox:** Help Requests are **not** a separate sidebar route. They live inside `/messages` using filter tabs (`All | Help Requests (Open | Resolved)`).
- **Patient Web & Mobile Parity:** All patient-facing screens, flows, features, fields, and visual/theme changes must be mirrored across **both** `apps/patient/mobile` (`@livfit/mobile`) and `apps/patient/web` (`@livfit/web`).
- **Consolidate, don't duplicate:** Both apps already have screens built. Extend and rewire existing routes rather than scaffolding duplicate pages. Do **not** keep legacy route redirect stubs — delete replaced routes directly.
- **Wireframes ≠ visual design:** The 48 reference PNGs are **functional/flow specs only** (fields, states, navigation, metrics) — do **not** recreate their low-fidelity visual layout/styling. Build polished, accessible, responsive UIs using `@livfit/ui` (Tailwind v4 + Radix UI) on web and **NativeWind v5 + Tailwind v4 + React Native Reusables (`@rn-primitives/*`)** on mobile.
- **Deterministic MELD-Na:** Always use the standard UNOS MELD-Na formula matching `public.calculate_meld_na(inr, bilirubin, creatinine, sodium)` in the database.
- **Display date format (`dd-MMM-yyyy`):** Always format user-facing dates as `dd-MMM-yyyy` (e.g. `26-Dec-2026`). Keep ISO `YYYY-MM-DD` strictly for database storage, API payloads, and `<input type="date">` values.
- **Canonical constants & low egress:** Always import shared role labels/colors/options from `@livfit/lib` (`packages/lib/src/constants.ts`: `ROLE_LABELS`, `ROLE_MESSAGE_COLORS`, `MEAL_TYPE_OPTIONS`, `DEFAULT_DAILY_TARGET`, etc.) — do not hardcode duplicate maps per page. Keep `packages/lib/src/data.ts` strictly for dev/preview mock data (`isDev` / `!isSupabaseConfigured`). Keep Supabase queries minimal with explicit column selects, `.limit()` caps, and snapshot columns (avoid unnecessary joins/RPCs).

## 2. Database Source of Truth

- **Use:**
  - `supabase/migrations/20261225000001_livfit_48_screens.sql` (forward migration)
  - `supabase/reset_and_recreate.sql` (dev/staging full purge & recreate; preserves `auth.users`)
- **Do NOT use:** Legacy root `schema.sql` (`patients`, `workout_plans`, `diet_plans`, etc.). Its `"Staff can view all patients"` RLS policy also has a self-referencing recursion bug.
- **Schema summary (11 tables + 7 `security_invoker` views):**
  - Tables: `profiles`, `daily_targets`, `food_library`, `food_logs`, `workout_videos`, `workout_logs`, `meld_records`, `support_threads`, `support_messages`, `notifications`, `audit_logs`.
  - Views: `v_user_overview`, `v_diet_daily_totals`, `v_diet_weekly_totals`, `v_diet_monthly_totals`, `v_workout_daily_totals`, `v_workout_weekly_totals`, `v_workout_monthly_totals`.
  - Key design requirements: 5 meal slots (`breakfast`, `morning_snack`, `lunch`, `evening_snack`, `dinner`); 6 nutrition fields (`calories_kcal`, `protein_g`, `carbs_g`, `fat_g`, `salt_g`, `fluid_ml`); `suitable_from_week` on `workout_videos`; global default + per-user `daily_targets`.
  - RLS helpers: `SECURITY DEFINER` functions `current_user_role()`, `is_staff()`, `is_admin()` (zero recursion).

## 3. Monorepo & Framework Conventions

- **Package manager / tooling:** `pnpm@9` + Turborepo.
- **Apps & dev ports:**
  - `@livfit/web` (`apps/patient/web`) — Port `7000` (Patient Web)
  - `@livfit/staff` (`apps/staff/hub`) — Port `7001` (Staff Web Dashboard)
  - `@livfit/mobile` (`apps/patient/mobile`) — Port `8085` (Expo / React Native; strict port lock on Windows)
- **Shared packages:**
  - `@livfit/ui` — Design system (Tailwind v4 + Radix UI). Reuse existing components (`Button`, `Card`, `Input`, `Label`, `Sidebar`, `Badge`, `YoutubePlayer`, `LoginForm`, `cn`).
  - `@livfit/lib` — Client-safe entrypoint (`src/index.ts`) for mobile & browser; **never** import Next.js server modules into `@livfit/mobile`. Use `@livfit/lib/server` (`src/server.ts`) only in Next.js server contexts.
- **Next.js 16 Proxy pattern:** Auth session/RBAC guards live in `proxy.ts` (calling `@livfit/lib/src/proxy/auth_logic.ts`), **not** legacy `middleware.ts`.
- **Staff accounts are invite-only:** No public sign-up on Staff Hub (`/login`). `platform_admin` invites `client_admin`; `client_admin` invites `doctor` and `nutritionist`.
- **Roles (Multi-Tenant RBAC):**
  - Patients: `donor`, `recipient` (own records only)
  - Care Team: `doctor`, `nutritionist` (**assigned patients only** via `patient_assignments`)
  - Admins: `client_admin` (own `organization_id`), `platform_admin` (all organizations)
- **Role Color Palettes** (shared neutrals & semantic colors; swap `--primary`, `--secondary`, `--accent`, `--ring` only via `data-role` on web or `.role-*` on mobile):
  - `recipient` — **Forest Emerald** (`#0B4F33` / `155 75% 18%`, soft `#E6EEE9`)
  - `donor` — **Royal Violet** (`#5B21B6` / `263 69% 42%`, soft `#EDE9FE`)
  - `doctor` — **Clinical Navy** (`#1E3A5F` / `214 52% 25%`, soft `#E8EEF5`)
  - `nutritionist` — **Sage Olive** (`#4D5E26` / `78 42% 26%`, soft `#EDF1E4`)
  - `client_admin` / `platform_admin` — **Slate Charcoal** (`#1F2937` / `215 28% 17%`, soft `#ECEFF2`)
  - Shared semantic colors: Success `#15803D`, Warning/Salt `#B45309`, Danger `#BE123C`, Fluid `#0369A1`.

## 4. Target Route Architecture (48 PNGs → 13 Routes)

- **Mobile (5 target routes):** `auth` stepper (`AUTH01–05`, `ONB01`) + 4 bottom tabs: `Home` (`ONB02–03`), `Diet` (`DT01–05`), `Workouts` (`WB01–08`), `Profile` (`PR01` + settings/help).
- **Staff Web (8 target routes):** `/login`, `/overview`, `/users`, `/users/[id]` (`Summary | Diet | Workout` + `Daily | Weekly | Monthly` + drawer), `/messages` (includes Help Requests), `/food-library`, `/workout-videos` (YouTube-only), `/settings`.

## 5. Existing Screens Inventory (Do Not Rebuild From Scratch)

- **Mobile (`apps/patient/mobile/app/`):** `_layout.tsx`, `(auth)/{login,signup,otp,forgot-password}.tsx`, `onboarding/setup.tsx`, `profile-setup.tsx`, `(tabs)/index.tsx`, `(tabs)/chat.tsx`, `(tabs)/nutrition/{index,log}.tsx`, `(tabs)/workout/{index,setup,summary}.tsx`, `(tabs)/profile/{index,connect}.tsx`, `meld-calculator.tsx`, `learning.tsx`, `learning/blog.tsx`.
- **Staff Hub (`apps/staff/hub/app/`):** `login/page.tsx`, `(main)/home/page.tsx`, `(main)/ops/{page,users/page,assignments/page}.tsx`, `(main)/clinical/{page,meal-plans/page,workouts/page}.tsx`, `(main)/academy/{page,videos/page,blogs/page,blogs/new/page,blogs/[id]/page}.tsx`, `(main)/external/{layout,page,transplant-care/page}.tsx`, `(main)/profile/page.tsx`, `test-route/page.tsx` _(scratch — remove during cleanup)_.

## 6. Common Commands

```bash
pnpm dev --filter @livfit/staff    # Staff Hub (port 7001)
pnpm dev --filter @livfit/mobile   # Mobile Expo (port 8085)
pnpm dev --filter @livfit/web      # Patient Web (port 7000)
pnpm lint                          # Lint whole monorepo
pnpm build --filter @livfit/staff  # Build Staff Hub
pnpm kill                          # Stop lingering Node processes (Windows)
```

## 7. Tracking Progress

Keep `PROGRESS.md` updated whenever a route is rewired to v2 tables, consolidated, or completed.
