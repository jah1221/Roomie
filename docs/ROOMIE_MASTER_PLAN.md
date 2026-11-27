# Roomie — One-Shot Master Plan

**Version:** 1.0  
**Date:** 2026-11-27  
**Repository:** `d:\roomie` (pnpm monorepo, baseline commit `8019f7a`)  
**Status:** Ready for single-pass approval before implementation begins.

---

## 1. Product Vision & Scope

**Roomie** is a cross-platform mobile app for **college students living in dormitories and boarding houses** (and adaptable to shared-house renters). A **Homeowner (Admin)** sets up the household, selects shared house cleaning chores, and invites student renters so chores are divided fairly around everyone's real class schedules — with zero silent dumping and full visibility.

### 1.1 Roles & Permissions

| Role | Default Chore Participation | Core Capabilities |
|---|---|---|
| **Homeowner (Admin)** | **Manager-only** by default *(optional toggle: "I also live here & share chores")* | Create household; generate/revoke invite codes; approve/reject renter join requests; choose from Roomie's built-in shared cleaning chores or add custom ones; generate/manage weekly plans; view availability summaries (Busy/Free only) and completion proofs; receive departure and unresolved-chore alerts. |
| **Renter (Member)** | **Participating** | Join via invite code (pending Admin approval); upload class schedule photo for AI extraction + editable preview; manually edit schedule & mark busy/away dates (exam week, heavy school day, going home); review & approve weekly chore plans; request reassignment/deferral; mark assigned chores done (with optional photo proof); leave household anytime without admin approval. |

### 1.2 Core Business Rules

1. **Household Capacity & Membership**
   - Maximum **10 active members** per household (enforced atomically under concurrent admissions).
   - Invite codes create **pending requests**; pending applicants cannot view private household data and do not count toward capacity.
   - **One active household per account** in MVP (and at most 1 pending join request at a time).
   - Shared weekly planning requires **at least 2 chore-participating members** (e.g., 2 renters, or Admin-who-participates + 1 renter).
2. **Shared House Cleaning Only (Daily + Weekly)**
   - Roomie provides **built-in shared cleaning presets** (e.g., *Sweep & Mop Common Area*, *Take Out Trash*, *Clean Shared Bathroom*, *Wash Kitchen Sink & Counters*, *Wipe Dining Table*, *Tidy Living Area*) plus custom shared cleaning chores.
   - Strictly shared house cleaning — **not** individual chores (like personal laundry).
   - Recurrence: **Daily** ("everyday" / selected weekdays every week), **Weekly** (specific weekday), or **One-time**.
   - Effort scale: **Light = 1 pt**, **Medium = 2 pts**, **Heavy = 3 pts**.
   - Assignment modes: **Adaptive** (default — fairness + availability), **Rotating**, or **Fixed**.
3. **Class Schedules, AI Extraction & Busy/Away Dates**
   - Renters can **upload a photo/screenshot** of their class schedule → AI extracts weekly busy blocks → app displays an **editable preview** so the student can fix any AI mistake before saving.
   - Full **manual add/edit/delete** of weekly schedule blocks is always available as a fallback.
   - Students can add **date-specific Busy / Away overrides** (e.g., *Exam Week*, *Heavy School Day*, *Going Home to Family*) so chores are routed to another roommate or shifted to next week.
   - **Privacy:** Class names and personal notes remain **owner-only**. Roommates and the Admin only see **Busy / Free** availability summaries.
   - Missing or expired schedules are treated as **Unknown** (never implicitly available).
4. **Fairness, Plan Approval & Consent-Based Reassignment**
   - **4-week rolling fairness window:** Previous 3 completed weeks + current planning week, prorated by active membership days (new renters inherit **0 backlog**).
   - When the weekly plan is generated, all participating renters are notified and must **approve** if it fits their schedule before activation.
   - Editing a pending proposal increments its version and invalidates prior approvals; affected members see highlighted changes, and all participating members confirm the latest version.
   - **Reassignment requires consent ("must be approved to be taken"):** If a chore doesn't fit, a renter can request reassignment to a specific roommate (who **must approve** before it moves to them) or request deferral to next week (requires household/admin approval).
   - **Reminders & No-Response Fallback:** Automated reminders fire before approval/request deadlines. Silence **never** counts as consent — unanswered proposals or requests expire cleanly and flag as **Unresolved** for the household and Admin.
