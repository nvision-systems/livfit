# LIVfit Monorepo

Multi-tenant liver transplant prehab & recovery platform powered by **Turborepo**, **pnpm@9**, **Next.js 16**, **Expo / React Native**, and **Supabase**.

> **Zero-AI Scope:** All features are deterministic and clinically grounded (e.g., standard UNOS MELD-Na formula, YouTube Unlisted workouts only, low-egress Supabase queries).

---

## Architecture Overview

### Applications (`/apps`)

| Package | Path | Dev Port | Description |
|---------|------|----------|-------------|
| `@livfit/web` | `apps/patient/web` | `7000` | Patient Web Portal |
| `@livfit/staff` | `apps/staff/hub` | `7001` | Unified Staff Hub (Admin, Doctor, Nutritionist) |
| `@livfit/mobile` | `apps/patient/mobile` | `8085` | Patient Mobile App (Expo / React Native; strict port lock on Windows) |

### Shared Packages (`/packages`)

- **`@livfit/ui`**: Shared web design system (Tailwind CSS v4 + Radix UI) — `Button`, `Card`, `Badge`, `Input`, `DateInput`, `Label`, `Switch`, `Sidebar`, `Footer`, `YoutubePlayer`, `LoginForm`, `LiverCareIcon`, `toast`, `cn`.
- **`@livfit/lib`**:
  - `src/index.ts` (client-safe entrypoint for mobile & browser; zero Next.js server imports)
  - `src/server.ts` (Next.js server helpers, `createSharedProxy`, `createSupabaseAdminClient`)
  - `src/constants.ts` (canonical `ROLE_LABELS`, `ROLE_MESSAGE_COLORS`, `GENDER_OPTIONS`, `BLOOD_GROUP_OPTIONS`, `SALUTATION_OPTIONS`, `MEAL_TYPE_OPTIONS`, `DEFAULT_DAILY_TARGET`, etc.)
  - `src/validators.ts` (zero-dependency `isValidEmail`, `isValidPhone`, `normalizePhone`, `splitPhone`, `COUNTRY_CODE_OPTIONS`)
  - `src/repositories/livfit.repositories.ts` (low-egress explicit-select repos with `.limit()` caps)
  - `src/supabase/client.ts` (SSR-compatible chunked cookies on web + pluggable `AsyncStorage` on mobile)

---

## Routes

### Patient Web (`@livfit/web`) & Mobile (`@livfit/mobile`)
- **Auth & Onboarding:** `/login`, `/signup` (Recipient/Donor + E.164 contacts + email confirmation), `/forgot-password`, `/onboarding/setup`
- **Core:** `/home` (`Home`), `/nutrition` (`Diet`: `Food Entry | Metrics`), `/workouts` (`Workouts`: `Goal & Log | Videos`), `/messages` (Realtime Care Team chat), `/profile` (Vitals, MELD-Na, reminders, support), `/notifications`

### Staff Hub (`@livfit/staff`)
- `/login` (invite-only; no public signup)
- `/home` (dashboard, org snapshot, activity log)
- `/organizations` (`platform_admin` only)
- `/patients` & `/patients/[id]` (`Summary | Diet | Workout`, care team assignment within same org, CSV export)
- `/messages` (merged inbox including Help Requests; Realtime)
- `/food-library` (food menu, default `Water`, default daily targets, reusable plan templates)
- `/workout-videos` (YouTube Unlisted only, `suitable_from_week`)
- `/team` & `/team/[id]` (admin-only: invites, credentials, granular patient unassign)
- `/settings` (staff profile & credentials, alert toggles, support contact)

---

## Roles & Theme Palettes (Multi-Tenant RBAC)

Access is enforced by Next.js 16 **`proxy.ts`** (`@livfit/lib/src/proxy/auth_logic.ts`) and Supabase **Row-Level Security (`can_view_patient()`)**:

| Role | Access Scope | Accent Color |
|------|--------------|--------------|
| `recipient` | Own records only | Forest Emerald (`#0B4F33`) |
| `donor` | Own records only | Royal Violet (`#5B21B6`) |
| `doctor` | Assigned patients only (`patient_assignments`) | Clinical Navy (`#1E3A5F`) |
| `nutritionist` | Assigned patients only (`patient_assignments`) | Sage Olive (`#4D5E26`) |
| `client_admin` | Own `organization_id` (invites doctors/nutritionists) | Slate Charcoal (`#1F2937`) |
| `platform_admin` | All organizations (invites `client_admin`) | Slate Charcoal (`#1F2937`) |

- **Typography (Web):** `Audiowide` for the `LIVFIT` logo (`font-logo`), `Outfit` for body text (`font-sans`), `JetBrains Mono` for monospace.
- **Display date format:** `dd-MMM-yyyy` (ISO `YYYY-MM-DD` for DB/API/date inputs).

---

## Database Setup (Supabase)

- **Authoritative schema:** [`supabase/reset_and_recreate.sql`](supabase/reset_and_recreate.sql) (full idempotent schema, RLS helpers, triggers, views, Realtime publication, `livfit-care` org seed, and `Water` seed).
- **Staff role accounts:** Create users in **Supabase Dashboard → Authentication → Users** first (or via SQL); `reset_and_recreate.sql` automatically promotes `seyonnexalabs@gmail.com` (`platform_admin`) and `admin@livfit.app` (`client_admin`) when present.
- **Low-egress design:** Explicit column selects, `.limit()` caps, single-row JSONB `diet_plan_templates`, and snapshot columns (`food_name_snapshot`, `video_title_snapshot`, `sender_name`, `sender_role`).

---

## Getting Started

### Prerequisites
- Node.js (LTS)
- `pnpm@9` (`npm install -g pnpm`)

### Install
```bash
pnpm install
```

### Environment Variables (Single Root `.env`)
Configure a single root `.env` (gitignored; do not create app-level `.env` copies):
```env
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
# Server-only (Staff Hub /api/invites)
SUPABASE_SERVICE_ROLE_KEY=...
```

### Run Development Servers
```bash
pnpm dev --filter @livfit/web      # Patient Web (port 7000)
pnpm dev --filter @livfit/staff    # Staff Hub (port 7001)
pnpm dev --filter @livfit/mobile   # Mobile Expo (port 8085)
```

### Build & Maintenance
```bash
pnpm build --filter @livfit/web
pnpm build --filter @livfit/staff
pnpm lint
pnpm kill    # Stop lingering Node processes (Windows)
pnpm clean   # Remove build & cache folders (.next, .turbo, dist)
```

---

## Deployment

### Vercel (2 Projects)
1. **Patient Web:** Root Directory `apps/patient/web` — set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. **Staff Hub:** Root Directory `apps/staff/hub` — set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
- Enable **"Include source files outside of the Root Directory"** on both projects so they can resolve `packages/`.

### Mobile (Expo EAS)
```bash
pnpm --filter @livfit/mobile exec eas build --platform android
pnpm --filter @livfit/mobile exec eas build --platform ios
```

---

## Testing
See [`TESTING.md`](TESTING.md) for the end-to-end verification checklist across Auth, RBAC, Diet, Workouts, Messages, Notifications, and Vitals.
