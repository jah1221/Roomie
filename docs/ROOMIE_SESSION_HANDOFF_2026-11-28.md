# Roomie — Session Handoff Notes

**Saved:** 2026-11-28  
**Repository:** `d:\roomie` (pnpm monorepo)  
**Overall Session Confidence:** **94%** *(all 4 packages compile with 0 TS errors, 32/32 automated tests pass, live PostgreSQL + Gmail SMTP OTP verified on physical iPhone)*

---

## Suggested Restart Prompt for Tomorrow

> Read `docs/ROOMIE_SESSION_HANDOFF_2026-11-28.md` and `docs/ROOMIE_MASTER_PLAN.md`. Let's pick up right where we left off: first wire the mobile proof-photo and AI schedule-photo base64 upload bridge to `@roomie/api`, then continue testing and UI refinements.

---

## 1. What We Completed Today

### Master Plan & Core Packages
- Created the unified one-shot plan in `docs/ROOMIE_MASTER_PLAN.md` tailored to **college students in dormitories & boarding houses** with **Homeowner-led multi-unit oversight** and **shared house cleaning only** (daily & weekly; excludes personal laundry).
- Built **`@roomie/shared`** (`packages/shared/`): Zod schemas, household limits (10-member cap, min 2 participating), 1/2/3 effort scale, 7 built-in Roomie shared house cleaning presets, and privacy helpers (`toPublicAvailabilitySummary`, `toPublicExceptionSummary`) stripping private class names and notes.
- Built **`@roomie/fairness-engine`** (`packages/fairness-engine/`): Pure, deterministic 4-week rolling fairness engine with membership-day proration, zero-backlog guarantee for new renters, Busy/Away overrides (`EXAM_WEEK`, `SCHOOL_DAY`, `GOING_HOME`), continuous duration slot packing, unknown-availability safety, and conflict surfacing.

### Live Backend API & Database (`apps/api`)
- Set up local **PostgreSQL 16** via `docker-compose.yml` (`roomie-postgres` on port `5432`) and applied the initial **16-table Prisma migration** (`init`) from `apps/api/prisma/schema.prisma`.
- Implemented **real passwordless Email OTP auth** (`POST /auth/request-otp`, `/auth/verify-otp`, `/auth/refresh`, `/auth/logout`, `GET/PATCH /me`) with HMAC-SHA256 hashed OTPs & refresh tokens, 10-minute OTP TTL, 30s resend cooldown, and 5-attempt lockout.
- Wired **Gmail SMTP (`nodemailer`)** + generic SMTP + Resend + console fallback in `apps/api/src/lib/email.ts`, and verified real Gmail OTP delivery on your physical iPhone.
- Built all domain APIs:
  - **Households & Chores:** Multi-household support for Homeowners (`ADMIN`), 10-member cap enforcement, Admin-only join approvals, pending-applicant data isolation, built-in cleaning presets + chore CRUD, and notification-only departure (no admin approval required; auto admin succession).
  - **Schedules & AI Extraction:** `POST /households/:id/schedules/ai-extract` (Gemini 2.5 Flash multimodal + local fallback), `POST /imports/:importId/confirm`, manual `PUT /schedules/me`, Busy/Away exceptions, and privacy-stripped `GET /schedules/summary`.
  - **Weekly Plans, Consent & Completion:** `POST /plans/generate`, `GET /plans/latest`, unanimous `POST /plans/:id/approve`, `POST /plans/:id/remind`, consent-based reassignment/deferral (`POST /assignments/:id/change-requests`, `POST /change-requests/:id/respond`), `POST /assignments/:id/complete` (with optional `proofPhotoUrl`), and `GET /households/:id/fairness`.
  - **Homeowner Monitoring & Uploads:** `GET /households/managed` (all managed dorm units, weekly cleaning progress, pending requests, and photo proof evidences) and `POST /uploads/proof-photo` + static `/uploads/*`.
- Wiped all early test rows cleanly from PostgreSQL (`TRUNCATE TABLE ... RESTART IDENTITY CASCADE`).