5. **Completion & Optional Photo Proof**
   - Only the assigned renter taps **"Mark as Done"**, with an **optional photo attachment** as proof for the homeowner and roommates.
   - Points are credited **once** in the week actually completed. Incomplete chores earn `0` points and carry over as overdue until resolved (never silently rewarding non-completion).
6. **Notification-Only Departure**
   - A renter can leave the household at any time after confirming. **No Admin approval is required.**
   - Remaining renters and the Admin immediately receive a notification.
   - Completed chore history is preserved; the departing renter's unfinished chores are flagged **Unresolved** (available for voluntary pickup with consent, or reassignment by Admin + willing renter).
   - If the Admin leaves, admin authority transfers atomically to the longest-serving remaining approved member (or the household archives if empty).

---

## 2. Mobile App Architecture & Screen Map (`apps/mobile`)

Preserve the existing Expo SDK 58 / React Native / Expo Router / TypeScript / `StyleSheet` + design tokens in `apps/mobile/src/theme/`. **NativeWind remains disabled.**

### 2.1 Existing Screens (Keep & Connect to Real API)
- `src/app/_layout.tsx` — Root layout + `StartupGate` + Auth & Household providers
- `src/app/(main)/index.tsx` — Welcome screen (entry when unauthenticated)
- `src/app/onboarding.tsx` — 3-slide intro ("What Roomie is for")
- `src/app/auth/sign-in.tsx` — Unified email entry
- `src/app/auth/verify.tsx` — 6-box auto-submitting OTP verification (switch from demo `123456` to real API)
- `src/app/auth/profile.tsx` — Display name, 12 claymorphism avatars / photo picker, 6 pastel backgrounds

### 2.2 New Screens & Navigation Structure

```mermaid
flowchart LR
  Splash["Splash / StartupGate"] --> Unauth{Authenticated?}
  Unauth -- No --> Welcome["Welcome -> Onboarding -> Email OTP -> Profile"]
  Unauth -- Yes --> HasHouse{Household Status?}
  HasHouse -- None --> HouseEntry["Household Entry: Create (Homeowner) or Join (Renter)"]
  HasHouse -- Pending --> Pending["Pending Admin Approval"]
  HasHouse -- Active --> Tabs["Main 5-Tab App"]

  subgraph Tabs["Main Tabs: (tabs)/"]
    T1["Home (Today & Pending Approvals)"]
    T2["Chores (Daily & Weekly List + Presets)"]
    T3["Schedule (AI Upload + Editable Preview + Busy/Away)"]
    T4["Fairness (4-Week Balance & Weekly Plan Review)"]
    T5["Household (Members, Invites, Requests, Leave, Settings)"]
  end
```

