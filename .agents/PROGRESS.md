# LIVfit — Implementation Progress

Last updated: `2026-12-25`

Tracks progress from existing scaffolded screens toward the finalized **Zero-AI, 13-route (5 Mobile + 8 Staff Web), YouTube-only** production launch on the **v2 Supabase schema**.

---

## Completed

- [x] **Monorepo setup:** Turborepo + pnpm with `@livfit/mobile`, `@livfit/web`, `@livfit/staff`, `@livfit/ui`, and `@livfit/lib`.
- [x] **Existing UI screens present:**
  - Mobile (`apps/patient/mobile/app/`): 20 files (auth, onboarding, home, nutrition, workout, chat, profile, MELD calculator, learning).
  - Staff Hub (`apps/staff/hub/app/`): 19 files (`login`, `home`, `ops/*`, `clinical/*`, `academy/*`, `external/*`, `profile`, `test-route`).
- [x] **Design review (48 PNGs):** Audited all 23 Mobile + 25 Staff Web wireframes (treated as **functional/flow references only**, not visual specs) and consolidated into **13 target routes**.
- [x] **Scope decisions locked:** Zero-AI, **YouTube Unlisted only** (no storage hosting), Help Requests merged into `/messages`.
- [x] **Unified UI stack configured (Tailwind v4.3.0 everywhere):**
  - Web (`@livfit/ui`, `@livfit/staff`, `@livfit/web`): **Tailwind v4 + Radix UI**.
  - Mobile (`@livfit/mobile`): **NativeWind v5 (`5.0.0-rc.2`) + `react-native-css@4.0.0-rc.1` + Tailwind v4 + React Native Reusables (`@rn-primitives/portal`)**, `global.css` mirroring `packages/ui/src/styles.css` HSL tokens, `metro.config.js`, `postcss.config.mjs`, `lib/utils.ts`, and `<PortalHost />`.
- [x] **Supabase v2 SQL ready:**
  - Forward migration: `supabase/migrations/20261225000001_livfit_48_screens.sql`
  - Full purge & recreate: `supabase/reset_and_recreate.sql`
  - Covers all 11 tables (incl. `salt_g`, `fluid_ml`, 5 meal slots, `suitable_from_week`, MELD-Na, `daily_targets`, `audit_logs`), 7 `security_invoker` views, and recursion-free RLS.

---

## Week 1 — Foundation, DB & Staff CMS

- [x] Run `supabase/reset_and_recreate.sql` in Supabase SQL Editor and promote initial `platform_admin`.
- [x] Optional SQL cleanup: narrow `video_source_type` enum to `'youtube'` only (remove `'vimeo'`, `'upload'`).
- [x] Add schema TypeScript types & repositories (`packages/lib/src/schema.types.ts`, `packages/lib/src/repositories/livfit.repositories.ts`) covering all 11 tables, 7 views, `calculateMeldNa()`, and `extractYouTubeVideoId()`.
- [x] Derive `isSupabaseConfigured` from real env vars in `packages/lib/src/supabase/client.ts` (removed hard-coded `false`).
- [x] Update auth proxy (`packages/lib/src/proxy/auth_logic.ts` & `apps/staff/hub/proxy.ts`) to recognize v2 lowercase `profiles.role` enum values and guard `/overview`, `/users`, `/messages`, `/food-library`, `/workout-videos`, `/settings`.
- [x] Update Staff Hub sidebar (`packages/ui/src/Sidebar.tsx`) to point to v2 routes.
- [x] Rewire Staff CMS screens (verified via `tsc --noEmit`):
  - [x] `/food-library` (`apps/staff/hub/app/(main)/food-library/page.tsx`) — search, table with `serving_unit` + all 6 nutrition fields (`calories_kcal`, `protein_g`, `carbs_g`, `fat_g`, `salt_g`, `fluid_ml`), Add/Edit modal, delete.
  - [x] `/workout-videos` (`apps/staff/hub/app/(main)/workout-videos/page.tsx`) — **YouTube Unlisted only** (no file upload), category/intensity filters, `YoutubePlayer` preview, `suitable_from_week`, `mm:ss` duration, Add/Edit modal.
- [x] Purged superseded legacy files: `schema.sql`, `supabase/schema.sql`, `packages/lib/src/ai/`, `apps/staff/hub/app/test-route/`, `(main)/clinical/meal-plans/`, and `(main)/academy/videos/`.

