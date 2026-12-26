# LIVfit — Updated Implementation Plan (Zero-AI, 4-Week Roadmap)

> [!IMPORTANT]
> **Scope optimized without cutting a single feature:** All **48 design screens** (23 Mobile + 25 Staff Web) are consolidated into **13 real routes** (**5 Mobile + 8 Staff Web**) using segmented controls, bottom sheets, and in-place modals. This cuts build & QA effort by ~30–40%, bringing delivery from **5 weeks down to 4 weeks**.

---

## 1. Tech Stack (Mapped to Existing Monorepo)

| Layer | Choice | Repo Location / Notes |
| :--- | :--- | :--- |
| **Monorepo** | Turborepo + pnpm workspaces | Existing root setup (`turbo.json`, `pnpm-workspace.yaml`) |
| **Android & iOS App** | React Native (Expo 55) + **NativeWind v5 + Tailwind v4 + React Native Reusables (`@rn-primitives/*`)** | `apps/patient/mobile` (`@livfit/mobile`) — configured with matching HSL tokens (`global.css`) |
| **Staff Web Dashboard** | Next.js 16 (App Router) + **Tailwind v4 + Radix UI (`@livfit/ui`)** | `apps/staff/hub` (`@livfit/staff`) |
| **Shared UI & Logic** | TypeScript, `@livfit/ui` (web), `@livfit/lib` (shared client/server) | Both web and mobile share `tailwindcss@^4.3.0`, `cn()`, CVA, and HSL design tokens; `@livfit/lib`'s unused `ai` folder stays disabled |
| **Backend, Auth, DB & Realtime** | Supabase (PostgreSQL + RLS + Auth) | Migrations ready in `supabase/` |
| **Workout Videos** | **YouTube Unlisted only** | Zero hosting, zero encoding, and zero storage/bandwidth cost; stores `youtube` URL/ID only. |
| **Charts** | Recharts (Web) + `react-native-gifted-charts` (Mobile) | One reusable wrapper per platform for Daily/Weekly/Monthly |
| **Hosting** | Vercel or Cloudflare Pages | Free tier, SSL, automatic Git deployments |

---

## 2. Optimized Route Architecture (48 PNGs → 13 Real Routes)

### Mobile App: 23 PNGs → 5 Routes (`apps/patient/mobile/app/`)

```text
app/
├── auth.tsx                 # AUTH01–05, ONB01 (6 → 1)
└── (tabs)/
    ├── _layout.tsx          # Bottom tabs: Home | Diet | Workouts | Profile
    ├── index.tsx            # ONB02, ONB03 (2 → 1)
    ├── diet.tsx             # DT01–DT05 (6 → 1)
    ├── workouts.tsx         # WB01–WB08 (8 → 1)
    └── profile.tsx          # PR01 + account/help (1 → 1)
```

| Route | PNGs Covered | UX Pattern |
| :--- | :--- | :--- |
| `auth.tsx` | `AUTH01–05`, `ONB01` (6) | Single stepper state machine: `welcome` → `login / signup` → `verify OTP` → `choose role`. |
| `(tabs)/index.tsx` | `ONB02`, `ONB03` (2) | Daily macro rings (`kcal`, `protein`, `salt`, `fluid`), weekly workout streak, 1-tap shortcuts to Diet & Workouts. |
| `(tabs)/diet.tsx` | `DT01–DT05` (6) | `Log \| Recall` toggle (`Daily \| Weekly \| Monthly` in Recall). Date stepper loads any past day into the **same `FoodLogForm`**. |
| `(tabs)/workouts.tsx` | `WB01–WB08` (8) | `Library \| Progress` toggle (`Daily \| Weekly \| Monthly` in Progress). Filter **bottom sheet** (`WB03`) + in-place **video modal** (`WB04`) with inline *"Well done!"* overlay (`WB05`). |
| `(tabs)/profile.tsx` | `PR01` (1) + settings | Donor/Recipient badge, surgery date, deterministic **MELD-Na** calculator card/sheet, reminder toggles, sign out, *"Ask staff"* entry point. |

