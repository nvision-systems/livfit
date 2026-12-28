# LIVfit Deployment Guide

Step-by-step instructions for deploying **Patient Web**, **Staff Hub**, **Supabase**, and **Patient Mobile** (Android & iOS).

---

## 1. Environment Variables

Configure these keys in your hosting provider (and in a single root `.env` for local development — never commit secrets):

| Variable                        | Web         | Staff Hub | Mobile   | Notes                                                                   |
| ------------------------------- | ----------- | --------- | -------- | ----------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Required    | Required  | —        | Supabase project URL                                                    |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Required    | Required  | —        | Supabase anon / publishable key                                         |
| `NEXT_PUBLIC_SITE_URL`          | Recommended | —         | —        | Used by `sitemap.xml` & `robots.txt` (defaults to `https://livfit.app`) |
| `SUPABASE_SERVICE_ROLE_KEY`     | —           | Required  | —        | Server-only; required for `POST /api/invites` email invites             |
| `EXPO_PUBLIC_SUPABASE_URL`      | —           | —         | Required | Supabase project URL                                                    |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | —           | —         | Required | Supabase anon / publishable key                                         |

> Never commit `SUPABASE_SERVICE_ROLE_KEY` or `EXPO_TOKEN` to git. Pass `EXPO_TOKEN` via `$env:EXPO_TOKEN` only in CI/local shells.

---

## 2. Database (Supabase)

1. Run [`supabase/reset_and_recreate.sql`](supabase/reset_and_recreate.sql) in **Supabase SQL Editor** for fresh environments (preserves `auth.users`).
2. Create initial staff accounts in **Supabase Dashboard → Authentication → Users** first (or via SQL), then re-run the promotion statements in `reset_and_recreate.sql` for `seyonnexalabs@gmail.com` (`platform_admin`) and `admin@livfit.app` (`client_admin`).
3. **Do not** run `supabase/seed_demo.sql` in production.

---

## 3. Web Apps (Vercel — 2 Projects)

1. **Patient Web (`@livfit/web`)**
   - Root Directory: `apps/patient/web`
   - Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`
   - Enable **"Include source files outside of the Root Directory"** so `packages/` resolves.
2. **Staff Hub (`@livfit/staff`)**
   - Root Directory: `apps/staff/hub`
   - Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - Enable **"Include source files outside of the Root Directory"**.

---

## 4. Mobile App (`@livfit/mobile` — Expo SDK 58)

Run all commands below from `apps/patient/mobile` (or use `pnpm --filter @livfit/mobile exec ...` from the repo root).

> **Important (Windows + pnpm monorepo):**
>
> - **Do not** use `npx expo ...` (hits a pnpm `.bin` shim path bug). Use `pnpm exec expo ...` or `node .\node_modules\expo\bin\cli ...`.
> - **Do not** use the deprecated global `expo-cli` (`expo ...`). You can uninstall it with `npm uninstall -g expo-cli`.

### Expo Go (Live Preview on Phone)

Because `expo-dev-client` is installed, pass **`--go`** so Expo starts in Expo Go mode instead of custom dev-client mode:

```powershell
# Recommended (works over any Wi-Fi / firewall / mobile data)
pnpm --filter @livfit/mobile exec expo start --go --tunnel --port 8085 --clear
```

- Press **`s`** in the terminal at any time to toggle between Dev Client and Expo Go mode.
- Scan the QR code inside the **Expo Go** app (do **not** open the tunnel URL directly in Chrome).

### Android — EAS Preview APK (Cloud Build, Recommended)

Creates a downloadable `.apk` you can install directly on any Android phone (no Android Studio required):

```powershell
cd apps\patient\mobile

# 1. Authenticate (use Google/browser login or set $env:EXPO_TOKEN — never commit tokens)
eas login

# 2. Build preview APK (uses "buildType": "apk" from eas.json)
eas build --platform android --profile preview

# 3. Build production AAB for Google Play (autoIncrement enabled)
eas build --platform android --profile production
```

### Android — Local Preview APK (Windows PowerShell, No Cloud)

**One-time setup:**

1. Install **Android Studio** (with **Android SDK** + **Android SDK Platform-Tools**) and **JDK 17+**.
2. Set Windows environment variables (if not already set):
   - `ANDROID_HOME` → `C:\Users\<You>\AppData\Local\Android\Sdk`
   - `JAVA_HOME` → path to your JDK 17+ folder (e.g. `C:\Program Files\Eclipse Adoptium\jdk-17...`)

```powershell
cd apps\patient\mobile

# 1. Generate the native android/ folder (does NOT build an APK)
pnpm exec expo prebuild --platform android
# or bypass .cmd shim directly:
node .\node_modules\expo\bin\cli prebuild --platform android

# 2. Build the release APK locally
cd android
.\gradlew.bat assembleRelease
# Output: android\app\build\outputs\apk\release\app-release.apk