---

## Week 2 — Mobile App Rewire & Consolidation (Target: 5 Routes)

- [x] Add reusable mobile UI primitives (`Button`, `Card`, `Input`, `Badge`, `SegmentedControl`, `ProgressBar`) in `apps/patient/mobile/components/ui/primitives.tsx` using **NativeWind v5 + Tailwind v4**.
- [x] Updated `(tabs)/_layout.tsx` to the **4 clean bottom tabs** (`Home`, `Diet`, `Workouts`, `Profile`), hiding legacy sub-routes.
- [x] **Auth stepper** (`(auth)/*` + `onboarding/setup.tsx`) — redesigned with botanical Forest Emerald/Deep Teal theme, Supabase Auth wired, post-signup `donor`/`recipient` selector & optional `surgery_date` saving to `profiles`.
- [x] **`(tabs)/index.tsx` (Home):** Built polished NativeWind v5 dashboard with `kcal`, `protein`, `salt`, `fluid` bars, weekly workout streak, and 1-tap quick actions.
- [x] **`(tabs)/nutrition/index.tsx` (Diet):** Consolidated `Log | Recall` (`Daily | Weekly | Monthly`), 5 meal slots, quantity steppers, all 6 nutrition metrics (`salt_g` + `fluid_ml`), and shared date stepper for past-day editing.
- [x] **`(tabs)/workout/index.tsx` (Workouts):** Consolidated `Library | Progress`, intensity & `suitable_from_week` filter bottom sheet, YouTube-only workout modal with inline completion banner.
- [x] **`(tabs)/profile/index.tsx` (Profile & MELD):** Built profile header, deterministic UNOS MELD-Na calculator (`calculateMeldNa` with `inr`, `bilirubin`, `creatinine`, `sodium`), reminders toggle, and *"Ask staff"* shortcut.
- [x] Wire live Supabase reads/writes + Realtime across all 3 apps (`@livfit/staff`, `@livfit/web`, `@livfit/mobile`) and verify with `tsc --noEmit --ignoreDeprecations 6.0`.
- [x] Rename Staff Hub `/users` → `/patients`, add `/organizations` and `/invites`, and add care-team assignment & per-patient `daily_targets` editors.
- [ ] Deliver **Android APK + iOS TestFlight beta** for client review.

---

## Week 3 — Staff Web Rewire & Missing Routes (Target: 8 Routes)

- [x] **`/overview`** (`apps/staff/hub/app/(main)/overview/page.tsx`): 4 KPI cards (`Total users`, `Donors`, `Recipients`, `Open help requests`) + *"Needs attention"* table.
- [x] **`/users`** (`apps/staff/hub/app/(main)/users/page.tsx`): `All | Donors | Recipients` tab filter + search backed by `overviewRepo.listUsers()`.
- [x] **`/users/[id]`** (`apps/staff/hub/app/(main)/users/[id]/page.tsx`): Unified patient detail page with `Summary | Diet | Workout` tabs and `Daily | Weekly | Monthly` toggle.
- [x] **`/messages`** (`apps/staff/hub/app/(main)/messages/page.tsx`): Unified two-pane inbox merging direct chats + Help Requests (`All | Help Requests · Open | Resolved`), reply composer, and Mark resolved toggle.
- [x] **`/settings`** (`apps/staff/hub/app/(main)/settings/page.tsx`): Editable global default `daily_targets` (all 6 fields), notification prefs, and `audit_logs` activity viewer.

---

## Week 4 — Cleanup, QA & Deployment

- [x] Remove scratch route `apps/staff/hub/app/test-route/page.tsx`.
- [x] Remove remaining legacy Staff Hub routes (`/home`, `/ops/*`, `/clinical/*`, `/external/*`, `/profile`, `/academy/*`). Staff Hub now contains only the **8 target routes**.
- [ ] Cross-platform QA: verify mobile food, workout, MELD, and chat logs appear live on Staff Web; test RLS across `donor`, `recipient`, `doctor`, `nutritionist`, `admin`.
- [ ] Deploy `@livfit/staff` to client's custom domain (Vercel / Cloudflare Pages).
- [ ] Build & submit Android `.aab` (Google Play Console) and iOS build (App Store Connect) via Expo EAS.
- [ ] Code & documentation handover.