### Staff Web Dashboard: 25 PNGs → 8 Routes (`apps/staff/hub/app/`)

| Route | PNGs Covered | UX Pattern |
| :--- | :--- | :--- |
| `/login` | `WEB01–WEB03` (3) | Login / Sign-up toggle + inline email verification state. |
| `/overview` | `WEB04` (1) | 4 KPI cards (`Users`, `Donors`, `Recipients`, `Open help requests`) + *"Needs attention"* table. |
| `/users` | `WEB05–WEB07` (3) | Single directory table with `?role=all\|donor\|recipient` tab filter + name search. |
| `/users/[id]` | `WEB08–WEB14-1` (**11**) | 3 tabs (`Summary \| Diet \| Workout`), `Daily \| Weekly \| Monthly` toggle, slide-over drawer for week/month item breakdowns. |
| `/messages` | `WEB15`, `WEB16` (2) | Unified real-time two-pane inbox with `All \| Help Requests (Open \| Resolved)` filter tabs and unread badges. |
| `/food-library` | `WEB17`, `WEB17-1` (2) | Searchable table + *"Add / Edit food"* modal dialog. |
| `/workout-videos` | `WEB18`, `WEB18-1` (2) | Tag-filterable table + *"Add / Edit YouTube video"* modal dialog (no file upload). |
| `/settings` | `WEB19` (1) | Profile, staff roles, default & per-user `daily_targets`, notification prefs, and `audit_logs` activity viewer. |

---

## 3. Database Schema (Ready to Run)

