# LIVfit End-to-End Test Plan

> **Environment:** Supabase live project + Vercel (`@livfit/staff`, `@livfit/web`) + Expo (`@livfit/mobile`).
> **Display date format:** `dd-MMM-yyyy` (ISO `YYYY-MM-DD` for DB/API/inputs).
> **Roles (6 canonical):** `platform_admin`, `client_admin`, `doctor`, `nutritionist`, `donor`, `recipient`.

---

## 0. Pre-flight Checks

| # | Check | Status | Notes |
|---|-------|--------|-------|
| 0.1 | `supabase/reset_and_recreate.sql` executed cleanly on target DB | [ ] | Includes `livfit-care` org seed, `Water` seed, vitals, staff credentials, snapshots |
| 0.2 | `seyonnexalabs@gmail.com` (`platform_admin`) & `admin@livfit.app` (`client_admin`) exist in `auth.users` & `public.profiles` | [ ] | Verified via SQL `SELECT email, full_name, role, organization_id FROM public.profiles;` |
| 0.3 | Root `.env` contains `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `PUBLISHABLE_KEY`) + `EXPO_PUBLIC_*` | [x] | Verified (note: `SUPABASE_SERVICE_ROLE_KEY` not yet in root `.env`) |
| 0.4 | Vercel env vars set & redeployed for **Staff Hub** (`+ SUPABASE_SERVICE_ROLE_KEY`) and **Patient Web** | [ ] | Required so `isSupabaseConfigured === true` at build time |
| 0.5 | `packages/ui/src/icons/LiverCareIcon.tsx` tracked & pushed (`.gitignore` `Icon?` removed) | [x] | Removed `Icon?` from `.gitignore`; ensure pushed to `main` |

---

## 1. Auth, Onboarding & Sessions

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 1.1 | Staff Hub | Sign in as `client_admin` at `/login` | Toast says `"Welcome back!"` (not `"Authorized as..."`), redirects to `/home` | [ ] |
| 1.2 | Staff Hub | Refresh `/home` and navigate to `/patients` | Stays logged in (SSR cookies synced via `proxy.ts`) | [ ] |
| 1.3 | Staff Hub | Sign in as `doctor` / `nutritionist` and open `/team` or `/team/[id]` directly | Redirected to `/home` by `proxy.ts` | [ ] |
| 1.4 | Staff Hub | Click Sidebar **Sign Out** | Calls `supabase.auth.signOut()`, clears cookies, returns to `/login` | [ ] |
| 1.5 | Patient Web | Open `/signup`, test invalid email & short phone | Inline validation errors shown before submit | [ ] |
| 1.6 | Patient Web | Sign up as `Donor` with E.164 country code + emergency contact | Account created under `livfit-care`; email confirmation notice shown | [ ] |
| 1.7 | Patient Web | Confirm email link, sign in at `/login` | Auto-redirected to `/onboarding/setup` (`onboarding_completed = false`) | [ ] |
| 1.8 | Patient Web | Save role & optional surgery date on `/onboarding/setup` | Sets `onboarding_completed = true`, redirects to `/home` | [ ] |
| 1.9 | Patient Mobile | Sign up as `Recipient` with E.164 contacts | Validation works, `CountryCodePicker` renders crisply (`StyleSheet`) | [ ] |
| 1.10 | Patient Mobile | Sign in on device, completely close & reopen app | Stays signed in via `AsyncStorage`; role theme matches (`#0B4F33` / `#5B21B6`) | [ ] |
| 1.11 | Patient Mobile | Verify `login.tsx` and `signup.tsx` styling | Clean `StyleSheet` layout, no unstyled NativeWind gaps | [ ] |

---

## 2. Multi-Tenant RBAC, Team & Assignments

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 2.1 | Staff Hub | On `/team`, invite a `doctor` and a `nutritionist` | Created in `public.profiles` with correct `role` & `organization_id = livfit-care` (NOT `recipient`) | [ ] |
| 2.2 | Staff Hub | Non-admin calls `POST /api/invites` | Returns `403 Forbidden` | [ ] |
| 2.3 | Staff Hub | On `/team`, edit staff `salutation`, `degree`, `position`, `phone` | Persists and displays in `/team` table & `/team/[id]` | [ ] |
| 2.4 | Staff Hub | On `/patients`, test filter tabs (`All \| Recipients \| Donors \| Needs team`) | Live counts & canonical tab colors (`#0B4F33`, `#5B21B6`, `#B45309`) | [ ] |
| 2.5 | Staff Hub | Assign Doctor & Nutritionist to a patient from `/patients` | Dropdown lists only staff in the same `organization_id` | [ ] |
| 2.6 | Staff Hub | Sign in as Doctor / Nutritionist and open `/patients` | Sees **only** assigned patients (RLS `can_view_patient()`) | [ ] |
| 2.7 | Staff Hub | On `/team`, click a staff member's **Patients** count → **Unassign** 1 patient | Removes only that patient assignment and decrements count live | [ ] |
| 2.8 | Staff Hub | Click **Export CSV** on `/patients` | Exports filtered rows including assigned Care Team names | [ ] |