| Route Group / Path | Screen | Key Actions |
|---|---|---|
| `household/index.tsx` | Household Entry | Choose **Create Household (Homeowner)** or **Join Household (Renter)** |
| `household/create.tsx` | Create Household | Name, timezone, week-start day, toggle *"I also live here & share chores"*, pick initial shared cleaning presets |
| `household/join.tsx` | Join Household | Enter invite code → submits pending request |
| `household/pending.tsx` | Pending Approval | Shows waiting state, refresh, or cancel request |
| `(tabs)/home.tsx` | **Home Dashboard** | Today's chores, pending approval banners, unread reminders, quick **Mark as Done (+ optional photo)** |
| `(tabs)/chores.tsx` | **Chores** | Daily vs. Weekly tabs, filter by Mine/All/Unresolved; Admin button to add from **Roomie Presets** or custom |
| `chore/[id].tsx` | **Chore Detail** | Assignment, due window, effort badge, **Mark as Done (+ optional photo)**, **Request Reassignment**, **Defer to Next Week** |
| `(tabs)/schedule.tsx` | **My Schedule** | Weekly Busy/Free grid, **"Upload Schedule Photo (AI)"** CTA, manual block editor, **Add Busy/Away Dates** (Exam Week / Going Home) |
| `schedule/ai-preview.tsx` | **AI Schedule Preview** | Shows AI-extracted blocks from uploaded image; tap any block to edit/delete/add before tapping **Confirm & Save** |
| `(tabs)/fairness.tsx` | **Fairness & Plan** | 4-week rolling points bar chart per participating member, current weekly plan status, Admin **"Generate Weekly Plan"** button |
| `plan/[id].tsx` | **Weekly Plan Review** | Review proposed daily/weekly assignments, conflict warnings, **Approve Plan** or **Request Change / Reassign** |
| `(tabs)/household.tsx` | **Household** | Member roster, Admin invite code & pending join approvals, Admin chore-participation toggle, **Leave Household** flow, Profile & Logout |
| `notifications.tsx` | **Notifications** | Approval deadlines, reassignment requests (Approve/Decline inline), departure notices, schedule expiry reminders |

---

## 3. Fairness & Scheduling Engine (`packages/fairness-engine`)

A pure, deterministic TypeScript package with zero database or network dependencies (100% unit-testable).

### 3.1 Inputs & Outputs
- **Inputs:** Active participating members (with active membership days per week & optional workload weight), active shared chores (daily/weekly, effort `1/2/3`, assignment mode, estimated duration/window), member availability blocks + Busy/Away exceptions for the target week, and previous 3 weeks' completed effort ledger.
- **Outputs:** Proposed assignments list, per-member 4-week fairness delta ($\Delta_m$), and an explicit **Conflicts** list (e.g., nobody available for a slot, or a member marked "Exam Week / Going Home" with no free slots) with suggested alternatives — never silent forcing.

### 3.2 Rolling 4-Week Formula
For window $W = \{w_{-3}, w_{-2}, w_{-1}, w_0\}$:
- **Per-week weight:** $e_{m,w} = d_{m,w} \times r_{m,w}$ ($d_{m,w} \in [0,7]$ active days; $r_{m,w} = 1.0$ default, `0` if manager-only admin or exempted).
- **Per-week target:** $\text{Target}_{m,w} = P_w \times \frac{e_{m,w}}{\sum_k e_{k,w}}$ (using completed points for $w_{-3}..w_{-1}$ and planned pool for $w_0$).
- **4-week fairness delta:** $\Delta_m = (\text{Completed}_{m, w_{-3}..w_{-1}} + \text{Planned}_{m, w_0}) - \sum_{w \in W} \text{Target}_{m,w}$.
- **Assignment rule:** Filter eligible members who have an available slot inside the chore's completion window (not blocked by classes or Busy/Away exceptions). Pick the member with the **lowest $\Delta_m$**, breaking ties deterministically by lowest current-week planned points → lowest 4-week completed points → member ID.

---

## 4. Technical Architecture & Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Mobile App** | Expo SDK 58, React Native, Expo Router, TypeScript, `StyleSheet` | Already initialized and working in `apps/mobile`. |
| **Shared Contracts** | `packages/shared` (TypeScript + Zod) | Shared DTOs, enums, chore presets, and validation schemas across mobile & API. |
| **Fairness Engine** | `packages/fairness-engine` (Pure TypeScript) | Deterministic, easily testable scheduling & fairness logic. |
| **Backend API** | `apps/api` (Node.js, Express, TypeScript) | Clean layered structure: `routes → controllers → services → repositories`, centralized error handler, Zod validation, structured logging. |
| **Database & ORM** | **PostgreSQL + Prisma** | Strong row-level locking (`SELECT ... FOR UPDATE` / serializable transactions) for the 10-member cap and concurrent approvals, native timezone/JSONB support, and strong TypeScript schema safety. *(Preferred over MySQL for stricter transaction & constraint ergonomics.)* |
| **AI Schedule Extraction** | **Gemini API (`@google/genai`, Gemini Flash multimodal)** | Accepts uploaded schedule image (JPEG/PNG/WebP), returns strict Structured Output JSON of weekly time blocks (`dayOfWeek`, `startTime`, `endTime`, `confidence`, optional private `label`) directly into the mobile **Editable Preview** screen. |
| **Email & Reminders** | Transactional Email (e.g., Resend / Postmark) + `node-cron` / DB-backed reminder job | Reuses the same email infrastructure required for OTP to send deadline reminders, join requests, and departure notices; Expo Push can layer on cleanly later. |
| **Photo Proof Storage** | S3-compatible object storage (Cloudflare R2 / Supabase Storage / local disk in dev) | Stores optional completion proof photos via signed upload/read URLs; schedule images are processed transiently for AI extraction and not shared with roommates. |

