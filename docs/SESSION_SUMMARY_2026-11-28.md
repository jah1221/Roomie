# Roomie — Session Summary, Security Plan & Next Steps
**Date:** 2026-11-28  
**Branch:** `main` (`origin` → `https://github.com/jah1221/Roomie.git`)  
**Latest Verified Commit:** `9f0e270` (**GitHub Actions CI: Passing / Green**)

---

## 1. What We Built Today

### Backend, AI & Core Workflows (`7bb765f`)
- **Live Gemini Vision Schedule Extraction:** Updated `apps/api/src/lib/schedule-extractor.ts` to `gemini-flash-latest` and tuned prompts to extract **both course code and full subject name** (e.g., `CS 101 - Data Structures & Algorithms`).
- **Instant Tenant Invite Join (No Homeowner Approval):** Updated `POST /households/join` to create `ACTIVE` memberships immediately (enforcing the 10-member cap atomically) and notify the homeowner; activated legacy `PENDING` membership rows in local PostgreSQL.
- **Strict Homeowner vs. Tenant Role Separation:** Blocked manager-only homeowners (`!participatesInChores`) from creating or responding to chore reassignments (`403 TENANTS_ONLY_REASSIGNMENT`).
- **Smart Schedule-Aware Reassignment & Heavy-Chore Deferral:**
  - Added `GET /assignments/:id/reassign-candidates` (ranks roommates by real schedule availability, detects `allBusy` + `canDeferWhenAllBusy` for Heavy 3-pt chores).
  - Added `DEFER_TOMORROW` and `DEFER_NEXT_WEEK` alternatives for Heavy (3-pt) unresolved chores in `@roomie/fairness-engine`.
  - Added `GET /households/:id/change-requests` so receiving tenants immediately see incoming reassignment requests and can tap **Approve & Take** or **Decline**.
- **Cross-Origin Image Serving:** Configured `helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })` so proof photos load cleanly across PWA/API domains.

### Mobile, PWA & Usability (`6f2ea2c`)
- **Camera & Photo Library Support:** Added `takeLocalPhoto` and `selectLocalPhoto` (with base64 bridge to `/uploads/proof-photo` and `/schedules/ai-extract`), plus `cameraPermission` in `apps/mobile/app.json`.
- **Responsive Mon–Sun 12-Hour Schedule:** Converted schedule display and parsing to **12-hour AM/PM** (no military time), grouped **Monday → Sunday**, showing course code + subject name, tuned for **iPhone 13 mini (`< 390pt`)**.
- **Homeowner Unit Monitor Fix:** Moved Unit Monitor out of hidden tab `(owner)/unit-detail.tsx` into top-level Stack route `apps/mobile/src/app/unit-monitor.tsx` (`/unit-monitor`).
- **1-Tap Copyable Invite Codes (Homeowner-Only):** Added `copyTextToClipboard` / `shareInviteCode` with instant green **`✓ Copied!`** feedback and `selectable` code text across Homeowner Dashboard, Unit Details, and Admin Household view (hidden from Tenants for instant-join security).
- **Progressive Web App (PWA) Support:** Added `public/manifest.json`, `public/sw.js`, `src/app/+html.tsx`, `192×192` / `512×512` / `180×180` icons, and `PwaInstallBanner` (1-tap Install on Android/Desktop Chrome, 2-step Share → Add to Home Screen guide on iPhone Safari) while keeping Expo Go 100% intact.

### Playful Minimalist Claymorphism UI & 3D Assets (`a41c072`)
- **Custom 3D Clay Artwork:** Generated and cleanly cut out transparent PNGs in Roomie's warm pastel palette:
  - `roomie-wordmark-3d.png` (3D clay **ROOMIE** title)
  - `roomie-house-scene-3d.png` (3D clay house + calendar + broom + mop + bucket)
  - `roomie-clay-broom.png`, `roomie-clay-dustpan.png`, `roomie-clay-calendar.png`, `roomie-clay-fairness.png`
- **Launch & Onboarding Animations:**
  - Centered 3D clay house splash (`startup-gate.tsx`) that smoothly spring-glides up into the Welcome screen (`(main)/index.tsx`).
  - 3 animated clay onboarding slides: live sweeping broom & dustpan (`sweeping-clay-animation.tsx`), floating calendar, and floating fairness scale (`floating-clay-illustration.tsx`).
- **Unified Clay Design System:** Upgraded `radii.ts`, `Card`, `Button`, `TextField`, `SegmentedPills`, `StatusChip`, `EmptyState`, `AppHeader`, `AppScreen` (organic warm corner curves), rounded clay bottom tab bars (`(dorm)` & `(owner)`), and tap-to-zoom `PhotoLightboxModal`.
- **Redesigned Key Screens:** Welcome, Login/Auth (custom golden clay Remember Me toggle, highlighted `"home"` heading, mail & shield icons), Homeowner Dashboard (greeting bar, Mon–Sun strip, filter pills, signature golden action bar with `↗`), Unit Details (circular progress ring + side-by-side info pills), and Tenant Home.