---

## 3. Diet Tracker & Plans

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 3.1 | Staff Hub | On `/food-library`, verify default targets, `Water` item, and plan template CRUD | All save & reload cleanly | [ ] |
| 3.2 | Staff Hub | On `/patients/[id]` → **Diet**, apply a template / start a new plan / extend `+7d` | Plan pill shows `Day X of Y · % · Ends dd-MMM-yyyy` | [ ] |
| 3.3 | Web & Mobile | Open **Diet** → `Food Entry` tab, step dates | Past & today editable; tomorrow+ strictly locked | [ ] |
| 3.4 | Web & Mobile | Tap `+ Add food` → search, add item (`step = 1`), add custom off-menu food, save | Saves with salt/fluid preview; `Assigned vs Eaten` updates | [ ] |
| 3.5 | Web & Mobile | Tap `+200 ml water` | Adds 1 Water glass (`0 kcal`, `200 ml`) immediately | [ ] |
| 3.6 | Web & Mobile | Tap pencil (Edit) on a logged food item | Opens swap-only modal (change food item or delete) | [ ] |
| 3.7 | Web & Mobile | Switch to `Metrics` tab | Date stepper & daily target strip hidden; charts render | [ ] |

---

## 4. Workouts & Videos

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 4.1 | Staff Hub | On `/workout-videos`, add/edit a YouTube Unlisted video (`suitable_from_week`) | No file upload input; thumbnail resolves properly | [ ] |
| 4.2 | Staff Hub | On `/patients/[id]` → **Workout**, set `weekly_workout_target` & assign video | Reflected on Patient Web & Mobile | [ ] |
| 4.3 | Web & Mobile | Open **Workouts** → `Goal & Log` tab | Weekly goal pill updates; assigned routine shows `Done / Skip / Undo` | [ ] |
| 4.4 | Web & Mobile | Switch to `Videos` tab | 16:9 YouTube thumbnails with metadata; tap opens focus modal | [ ] |

---

## 5. Messages & Notifications

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 5.1 | Web & Mobile | Patient sends a message | Appears live via Realtime on assigned care team & `client_admin` `/messages` | [ ] |
| 5.2 | Staff Hub | Unassigned Doctor / Nutritionist checks `/messages` | Cannot see unassigned patient threads | [ ] |
| 5.3 | Web & Mobile | Staff replies | Patient sees sender name & role color immediately (`sender_name`/`sender_role` snapshots, 0 extra HTTP egress) | [ ] |
| 5.4 | Web & Mobile | Open **Notifications** | Shows local diet reminders (5 slots collapsed when missed), workout reminder (after 17:00), and Realtime alerts | [ ] |

---

## 6. Profile, Vitals & UI Polish

| # | App | Test Case | Expected Result | Status |
|---|-----|-----------|-----------------|--------|
| 6.1 | Web & Mobile | Edit `full_name`, `gender`, `date_of_birth`, `blood_group`, `height_cm`, `weight_kg`, `surgery_date`, E.164 phones | Saves cleanly; live Age & BMI display; visible on Staff Hub `/patients/[id]` | [ ] |
| 6.2 | Web & Mobile | Run MELD-Na calculator | Deterministic UNOS score saved & updated on Home & header | [ ] |
| 6.3 | Staff Hub | Edit `/settings` (`salutation`, `degree`, `position`, phone, alert toggles) | Saves cleanly & updates `/team` | [ ] |
| 6.4 | Web & Staff | Verify typography & branding | `LIVFIT` logo uses **Audiowide**, body text uses **Outfit** | [ ] |
| 6.5 | Web & Mobile | Verify **Donor** vs **Recipient** theme | Donor = Royal Violet (`#5B21B6`), Recipient = Forest Emerald (`#0B4F33`) across header, tabs, and buttons | [ ] |
| 6.6 | Web & Staff | Verify `<Footer />` placement | Shown **only** on Staff `/settings` and Patient `/profile` | [ ] |

---

## Issue Log

| # | Test ID | App | Issue | Severity | Status |
|---|---------|-----|-------|----------|--------|
| 1 | | | | | |
