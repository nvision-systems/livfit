# LIVfit — Client Quotation & Statement of Work (SOW)

**Prepared by:** [theStratup.com](https://theStratup.com)  
**Contact:** [info@theStratup.com](mailto:info@theStratup.com) | +91 8681000050  
**Scope:** Complete **Zero-AI, Multi-Tenant** Liver Transplant Prehab & Recovery Platform  
**Platforms:** Android & iOS Mobile App + Patient Web Portal + Staff Web Hub  
**Timeline:** **4 Weeks** (turnkey delivery)

---

## 1. Milestone Pricing & Deliverables

| Phase / Deliverable                                 | Timeline    |  Price (INR)  | Price (USD) | Included Scope                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| :-------------------------------------------------- | :---------- | :-----------: | :---------: | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Milestone 1: Backend, Multi-Tenant RBAC & CMS**   | Week 1      |    ₹25,000    |    \$300    | Supabase PostgreSQL schema (13 tables + 7 `security_invoker` views), zero-recursion RLS (`can_view_patient()`), Supabase Auth (email/password, verification, invite-only staff), `organizations` & `patient_assignments`, deterministic UNOS **MELD-Na** formula, Staff CMS (`/food-library` with `salt_g` & `fluid_ml`, `/workout-videos` **YouTube Unlisted only**).                                                                                                                                            |
| **Milestone 2: Patient Mobile App (Android & iOS)** | Week 2      |    ₹45,000    |    \$540    | Consolidated **5-route** Expo app with NativeWind v5 + Tailwind v4 + `react-native-gifted-charts`: Auth & post-signup role onboarding (`Recipient` Forest Emerald / `Donor` Deep Teal), Home dashboard, Diet (5 meal slots, past-day edit, Daily/Weekly/Monthly recall charts), Workouts (intensity & `suitable_from_week` filter sheet, YouTube-only modal, Progress charts), Profile & **MELD-Na** calculator, Care Team chat.                                                                                  |
| **Milestone 3: Staff Web Hub & Patient Web Parity** | Week 3      |    ₹40,000    |    \$480    | **Staff Hub** (Next.js 16 + Tailwind v4 + Radix UI + Recharts): `/overview`, `/organizations` (`platform_admin`), `/users`, `/users/[id]` (`Summary \| Diet \| Workout` + Daily/Weekly/Monthly charts), unified `/messages` inbox (direct chat + Help Requests `Open \| Resolved`), `/invites` (invite-only doctors/nutritionists/client admins), `/settings` (default `daily_targets`, alerts, `audit_logs`). **Patient Web Portal** mirrored in parity with Mobile (5 core sections + MELD-Na + role palettes). |
| **Milestone 4: QA, Store & Web Deployment**         | Week 4      |    ₹15,000    |    \$180    | End-to-end cross-platform testing, RLS verification across all 6 roles, Staff Hub & Patient Web deployment (Vercel / Cloudflare Pages with custom SSL domain), Android `.aab` (Google Play Console) & iOS build (TestFlight / App Store Connect) via Expo EAS, deployment docs & source handover.                                                                                                                                                                                                                 |
| **Total Turnkey Package**                           | **4 Weeks** | **₹1,25,000** | **\$1,500** | **3 Platforms (Mobile + Patient Web + Staff Hub) • All 48 Functional Flows Consolidated into 13 Core Routes**                                                                                                                                                                                                                                                                                                                                                                                                     |

> _Optional Ultra-Lean MVP: Defer Patient Web to Phase 2 (-₹30,000 / -\$360) → **₹95,000 / \$1,140** for Mobile + Staff Hub only._  
> _USD equivalents are indicative (~₹83.3/USD). Adjust as needed for taxes/GST or exchange rate._

---

## 2. Key Technical & Cost Advantages

- **Zero-AI, Deterministic Scope:** No recurring LLM/API token bills; UNOS **MELD-Na** is computed deterministically in both database and app.
- **Zero Video Hosting Costs:** Workout videos use **YouTube Unlisted** links only — no encoding, CDN, or object storage egress bills.
- **Shared Tailwind v4 Design System:** Single-source role palettes (`tokens.css`) across Mobile, Patient Web, and Staff Hub:
  - `recipient`: Forest Emerald (`#0B4F33`)
  - `donor`: Deep Teal (`#0F5C5C`)
  - `doctor`: Clinical Navy (`#1E3A5F`)
  - `nutritionist`: Sage Olive (`#4D5E26`)
  - `client_admin` / `platform_admin`: Slate Charcoal (`#1F2937`)
- **Multi-Tenant Security:** `platform_admin` manages all clinics; `client_admin` manages their own organization & invites; `doctor` and `nutritionist` access **assigned patients only**; `donor` and `recipient` access **own records only**.
- **Near-Zero Running Cost:** Runs comfortably on free tiers of Supabase (500 MB DB, 50k MAU), Vercel/Cloudflare Pages, and Expo EAS during early launch.

---

## 3. Payment Schedule (Suggested)

- **30% Kickoff** — on project start (Milestone 1 begins)
- **30% Mobile Beta** — on Android/iOS demo delivery (Milestone 2 complete)
- **25% Web Portals** — on Staff Hub & Patient Web staging review (Milestone 3 complete)
- **15% Launch & Handover** — on production deployment & store submission (Milestone 4 complete)

---

## 4. Client-Provided Items / Exclusions

- **Client accounts required:** Google Play Console (\$25 one-time), Apple Developer Program (\$99/year), custom domain DNS, Supabase project, and SMTP provider for auth/invite emails (e.g. Resend / Brevo).
- **Content:** Real food items, YouTube Unlisted workout URLs, and privacy policy / terms URLs are uploaded by the client via Staff Hub CMS.
- **Out of scope for Phase 1:** AI features, direct video file upload/hosting, blog/learning CMS (held in pipeline for Phase 2), and payment gateway/billing.