### CI/CD & Documentation (`ee01193`, `939cec3`, `9f0e270`)
- Added `.github/workflows/ci.yml` (passing green on GitHub Actions: installs deps, builds shared packages, runs `prisma:generate`, verifies `build:web`, runs all 4 typechecks + 32 automated tests).
- Added `render.yaml` (free Render API blueprint) and `apps/mobile/vercel.json` (free Vercel PWA config).
- Generated downloadable end-to-end flowchart PNG at `docs/roomie-workflow-flowchart.png`.

---

## 2. Where We Left Off
- **Git / GitHub:** All code changes are cleanly split into logical commits and pushed to `origin main` (latest: `9f0e270`, GitHub Actions CI **Success**).
- **Local Uncommitted Files:** Only `docs/roomie-workflow-flowchart.png` and this `docs/SESSION_SUMMARY_2026-11-28.md` (commit whenever ready).
- **Local Stack:** Docker `roomie-postgres` is running; `apps/api` runs via `pnpm run dev:api`; `apps/mobile/dist` is freshly built and ready to preview with `npx serve -s apps/mobile/dist -l 3000` or Expo Go (`pnpm --filter @roomie/mobile exec expo start --clear`).
- **Test Status:** **32 / 32 automated tests passing**, **0 TypeScript errors** across all 4 workspace packages.

---

## 3. Security Hardening Plan (Before Public Deployment)

| Priority | Item | Why It Matters | Concrete Implementation |
| --- | --- | --- | --- |
| **P0** | **Cloud Proof Photo Storage** | Render's free tier wipes local `uploads/` on restart/sleep | Move `/uploads/proof-photo` to free **Supabase Storage** or **Cloudinary** with signed/public URLs and size/type limits. |
| **P0** | **Strict CORS Allowlist** | `app.use(cors())` currently allows any origin (`*`) | Add `CORS_ORIGINS` env var (Vercel PWA URL + `http://localhost:3000` / `8081`) and reject unknown origins in production. |
| **P0** | **OTP & Auth Rate Limiting** | Protects Gmail SMTP quota (~500/day) & blocks brute-force OTP guessing | Add `express-rate-limit` on `POST /auth/request-otp` (e.g., 5 req / 15 min per IP + per email) and `POST /auth/verify-otp` (10 req / 15 min). |
| **P1** | **Upload Validation & Size Cap** | Prevents malformed/oversized files or spoofed MIME types | Validate image magic bytes (JPEG/PNG/WebP), enforce max 5 MB per upload, and strip EXIF metadata on upload. |
| **P1** | **Production JWT & Cookie/Token Hygiene** | Keeps sessions safe in production | Ensure `JWT_SECRET` is a strong random 64-byte secret (auto-generated in `render.yaml`), verify refresh token rotation/revocation on logout, and enforce HTTPS-only API URLs in production. |
| **P2** | **Authorization & Privacy Audit** | Guarantees tenants/homeowners can never read another unit's data | Add API integration tests verifying cross-household access returns `403`/`404` on `/change-requests`, `/evidences`, `/schedules`, and `/plans`. |
| **P2** | **AI Cost / Abuse Guard** | Prevents spamming Gemini Vision API quota | Rate-limit `POST /households/:id/schedules/ai-extract` (e.g., 10 scans/hour per user). |

---

## 4. Next UI Refinements Plan

1. **Auth Flow Consistency (`verify.tsx` & `profile.tsx`):**
   - Polish the 6-digit OTP input into 6 individual recessed clay digit boxes with auto-advance and paste support.
   - Give the Profile avatar/color picker the same soft clay squircle frame as the Welcome & Login screens.
2. **Schedule Screen (`(dorm)/schedule.tsx`):**
   - Give each Monday–Sunday day section a subtle pastel clay day badge and crisp AM/PM time pills.
   - Add a clean animated loading state while Gemini Vision analyzes a schedule photo.
3. **Fairness & Members Screens (`(dorm)/fairness.tsx`, `members.tsx`, `(owner)/evidences.tsx`):**
   - Add animated progress bars on the 4-week rolling fairness chart and empty-state illustrations.
   - Add a quick filter/badge for **Pending Reassignment Votes** right on the Fairness tab icon so receiving tenants never miss a request.
4. **Owner Account & Household Create/Join (`owner-account.tsx`, `household/create.tsx`, `household/join.tsx`):**
   - Match the new Greeting/Details top bar (`←` circular clay back button + centered title) across all secondary Stack screens.
5. **Polish & Responsiveness Pass:**
   - Test every screen at **iPhone 13 mini (`375×812`)**, **Android (`390×844`)**, and **Desktop PWA (`1280×800`)**, verifying keyboard avoidance and zero horizontal overflow.

---

## 5. Next Session Action Order
1. **Run the 10-minute End-to-End QA Walkthrough** (Homeowner + 2 Tenants) and note any UX tweaks.
2. **Implement Security Hardening (P0s):** Supabase Storage / Cloudinary for proof photos + strict `CORS_ORIGINS` + OTP/AI rate limiting.
3. **Apply Next UI Refinements:** 6-box clay OTP input, Schedule day-card polish, consistent Stack headers.
4. **Deploy Live for Free:** Neon/Supabase (Postgres) → Render (`render.yaml`) → Vercel (`apps/mobile/vercel.json`) and test **Add to Home Screen** on iPhone Safari & Android Chrome!