SQL scripts are already created in the repo:
- Forward migration: [20261225000001_livfit_48_screens.sql](file:///d:/seyon_nexa_labs/projects/livfit/supabase/migrations/20261225000001_livfit_48_screens.sql)
- Full dev purge & recreate: [reset_and_recreate.sql](file:///d:/seyon_nexa_labs/projects/livfit/supabase/reset_and_recreate.sql)

### Tables (11)
1. **`profiles`** — `donor` / `recipient` / `admin` / `doctor` / `nutritionist` / `superadmin` roles, `surgery_date`, `paired_user_id`, `latest_meld_score`, `weekly_workout_target`, alert prefs.
2. **`daily_targets`** — global default row (`2200 kcal`, `90g` protein, `280g` carbs, `70g` fat, `5g` salt, `2000ml` fluid) + per-user overrides.
3. **`food_library`** — `name`, `serving_unit`, `calories_kcal`, `protein_g`, `carbs_g`, `fat_g`, **`salt_g`**, **`fluid_ml`**.
4. **`food_logs`** — 5 meal slots (`breakfast`, `morning_snack`, `lunch`, `evening_snack`, `dinner`) with snapshot triggers preserving historical macros.
5. **`workout_videos`** — `category`, `intensity`, `duration_secs`, **`suitable_from_week`**, `video_url` (**YouTube Unlisted links only** — no storage hosting).
6. **`workout_logs`** — `done`/`skipped` entries with snapshot trigger.
7. **`meld_records`** — `inr`, `bilirubin`, `creatinine`, `sodium`, auto-computed UNOS **MELD-Na** score via `calculate_meld_na()`.
8. **`support_threads`** & **`support_messages`** — Realtime chat + help requests (`open`/`resolved`), automatic unread counters.
9. **`notifications`** — in-app alert counts & reminders (Realtime enabled).
10. **`audit_logs`** — staff view/change activity log (`WEB19`).

### Views (7, all `security_invoker = true`) & Security
- `v_user_overview` (`WEB04–WEB08`)
- `v_diet_daily_totals`, `v_diet_weekly_totals`, `v_diet_monthly_totals` (`DT03–05`, `WEB09–11-1`)
- `v_workout_daily_totals`, `v_workout_weekly_totals`, `v_workout_monthly_totals` (`WB06–08`, `WEB12–14-1`)
- Zero-recursion RLS via `SECURITY DEFINER` helpers (`current_user_role()`, `is_staff()`, `is_admin()`) + role-escalation guard trigger.

---

## 4. Tightened 4-Week Execution Roadmap

```mermaid
flowchart LR
    W1["Week 1: DB, Auth & CMS"] --> W2["Week 2: Mobile Core (5 Routes)"]
    W2 --> W3["Week 3: Staff Web (8 Routes)"]
    W3 --> W4["Week 4: QA & Store Launch"]
```

### Week 1 — Foundation, Auth & Staff CMS
- [ ] Run [reset_and_recreate.sql](file:///d:/seyon_nexa_labs/projects/livfit/supabase/reset_and_recreate.sql) in Supabase and promote initial `superadmin`.
- [ ] Verify `pnpm dev --filter @livfit/mobile` bundles cleanly with **NativeWind v5 + Tailwind v4** (`global.css`, `metro.config.js`, `<PortalHost />`).
- [ ] Update `@livfit/lib` TypeScript types & repositories to match the 11 v2 tables and 7 aggregation views.
- [ ] Build/rewire Auth flows: `apps/patient/mobile/app/auth.tsx` (stepper) and `apps/staff/hub/app/login/page.tsx`.
- [ ] Build/rewire CMS screens: `/food-library` (`WEB17`, `WEB17-1`) and `/workout-videos` (`WEB18`, `WEB18-1`) so client can start uploading real content immediately.

### Week 2 — Mobile App (All 5 Routes + UI Polish)
- [ ] Add reusable mobile primitives (`Button`, `Card`, `Input`, `Badge`, `Tabs`, `Sheet`) using **NativeWind v5 + React Native Reusables** (wireframes are functional specs only — do not copy low-fidelity styling).
- [ ] Build/rewire `(tabs)/index.tsx` (macro rings, streak, quick actions).
- [ ] Build/rewire `(tabs)/diet.tsx` (`FoodLogForm` for today/past dates + `Daily | Weekly | Monthly` recall charts).
- [ ] Build/rewire `(tabs)/workouts.tsx` (library grid, filter bottom sheet, YouTube video modal + inline completion overlay, progress charts).
- [ ] Build/rewire `(tabs)/profile.tsx` (profile fields, deterministic MELD-Na calculator, notifications toggle, *"Ask staff"* link).
- [ ] Deliver **Android APK + iOS TestFlight beta** for hands-on client testing.

### Week 3 — Staff Web Dashboard (Remaining 5 Routes)
- [ ] Build `/overview` KPI cards & *"Needs attention"* table (`WEB04`).
- [ ] Build `/users` directory (`All | Donors | Recipients`, search) (`WEB05–07`).
- [ ] Build `/users/[id]` unified view (`Summary | Diet | Workout` + `Daily | Weekly | Monthly` + breakdown drawer) (`WEB08–14-1`).
- [ ] Build unified Realtime `/messages` inbox with `All | Help Requests (Open | Resolved)` filter tabs (`WEB15`, `WEB16`).
- [ ] Build `/settings` (profile, staff roles, default & per-user `daily_targets`, alerts, `audit_logs`) (`WEB19`).

### Week 4 — Cross-Platform QA & Deployment
- [ ] End-to-end verification: mobile food/workout/MELD logs appear live on `/users/[id]`; chat syncs both ways via Realtime; RLS tested across `donor`, `recipient`, `doctor`, `nutritionist`, `admin`.
- [ ] Deploy Staff Web Dashboard (`@livfit/staff`) to client's custom domain on Vercel/Cloudflare Pages.
- [ ] Submit Android `.aab` (Google Play Console) & iOS build (App Store Connect) via Expo EAS + hand over repo & docs.

---

## 5. Confirmed Decisions
- **Merged inbox:** `/help-requests` is merged into `/messages` via filter tabs (**8 Staff Web routes**, **13 routes total**).
- **Video hosting:** **YouTube Unlisted only** — zero file upload or object storage hosting.
- **SQL cleanup note (optional):** The existing [20261225000001_livfit_48_screens.sql](file:///d:/seyon_nexa_labs/projects/livfit/supabase/migrations/20261225000001_livfit_48_screens.sql) still allows `'vimeo'`/`'upload'` in the `video_source_type` enum; can be narrowed to `'youtube'` only when ready.