### Mobile App (`apps/mobile`) — Zero Demo Mode
- Removed demo mode completely (`AuthProvider` in `src/features/auth/auth-context.tsx` + live `RoomieWorkspaceProvider` in `src/features/household/household-context.tsx` wired to `src/services/api-client.ts`).
- Added **Remember me** persistence using `expo-secure-store` (`src/features/auth/token-storage.ts`) with race-free session & household hydration on app relaunch — users stay logged in until they tap **Log Out**, and logging out preserves all their data in PostgreSQL.
- Built **Household Setup** (`src/app/household/`): Entry, Create Dorm (with *"Are you living inside this unit?"* pill choice: `No — Manage Only` vs. `Yes — I Live Inside` + cleaning presets), Join via Invite Code, and Pending Approval (with live Refresh & Log Out).
- Built the **Dedicated Homeowner Dashboard** (`src/app/(owner)/`):
  - **Units** (`units.tsx`): Multi-unit overview, stats, `+ Add Dorm Unit`, per-unit cleaning progress bar, 1-tap Share Code, and **Monitor & Manage** drill-down.
  - **Evidences** (`evidences.tsx`): Photo proof gallery across all dorm units with unit filter pills.
  - **Account** (`owner-account.tsx`): Profile, notifications, and **Log Out**.
- Built & polished the **5-Tab Tenant Dorm App** (`src/app/(dorm)/`):
  - `home.tsx` (weekly progress bar, Mark as Done, + Photo, Reassign, Defer Next Week, plus `All Units` back button when a Homeowner drills in)
  - `chores.tsx` (Daily/Weekly `SegmentedPills`, collapsible Add Chore form + presets)
  - `schedule.tsx` (AI Schedule Scanner hero card, compact **Editable AI Preview**, collapsible manual entry, Busy/Away `SegmentedPills`)
  - `fairness.tsx` (4-week rolling bars with pastel initial badges, Generate/Approve Plan, Send Reminder, Reassignment Approve/Decline)
  - `members.tsx` (Invite Code share card, Homeowner settings, Members, Notifications with unread dot, Leave Household, Sign Out)
- Created reusable `SegmentedPills` (`src/components/ui/segmented-pills.tsx`) and added `expo-symbols` tab icons with golden-yellow active pills. Impeccable design detector returned **0 findings**.

---

## 2. Verification Baseline

| Command | Result |
|---|---|
| `pnpm run test:all` | **Passed (Exit 0)** |
| `@roomie/shared` (`typecheck` + `test`) | **5/5 passed** |
| `@roomie/fairness-engine` (`typecheck` + `test`) | **6/6 passed** |
| `@roomie/api` (`typecheck` + `test`) | **6/6 passed** *(includes multi-household + photo evidences test)* |
| `@roomie/mobile` (`tsc --noEmit` + `test:mobile`) | **15/15 passed (0 TS errors)** |
| Impeccable detector on refined screens | **0 findings (`[]`)** |

---

## 3. How to Start Tomorrow

1. **Open Docker Desktop**, then in Terminal 1 (`d:\roomie`):
   ```powershell
   pnpm run db:up
   pnpm run dev:api
   ```
2. In Terminal 2 (`d:\roomie`):
   ```powershell
   pnpm --filter @roomie/mobile exec expo start --clear
   ```
   *(If your PC's Wi-Fi IP changed from `192.168.100.4`, update `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`.)*

---

## 4. Where We Left Off — Next Steps for Tomorrow

1. **Wire Local Photo → Server Base64 Upload Bridge (~2 mins):**
   - In `apps/mobile/src/features/household/household-context.tsx`, update `markAssignmentDone` (and `startAiSchedulePreview`) to read the picked local `file://` image as base64 (using `expo-image-picker` `base64: true` in `local-photo-picker.ts`) and upload proof photos to `POST /uploads/proof-photo` before calling `POST /assignments/:id/complete` — so tenant proof photos show up live in the Homeowner's **Evidences** tab across devices!
2. **Test Live Gemini Vision AI Schedule Scanning:**
   - Add `GEMINI_API_KEY` to `apps/api/.env` and test uploading a real college class timetable screenshot into **Schedule → Upload Schedule Photo → Editable AI Preview**.
3. **Full Multi-User Walkthrough:**
   - Test Homeowner (creating 2 dorm units) + 2 Student Renters (join → approve → upload schedules → generate weekly plan → unanimous approve → complete with photo proof → view in Homeowner Evidences tab → test Remember Me relaunch & Logout).
4. **Next Round of UI Refinements & Clean Git Commit:**
   - Polish any visual details spotted during the live phone walkthrough, then commit all changes cleanly to Git.