---

## 5. Normalized Database Schema & ERD

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : has
  USERS ||--o{ HOUSEHOLD_MEMBERS : joins
  HOUSEHOLDS ||--o{ HOUSEHOLD_MEMBERS : contains
  HOUSEHOLDS ||--o{ HOUSEHOLD_INVITES : issues
  HOUSEHOLDS ||--o{ CHORES : defines
  HOUSEHOLDS ||--o{ WEEKLY_PLANS : plans
  USERS ||--o{ AVAILABILITY_BLOCKS : sets
  USERS ||--o{ SCHEDULE_EXCEPTIONS : marks
  USERS ||--o{ SCHEDULE_IMPORTS : uploads
  WEEKLY_PLANS ||--o{ CHORE_ASSIGNMENTS : includes
  CHORES ||--o{ CHORE_ASSIGNMENTS : instantiates
  WEEKLY_PLANS ||--o{ PLAN_APPROVALS : collects
  CHORE_ASSIGNMENTS ||--o{ CHANGE_REQUESTS : modifies
  CHORE_ASSIGNMENTS ||--o| COMPLETION_RECORDS : records
  USERS ||--o{ NOTIFICATIONS : receives
```

### Core Tables
1. **`users`**: `id`, `email` (unique), `display_name`, `avatar_id`, `avatar_bg`, `photo_url`, `created_at`, `deleted_at`.
2. **`auth_otps`**: `id`, `email`, `code_hash`, `expires_at`, `attempts`, `consumed_at`, `created_at`.
3. **`sessions`**: `id`, `user_id` (FK), `refresh_token_hash`, `expires_at`, `revoked_at`, `created_at`.
4. **`households`**: `id`, `name`, `description`, `icon`, `timezone` (IANA), `week_start_day` (0–6), `status` (`ACTIVE`, `ARCHIVED`), `created_at`.
5. **`household_members`**: `id`, `household_id` (FK), `user_id` (FK), `role` (`ADMIN`, `RENTER`), `participates_in_chores` (bool — default `false` for Admin, `true` for Renter), `status` (`PENDING`, `ACTIVE`, `LEFT`, `REJECTED`), `share_weight` (decimal default `1.00`), `approved_at`, `left_at`. *(Partial unique index: at most 1 `ACTIVE` household per `user_id`.)*
6. **`household_invites`**: `id`, `household_id` (FK), `code` (unique), `created_by` (FK), `expires_at`, `revoked_at`.
7. **`availability_blocks`**: `id`, `user_id` (FK), `household_id` (FK), `day_of_week` (0–6), `start_minute` (0–1439), `end_minute` (1–1440), `block_type` (`BUSY`, `FREE`), `private_label` *(never returned to other members)*, `source` (`MANUAL`, `AI_IMPORT`), `effective_from`, `effective_until`.
8. **`schedule_exceptions`**: `id`, `user_id` (FK), `household_id` (FK), `start_date`, `end_date`, `reason_type` (`EXAM_WEEK`, `SCHOOL_DAY`, `GOING_HOME`, `OTHER`), `private_note`, `availability_override` (`UNAVAILABLE`, `CUSTOM`), `created_at`.
9. **`schedule_imports`**: `id`, `user_id` (FK), `status` (`PROCESSING`, `PREVIEW_READY`, `CONFIRMED`, `DISCARDED`, `FAILED`), `extracted_json`, `created_at`.
10. **`chores`**: `id`, `household_id` (FK), `title`, `description`, `preset_key` (nullable), `effort_points` (1|2|3), `estimated_minutes`, `recurrence_type` (`DAILY`, `WEEKLY`, `ONCE`), `weekdays_json`, `due_window_start`, `due_window_end`, `assignment_mode` (`ADAPTIVE`, `ROTATING`, `FIXED`), `fixed_member_id` (nullable FK), `is_archived`, `created_at`.
11. **`weekly_plans`**: `id`, `household_id` (FK), `week_start_date`, `version` (int), `status` (`DRAFT`, `PENDING_APPROVAL`, `ACTIVE`, `EXPIRED`, `SUPERSEDED`), `approval_deadline_at`, `created_by`, `created_at`.
12. **`chore_assignments`**: `id`, `weekly_plan_id` (FK), `chore_id` (FK), `assigned_member_id` (nullable FK), `due_date`, `effort_points_snapshot`, `status` (`PROPOSED`, `ASSIGNED`, `COMPLETED`, `OVERDUE`, `UNRESOLVED`, `SKIPPED`), `conflict_reason` (nullable).
13. **`plan_approvals`**: `id`, `weekly_plan_id` (FK), `plan_version` (int), `member_id` (FK), `decision` (`APPROVED`, `CHANGES_REQUESTED`), `note`, `decided_at`. *(Unique on `weekly_plan_id, plan_version, member_id`.)*
14. **`change_requests`**: `id`, `assignment_id` (FK), `type` (`REASSIGN`, `SWAP`, `DEFER_NEXT_WEEK`), `requested_by_member_id` (FK), `target_member_id` (nullable FK), `proposed_due_date` (nullable), `reason`, `status` (`PENDING`, `APPROVED`, `REJECTED`, `EXPIRED`), `expires_at`, `created_at`.
15. **`completion_records`**: `id`, `assignment_id` (unique FK), `completed_by_member_id` (FK), `completed_at`, `credited_week_start`, `points_awarded`, `proof_photo_url` (nullable), `note`.
16. **`notifications`**: `id`, `user_id` (FK), `household_id` (nullable FK), `type`, `title`, `body`, `deep_link`, `read_at`, `created_at`.

---

## 6. REST API Overview (`apps/api`)

All protected routes require `Authorization: Bearer <accessToken>` and enforce household membership + role authorization in middleware/services.

| Domain | Endpoints | Key Rules |
|---|---|---|
| **Auth & Profile** | `POST /auth/request-otp`, `POST /auth/verify-otp`, `POST /auth/refresh`, `POST /auth/logout`, `GET /me`, `PATCH /me` | Rate-limited OTP (10m TTL, hashed); revocable refresh tokens; profile avatar/photo update. |
| **Households** | `POST /households`, `GET /households/current`, `PATCH /households/:id`, `POST /households/:id/invites`, `POST /households/join`, `GET /households/:id/requests`, `POST /households/:id/requests/:memberId/approve`, `POST /households/:id/requests/:memberId/reject`, `POST /households/:id/leave` | Transactional 10-member cap check on approve; Admin-only join approval; notification-only `/leave` with atomic admin succession if Admin leaves + flagging unfinished chores `UNRESOLVED`. |
| **Chores** | `GET /chore-presets`, `GET /households/:id/chores`, `POST /households/:id/chores`, `PATCH /households/:id/chores/:choreId`, `DELETE /households/:id/chores/:choreId` (archive) | Shared house cleaning presets; Admin sets up chores; edits apply prospectively to future plans. |
| **Schedules & AI** | `POST /households/:id/schedules/ai-extract`, `POST /households/:id/schedules/imports/:importId/confirm`, `GET /households/:id/schedules/me`, `PUT /households/:id/schedules/me`, `GET /households/:id/schedules/summary`, `POST /households/:id/schedules/exceptions`, `DELETE /households/:id/schedules/exceptions/:exId` | AI upload returns editable preview JSON; `/summary` strips `private_label` & `private_note` so roommates only see Busy/Free slots. |
| **Weekly Plans & Fairness** | `GET /households/:id/fairness`, `POST /households/:id/plans/generate`, `GET /households/:id/plans/:planId`, `PATCH /households/:id/plans/:planId`, `POST /households/:id/plans/:planId/approve`, `POST /households/:id/plans/:planId/request-changes` | Calls `@roomie/fairness-engine`; versioned approvals (edits invalidate old approvals); activates only when all participating members approve latest version before `approval_deadline_at`. |
| **Assignments, Reassignment & Proof** | `POST /assignments/:id/complete`, `POST /assignments/:id/proof-upload-url`, `POST /assignments/:id/change-requests`, `POST /change-requests/:id/respond` | Only assigned member can complete; optional proof photo URL; reassignment requires target member approval before moving assignment. |
| **Notifications** | `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all` | Populated by events + background reminder job (deadline warnings, expiring requests, departure alerts). |

---

## 7. Implementation Milestones & Verification Gates

Build end-to-end in 7 dependency-ordered milestones. Each milestone must pass TypeScript, automated tests, and functional verification before advancing.

| Milestone | Scope | Verification Gate |
|---|---|---|
| **M1 — Shared Contracts & Fairness Engine** | Scaffold `packages/shared` (Zod schemas, shared cleaning presets, types) and `packages/fairness-engine` (4-week rolling fairness, availability & Busy/Away filtering, conflict reporting). | Unit test suite covering proration, 4-week rolling window, Busy/Away routing, rotation, and conflict cases passes 100%. |
| **M2 — API Foundation, DB & Real Auth** | Scaffold `apps/api` (Express + TypeScript + Prisma + PostgreSQL), migrations, real Email OTP + JWT/refresh sessions, `/me` profile API. Connect mobile `auth/*` screens to real API. | API integration tests pass; mobile sign-in → OTP → profile persists across app reload. |
| **M3 — Household, Roles, Presets & Departure** | Household creation (with Admin chore-participation toggle), invite codes, Admin join approvals (with concurrency cap test), shared cleaning chore presets + CRUD, notification-only departure. | Concurrency test verifies 10-member cap; departure notifies everyone & flags unfinished chores `UNRESOLVED`. |
| **M4 — Schedules, Busy/Away & AI Photo Extraction** | Manual schedule editor, Busy/Away overrides (Exam Week / Going Home), Gemini Vision schedule extraction endpoint, and mobile **AI Editable Preview** screen + privacy filtering. | Privacy test confirms class names never leak to other members; AI preview lets user edit & save blocks accurately. |
| **M5 — Weekly Plan Generation, Consent & Reassignment** | Weekly plan generation via `@roomie/fairness-engine`, versioned unanimous approval, consent-based reassignment/deferral requests, deadline expiration & reminder job. | Integration tests verify: silence ≠ consent, edit invalidates prior approvals, reassignment requires recipient approval, expired requests stay unchanged. |
| **M6 — Completion + Optional Photo Proof & Notifications** | Mark as Done + optional photo proof upload/viewing, 4-week fairness dashboard, In-App Notification Center + email reminders. | End-to-end test: complete chore with & without photo → credits once in completed week → fairness chart updates. |
| **M7 — End-to-End QA & Polish** | Full walkthrough across Homeowner + 2–3 Student Renters on iOS/Android/Web, lint setup (`eslint`), error/offline states, and UI polish. | All unit/integration tests, `tsc --noEmit`, lint, and full dorm walkthrough pass cleanly. |

---

## 8. Approval Gate

- **Plan Readiness Confidence:** **94%** — All product behaviors, roles, mobile flows, AI preview flow, fairness rules, database model, and milestones are aligned with your stated dorm/student vision.
- **No code, backend scaffolding, or migrations have been created yet.**

Reply **"Approve"** to lock this master plan and begin **Milestone M1 (`packages/shared` + `packages/fairness-engine`)**, or let me know any tweak you'd like first!