# 3. Install on a USB-connected Android phone (or copy the APK manually)
adb install app\build\outputs\apk\release\app-release.apk
```

Or via EAS locally (**macOS / Linux / WSL2 only** — not supported in native Windows PowerShell):

```bash
eas build --platform android --profile preview --local
```

### iOS

> **Windows limitation:** iOS `.app` / `.ipa` binaries cannot be compiled locally on Windows because Apple's Xcode and iOS SDK require macOS.

- **Local preview on a real iPhone from Windows (no Mac, no cloud):**
  1. Start dev server: `pnpm --filter @livfit/mobile exec expo start --go --tunnel --port 8085`
  2. Scan the QR code with **Expo Go**.
- **iOS Simulator build (Mac with Xcode only, free, no Apple Developer account):**
  ```bash
  eas build --platform ios --profile ios-simulator --local
  ```
- **Real iPhone Ad Hoc `.ipa` preview (EAS cloud, works from Windows):**
  - Requires a paid Apple Developer account (\$99/year) + registering each device UDID once:
  ```powershell
  eas device:create
  eas build --platform ios --profile preview
  ```
- **TestFlight / App Store (EAS cloud):**
  ```powershell
  eas build --platform ios --profile production
  eas submit --platform ios
  ```

### Mobile Troubleshooting

| Issue                                                                               | Cause                                                        | Fix                                                                                                  |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `Cannot find module '...\node_modules\.pnpm\expo@...\bin\cli'`                      | `npx expo` hits broken pnpm `.cmd` shim path                 | Use `pnpm exec expo ...` or `node .\node_modules\expo\bin\cli ...`                                   |
| `The global expo-cli package has been deprecated`                                   | Old global `expo-cli` shadows local CLI                      | Run `npm uninstall -g expo-cli` and use `pnpm exec expo ...`                                         |
| `[redirect middleware]: Unable to determine redirect location for runtime 'custom'` | `expo-dev-client` triggers custom runtime instead of Expo Go | Pass `--go` flag or press `s` in terminal                                                            |
| `failed to deserialize; expected ... Specifier, found ()`                           | `lightningcss` > `1.30.1` breaks `react-native-css`          | Already pinned to `1.30.1` in `package.json`; run with `--clear`                                     |
| `ConfigError: Configuration contains string/RegExp pattern`                         | `@expo/metro-config@58` calls Babel without `filename`       | Already fixed in `babel.config.js` using a function predicate                                        |
| `ERR_PNPM_EPERM` on rename during `pnpm install`                                    | Running dev server holds open files in `node_modules`        | Stop servers (`pnpm kill` / `Ctrl+C`), then re-run `pnpm install`                                    |
| `Linking did not produce an initial navigation state`                               | Mismatched `expo-linking` / `expo-router` SDK versions       | Keep `expo`, `expo-router`, `expo-linking`, `expo-symbols`, `react-native-screens` aligned to SDK 58 |

---

## 5. Google Play Store Release (Android — Local, 0 EAS Quota)

> **Account note:** An Apple Developer account only covers iOS. Google Play requires a separate **Google Play Console** account (\$25 one-time fee).

1. **Create Google Play Console account** at https://play.google.com/console.
2. **Generate an upload keystore (once — back it up safely, never commit to git):**
   ```powershell
   keytool -genkeypair -v -storetype PKCS12 -keystore livfit-upload.keystore -alias livfit-key -keyalg RSA -keysize 2048 -validity 10000
   ```
3. **Configure signing** in `apps/patient/mobile/android/app/build.gradle`:
   - Add your keystore path and passwords under `signingConfigs.release` (read them from environment variables or a gitignored `keystore.properties` file).
   - Point `buildTypes.release.signingConfig` to `signingConfigs.release`.
4. **Build the signed App Bundle (`.aab`)** — Play Store requires `.aab`, not `.apk`:
   ```powershell
   cd apps\patient\mobile\android
   .\gradlew.bat bundleRelease
   # Output: android\app\build\outputs\bundle\release\app-release.aab
   ```
5. **Create the app in Google Play Console:**
   - Package name: **`app.livfit.patient`** (matches `apps/patient/mobile/app.json`).
   - Complete **Store Listing** (icon, feature graphic, screenshots, description).
   - Add **Privacy Policy URL**: `https://<your-domain>/privacy`.
   - Complete **Data Safety** (account info, health & fitness tracking data, encrypted in transit) and **Content Rating**.
6. **Upload & test:**
   - Upload `app-release.aab` to **Internal testing** first to verify on real devices.
   - *(Personal accounts created after Nov 2023 must run **Closed testing** with **12 testers opted in for 14 days** before unlocking Production. Organization accounts skip this requirement.)*
   - Promote to **Production** for review.

---

## 6. Apple App Store / TestFlight Release (iOS)

> Requires a paid **Apple Developer account** (\$99/year). From Windows, run via **EAS Cloud** (local iOS builds require macOS + Xcode).

```powershell
cd apps\patient\mobile

# 1. Authenticate with Expo (use browser login or $env:EXPO_TOKEN — never commit tokens)
eas login

# 2. Build production .ipa (uses bundleIdentifier: app.livfit.patient & autoIncrement)
eas build --platform ios --profile production

# 3. Upload to App Store Connect / TestFlight
eas submit --platform ios
```

In **App Store Connect**:
- Verify Bundle ID **`app.livfit.patient`**.
- Add **Privacy Policy URL** (`https://<your-domain>/privacy`), **App Privacy** nutrition labels (health/contact data), screenshots, and description.
- Add testers in **TestFlight** first, then submit for App Store review.

---

## 7. Pre-Launch Checklist

- [ ] `SUPABASE_SERVICE_ROLE_KEY` and `NEXT_PUBLIC_SITE_URL` set in production.
- [ ] Production Supabase schema matches `supabase/reset_and_recreate.sql`.
- [ ] Legal review completed for `/privacy` and `/terms` on Patient Web (update `support@livfit.app` if needed).
- [ ] Rotate any previously exposed `EXPO_TOKEN`.
- [ ] Verify end-to-end flows in [`TESTING.md`](TESTING.md).
