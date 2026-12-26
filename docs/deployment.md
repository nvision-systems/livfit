# LIVfit Deployment Guide

Practical step-by-step guide to deploy **Staff Hub (`@livfit/staff`)** and **Mobile (`@livfit/mobile`)**.

---

## 0. Prerequisites (Supabase Backend)

1. Open **Supabase Dashboard → SQL Editor** and run:
   - Fresh/dev database wipe: `supabase/reset_and_recreate.sql`
   - Existing database migration: `supabase/migrations/20261225000001_livfit_48_screens.sql`
2. Promote your first admin account:
   ```sql
   UPDATE public.profiles SET role = 'superadmin' WHERE email = 'you@example.com';
   ```
3. Under **Authentication → URL Configuration**, add your production Staff Hub URL (e.g. `https://staff.yourdomain.com/**`) to **Redirect URLs**.
4. Note your project credentials from **Settings → API**:
   - `NEXT_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`

---

## 1. Deploy Staff Hub (`@livfit/staff`)

### Option A: Vercel (Recommended — Fastest for Next.js 16)

1. Push your repo to GitHub/GitLab.
2. In **Vercel → Add New → Project**, import the `livfit` repository.
3. Configure **Project Settings**:
   - **Framework Preset:** Next.js
   - **Root Directory:** `apps/staff/hub`
   - **Enable:** *"Include source files outside of the Root Directory"* (required for `packages/ui` and `packages/lib`)
   - **Install Command:** `pnpm install`
   - **Build Command:** `pnpm --filter @livfit/staff build`
4. Add **Environment Variables** (Production & Preview):
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
   ```
5. Click **Deploy**.
6. Under **Settings → Domains**, attach your custom domain (e.g. `staff.yourdomain.com`). SSL is provisioned automatically.

### Option B: Cloudflare Pages

1. In **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git**, select the `livfit` repo.
2. Configure build settings:
   - **Root directory:** `apps/staff/hub`
   - **Build command:** `pnpm install && pnpm --filter @livfit/staff build`
   - **Output directory:** `.next` (or configure OpenNext / `@cloudflare/next-on-pages` if using Cloudflare edge runtime)
3. Add the same `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` under **Settings → Environment variables**.
4. Deploy and attach your custom domain under **Custom domains**.

> **Tip:** Make sure `pnpm --filter @livfit/staff build` succeeds locally before pushing.

---

## 2. Deploy Mobile App (`@livfit/mobile`) via Expo EAS

### 2.1 One-Time Setup

```bash
npm install -g eas-cli
eas login
cd apps/patient/mobile
eas build:configure
```

This creates `apps/patient/mobile/eas.json`. Set environment variables for production builds using **EAS Secrets** (never commit `.env`):

```bash
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value "https://<your-project>.supabase.co"
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<your-anon-key>"
```

### 2.2 Android — Google Play Console (`.aab`)

```bash
# From repo root:
pnpm --filter @livfit/mobile exec eas build --platform android --profile production
```

1. EAS generates a signed **Android App Bundle (`.aab`)**.
2. Download the `.aab` from the Expo dashboard (or submit directly):
   ```bash
   pnpm --filter @livfit/mobile exec eas submit --platform android --profile production
   ```
3. In **Google Play Console**, upload to **Internal Testing** first, verify login/logging/chat, then promote to **Production**.

*(For a quick client-installable APK before Play Store, add a `preview` profile with `"buildType": "apk"` in `eas.json` and run with `--profile preview`.)*

### 2.3 iOS — TestFlight & App Store Connect

Requires an **Apple Developer Program** account.

```bash
# From repo root:
pnpm --filter @livfit/mobile exec eas build --platform ios --profile production
```

1. EAS handles certificates/provisioning interactively on the first run.
2. Submit to **TestFlight / App Store Connect**:
   ```bash
   pnpm --filter @livfit/mobile exec eas submit --platform ios --profile production
   ```
3. In **App Store Connect → TestFlight**, add internal/external testers once Apple finishes processing the build.
4. When beta QA passes, attach the build to your App Store release and submit for review.

---

## 3. Post-Deploy Verification Checklist

- [ ] Staff Hub `/login` redirects authenticated staff to `/overview` and blocks `donor`/`recipient` accounts.
- [ ] Creating a food item in `/food-library` (with `salt_g` & `fluid_ml`) shows up in mobile Diet logging.
- [ ] Adding a **YouTube Unlisted** video in `/workout-videos` opens cleanly on mobile (no file upload inputs anywhere).
- [ ] Completing a workout or logging a meal on mobile updates `/users/[id]` on Staff Hub.
- [ ] MELD-Na score calculated on mobile matches `public.calculate_meld_na()` in Supabase.
- [ ] Direct chat & Help Requests sync both ways in `/messages` (`All | Help Requests · Open | Resolved`).
- [ ] RLS verified: donors/recipients can only see their own logs; staff can view assigned records; only admins can read `audit_logs`.
