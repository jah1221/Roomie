# Roomie — Mobile UI/UX Phased Implementation Plan

**Version:** 1.0  
**Project:** Roomie (personal portfolio project)  
**Platforms:** iOS and Android  
**Reference:** User-approved composite UI mockup (Splash, Onboarding 1–3, Welcome, Create Account, Household Entry, Create Household, Home, Chores, Chore Details, Schedule, Fairness, Proposed Plan, Notifications, Household/Members, Profile & Settings).  
**Goal:** Build a friendly, polished, accessible, responsive mobile interface inspired by the supplied mockup while retaining the existing working Expo project.

> **Important:** The reference is a *visual concept*, not a pixel-perfect technical specification. Preserve its visual language and information hierarchy while improving readability, accessible sizing, form behavior, small-screen layout, and realistic states. All names, percentages, and assignments in the mockup are illustrative.

---

## 0. Existing project and non-negotiable safeguards

- Repository root: `D:\roomie` (Windows PowerShell).
- Monorepo: pnpm, `apps/mobile` (Expo SDK 58 / React Native / Expo Router / TypeScript), `apps/api`, `packages/shared`, `packages/fairness-engine`.
- Current working checkpoint: commit `074612f` (`feat: add Roomie welcome screen and mobile styling setup`).
- `apps/mobile/src/app/index.tsx` currently displays the working Roomie welcome screen on iPhone.
- Root navigation uses `apps/mobile/src/app/_layout.tsx` and an existing `AppTabs` component. **Inspect the current implementation before modifying it.**
- **NativeWind 5 RC is installed but its Metro integration is disabled** after an iOS bundling failure involving `react-native-css` / `lightningcss`. Do not re-enable it or uncomment `global.css` unless a separately verified compatibility fix is approved.
- Use React Native `StyleSheet`, typed design tokens, and existing dependencies for initial UI implementation.
- Do not overwrite, reset, or regenerate the Expo starter project. Do not touch the unrelated ACES LMS project.
- Keep the app bootable after every phase. Do not introduce live backend assumptions during UI-only phases.
- Do not run destructive Git commands, `expo reset-project`, broad dependency upgrades, or schema migrations without explicit approval.
- Implement in small changes, run checks, inspect errors, and commit only after a phase passes acceptance tests.
- Maintain the existing project structure when possible; the paths below are *proposed*, not an instruction to replace working files wholesale.

### Start-of-phase checklist

1. `cd D:\roomie`
2. `git status --short` (review existing changes; do not discard them).
3. Inspect `apps/mobile/package.json`, `src/app/_layout.tsx`, routing files, and relevant components before editing.
4. Confirm app starts with `pnpm --filter @roomie/mobile exec expo start --tunnel --clear` when iPhone tunnel access is needed. For routine local development, use the existing working start command.
5. Verify TypeScript with `pnpm --filter @roomie/mobile exec tsc --noEmit`; run existing lint/test scripts if present.
6. Confirm Android/iOS rendering at meaningful milestones; do not treat successful bundling alone as proof of correct rendering.

---

## 1. Visual direction — faithful to the approved mockup

### 1.1 Personality

**Playful & Collaborative:** warm, friendly, cheerful, organized, and trustworthy. The reference uses a smiling house icon, cream backgrounds, golden-yellow CTAs, warm dark-brown text, pastel chore/category icons, rounded cards, small friendly illustrations, and uncluttered screens.

### 1.2 Design tokens (initial proposal; validate contrast)

| Token | Light value | Use |
|---|---|---|
| `color.brand.primary` | `#FFD43B` | Primary CTA, active tab, highlighted controls |
| `color.brand.primarySoft` | `#FFF1B8` | Gentle yellow highlights |
| `color.surface.page` | `#FFFCF6` | Main background |
| `color.surface.card` | `#FFFFFF` | Cards, input surfaces |
| `color.text.primary` | `#322317` | Headings and body |
| `color.text.secondary` | `#756A61` | Secondary text |
| `color.border.default` | `#EDE5DB` | Dividers and outlines |
| `color.category.lavender` | `#E6D9FF` | Schedule/laundry |
| `color.category.mint` | `#D7F4D9` | Availability/trash/completed |
| `color.category.peach` | `#FFE0D5` | Requests and alerts |
| `color.status.error` | `#B42318` | Destructive/error text |

**Dark mode (later in Phase 7):** dark warm surfaces (`#191715`, `#292521`), light text (`#FAF6EE`), preserved accessible yellow accent. Verify contrast; do not assume pastel-on-white is sufficient for text.

### 1.3 Typography and layout

- Headings: rounded friendly font if a compatible licensed font is available (e.g., Nunito Sans); otherwise use a consistent system font. Body: Inter or system font. Do not block implementation on font installation.
- Scale: display 30–32, screen title 24–28, section 18–20, body 15–16, supporting 13–14, captions >=12 when practical.
- Spacing: 4 / 8 / 12 / 16 / 20 / 24 / 32.
- Radii: 12 (controls), 16 (cards), 20–24 (hero cards), full for pills.
- Buttons: >=48px high; interactive hit area >=44×44pt; avoid tiny tap targets shown in the reference.
- Layout: safe areas, scrollable content, keyboard avoidance, responsive width, no hard-coded screen height, no clipped bottom tab content.
- Use subtle shadows/elevation; avoid excessive gradients or animations.
- Icons: consistent icon library already present in the project if suitable; avoid mixing unrelated styles.
- Illustration assets: use original/appropriately licensed illustrations. The uploaded mockup is **visual reference**, not a source of individual reusable assets. Do not crop its screen content into functional UI components.

### 1.4 Core component inventory

`AppScreen`, `AppHeader`, `BrandLogo`, `PrimaryButton`, `SecondaryButton`, `TextButton`, `TextField`, `PasswordField`, `SelectionCard`, `ChoreCard`, `MemberRow`, `ScheduleBlock`, `WeekSelector`, `ProgressBar`, `StatusChip`, `EmptyState`, `ErrorState`, `LoadingState`, `ConfirmationDialog`, `Toast`, `NotificationRow`, `ApprovalStatusRow`, `FairnessLegend`, `BottomTabBar`.

Each interactive component must support accessibility labels, pressed/disabled/loading/error states as applicable.

---

## 2. Screen inventory and reference mapping

| ID | Reference panel | Screen | Main content and interactions |
|---|---|---|---|
| `RUI-01` | Splash | Splash / initialization | Centered Roomie logo, warm background, real loading state; automatic routing |
| `RUI-02` | Onboarding 1/3 | Share the Load | Friendly housemates illustration, explanation, skip/next/progress |
| `RUI-03` | Onboarding 2/3 | Your Schedule Matters | Calendar illustration, next/skip/progress |
| `RUI-04` | Onboarding 3/3 | Fairness Everyone Understands | Balance illustration, Get Started |
| `RUI-05` | Welcome | Entry | Logo, tagline, Get Started to onboarding, email sign-in shortcut |
| `RUI-06` | Email Sign-In | Passwordless entry | Email-only form, inline validation, demo loading/error states |
| `RUI-07` | Verification | Demo email verification | Six-digit example input, invalid/expired states, resend countdown, edit email |
| `RUI-08` | Profile Setup | First-time profile | Display name, optional avatar color, validation, demo completion |
| `RUI-09` | Household Entry | Create or Join | Two illustrated choice cards |
| `RUI-10` | Create Household | Create Household | Name, optional description, selectable icon, submit |
| `RUI-11` | — | Join Household | Invitation code/link, invalid/expired states |
| `RUI-12` | — | Membership Pending | Status, refresh, cancel request |
| `RUI-13` | Home (Dashboard) | Home | Greeting, household, progress, today/upcoming chores, alerts |
| `RUI-14` | Chores | Chore List | Filters, task cards, add, search |
| `RUI-15` | Chore Details | Chore Details | Assignment, due date, effort, explanation, complete/reschedule |
| `RUI-16` | — | Create/Edit Chore | Title, description, effort, recurrence, rotation/fixed |
| `RUI-17` | — | Completion Confirmation | Confirm/cancel and success/error feedback |
| `RUI-18` | — | Reschedule Request | Proposed date/time and reason |
| `RUI-19` | Schedule (Availability) | Weekly Schedule | Seven-day availability blocks, week navigation, add |
| `RUI-20` | — | Edit Availability | Day/time windows, overlap validation |
| `RUI-21` | — | Import Class Schedule | File picker, progress, failure/manual fallback |
| `RUI-22` | — | Verify Extraction | Editable extracted entries, explicit confirmation |
| `RUI-23` | Fairness Overview | Fairness | Rolling 4-week workload, units, member breakdown, explanation |
| `RUI-24` | Proposed Weekly Plan | Plan Review | Assignments, warnings, approve/request changes |
| `RUI-25` | — | Approval Status | Who approved, pending, plan version, unanimous status |
| `RUI-26` | Notifications | Notifications | Category filters, unread, deep links |
| `RUI-27` | Household / Members | Household | Household summary, members, invite, requests, preferences |
| `RUI-28` | — | Invite / Membership Requests | Share code, approve/decline with permissions |
| `RUI-29` | Profile & Settings | Profile | Avatar, profile edit, security, appearance, privacy, logout |
| `RUI-30` | — | Settings Detail | Theme, notifications, help, account controls |

**Shared screen states for each:** loading, empty, success, error, permission restricted, offline where relevant. Build the 17 reference panels first, then complete essential supporting screens.

---

## 3. Navigation model

- **Unauthenticated stack:** Splash → Onboarding → Welcome → Log In / Register / Recovery.
- **Authenticated, no household:** Household Entry → Create / Join → Pending Approval / Setup.
- **Active household:** Five tabs — Home, Chores, Schedule, Fairness, Household.
- **Nested stack/modal routes:** Chore Details, Create/Edit Chore, Reschedule, Plan Review, Notifications, Member Details, Profile/Settings.
- **Deep links:** Notifications navigate to the relevant authorized screen.
- **Guards:** Authentication, membership approval, role permissions, unsaved-form warnings.
- **Important:** Expo Router route groups `(auth)`, `(onboarding)`, `(tabs)` are optional structural recommendations; migrate only after understanding current `AppTabs` implementation and confirming no route conflicts. Avoid duplicate route names.

---

# 4. Phased build plan

## Phase 0 — Baseline audit and visual specification

**Objective:** Protect the working app and turn the reference into an implementation checklist.

**Tasks**
1. Inspect current navigation, components, dependencies, assets, Metro config, and scripts.
2. Confirm current `index.tsx` renders on iPhone; test Android if available.
3. Document routes to preserve, existing reusable components, and any unresolved NativeWind files.
4. Record design tokens and screen IDs in `docs/roomie-ui/` (create folder only if appropriate).
5. Choose a small set of fictional demo household members, chores, and schedules for UI previews; label all mock data as demo.

**Deliverable:** Baseline report + screen checklist + no destructive changes.

**Acceptance:** Git status understood; TypeScript check baseline recorded; working iOS screen preserved.

### Codex prompt — Phase 0

```text
You are working in D:\roomie, a pnpm monorepo with Expo SDK 58 / React Native / TypeScript. Inspect the repository before changing anything. Read the existing mobile routing, root layout, components, package scripts, Metro config, and current UI. The iPhone app currently works and shows a custom Roomie welcome screen. NativeWind 5 RC previously broke iOS bundling; its Metro integration is intentionally disabled. Do not enable NativeWind, reset Expo, install dependencies, or modify the backend. Compare the current implementation against ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md and report the minimum safe implementation steps, route conflicts, reusable components, and verification commands. Make no code changes in this phase.
```

---

## Phase 1 — Foundation, theme, and reusable primitives

**Objective:** Establish visual consistency before building many screens.

**Tasks**
1. Add typed tokens in `apps/mobile/src/theme/` (`colors.ts`, `spacing.ts`, `typography.ts`, `radii.ts`, `index.ts`) or adapt existing theme files.
2. Create a small reusable component set: `AppScreen`, `AppHeader`, `PrimaryButton`, `SecondaryButton`, `TextField`, `Card`, `StatusChip`, `EmptyState`.
3. Add accessible text styles, focus/pressed/disabled states, and safe-area layout.
4. Add original Roomie wordmark/house icon asset or a temporary code-rendered mark; do not use the mockup screenshot as an asset.
5. Restyle the existing Roomie welcome screen using tokens **without changing its route**.
6. Confirm no CSS/NativeWind import is reintroduced.

**Deliverable:** Tokenized theme, reusable UI primitives, refreshed welcome screen.

**Acceptance:** iOS renders correctly, no clipped text on small devices, buttons >=48px, TypeScript passes, no Metro CSS failure.

### Codex prompt — Phase 1

```text
Implement ONLY Phase 1 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Inspect existing files before editing. Preserve the working Expo Router layout and the current welcome route. Use React Native StyleSheet and typed theme tokens; NativeWind must remain disabled. Match the approved Roomie visual reference: warm cream surfaces, golden yellow buttons, warm dark text, lavender/mint/peach accents, rounded cards, friendly typography, and generous spacing. Create only the reusable primitives needed for a polished welcome screen and subsequent phases. Include accessibility labels and responsive safe-area behavior. Do not add real authentication, APIs, or unrelated screens. Run TypeScript and existing lint checks, report results and exact files changed, and stop after Phase 1.
```

---

## Phase 2 — Splash, onboarding, authentication UI

**Objective:** Build Welcome → Onboarding → Email Sign-In → Demo Verification → Profile Setup, preserving startup initialization. The approved passwordless flow supersedes the original password-based forms.

**Screens:** `RUI-01`–`RUI-08`.

**Tasks**
1. Build Splash with real initialization behavior, not a permanent blocking overlay.
2. Build 3 onboarding slides with illustration placeholders/original artwork, progress dots, Skip, Next, Get Started.
3. Build Welcome, email-only sign-in, six-digit demo verification, and first-time profile setup. Welcome opens first; finishing or skipping onboarding opens email sign-in.
4. Implement keyboard avoidance, inline validation, loading/error UI, invalid/expired demo code states, a 30-second resend countdown, and edit-email navigation. Show exactly six rounded digit boxes in one horizontal row backed by one accessible TextInput. Support numeric keyboards, Backspace, paste, and OTP autofill. Automatically check six-digit entries with duplicate-attempt protection; retain correction and retry after invalid entries. Do not show a manual Verify button. Use the fixed, openly displayed demo code `123456`, never a generated or real OTP.
5. Use **UI-only mock actions** or clearly separated adapters. Do not claim accounts were created without a backend.
6. Preserve predictable back behavior and allow testing without requiring real authentication.
7. Keep demo progress and profile drafts in memory, separate from production authentication. Preserve draft display name, avatar ID or local photo URI, and independent pastel background through normal navigation and email editing/reverification. An explicit demo reset or app reload clears progress. Profile completion stops at an explicitly labelled Phase 2 demo completion screen and never grants household access. Preserve legacy auth URLs as redirects to email sign-in.

### Approved Profile Setup corrections

- Heading: **Make yourself at home!** Preserve display name validation.
- Provide Upload Photo, circular local preview, replacement, removal, permission/cancellation/error handling. Do not upload photos to a server. Installing a new picker dependency requires approval first.
- Provide 12 static original human claymorphism portrait choices: six male-presenting and six female-presenting, with diverse hairstyles, skin tones, and clothing; matte clay texture, soft shapes, gentle lighting, and consistent head-and-shoulders framing. When final assets are absent, label the 12 selectable slots and preview as temporary placeholders. Never represent these placeholders as the completed artwork collection.
- Keep portrait/photo selection independent of background color. Provide a circular pastel picker and accessible labeled preset swatches with live preview and clear selected states. Only allow Sunshine Yellow `#F4C542`, Mint `#BCE8D4`, Lavender `#CDBAF5`, Peach `#FFD6C4`, Pastel Pink `#F6C7D8`, and Baby Blue `#B9D8F5`.
- Use existing light/dark tokens for surfaces, borders, and text. Keep dark text on the approved pastel preview surfaces. Preserve the existing global appearance policy.
- Current asset status: all 12 original human clay portraits are bundled as transparent PNGs in `apps/mobile/assets/images/avatars/` (`male-01` through `male-06`, `female-01` through `female-06`). `avatar-assets.ts` maps stable IDs to static Metro requires. The selection grid, live preview, and completion preview render the actual portraits. Artwork was generated with the built-in image generation tool; exact prompts are recorded in `assets/images/avatars/provenance.json`. No external avatar service is needed.
- Photo dependency status: installation of the Expo SDK-compatible `expo-image-picker` was approved. Upload Photo opens the device picker for images only, with local circular preview, replacement, and removal. iOS permission denial offers retry or Open Settings; Android uses the system picker without requesting broad library access. Cancelling or failing selection preserves the current photo/avatar and background. No image is uploaded or stored in a persistent account. Real iOS/Android permission prompts, cancellation, and limited-library access still require device testing. Web cancellation behavior depends on browser support for file-picker cancellation events.

**Deliverable:** Navigable onboarding/auth prototype.

**Acceptance:** All flows navigate; no blank screens; validation works; keyboard does not cover CTA; demo actions visibly identified; app starts on both platforms.

### Codex prompt — Phase 2

```text
Implement ONLY Phase 2 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Preserve splash, welcome, and three onboarding slides. Connect Welcome → Onboarding → email-only sign-in → six-box automatic DEMO verification → display-name/profile customization. Implement one accessible OTP input, six visible digit boxes, autofill/paste/Backspace, automatic submission, duplicate protection, invalid/expired states, resend countdown, and edit email without a manual Verify button. Profile setup includes local photo selection after dependency approval, 12 human clay portrait choices or clearly labeled missing-art placeholders, and an independent circular six-pastel background picker with presets and live preview. Preserve draft values in memory through normal navigation; do not persist accounts or upload photos. Keep accessible keyboard/focus behavior, local validation, and loading/error states. No real OTP validation, email sending, backend, database, or authenticated sessions. Reuse Phase 1 tokens/components, preserve Expo Router compatibility and legacy auth links, run TypeScript/tests/platform exports, report missing artwork, dependency approvals, physical-device gaps, and stop before Phase 3.
```

---

## Phase 3 — Household creation and joining

**Objective:** Make the household setup flow friendly and comprehensible.

**Screens:** `RUI-09`–`RUI-12`, plus setup checklist.

**Tasks**
1. Create or Join selection cards matching reference (yellow and lavender accents).
2. Create Household form with name, optional description, selectable icons.
3. Join Household with invitation code, invalid/expired/pending states.
4. Pending membership screen; membership requests mock management UI.
5. Setup checklist: members, chores, availability, first plan.
6. Route to Home only when the demo household state is active; keep mock data clearly separate from production logic.

**Deliverable:** Complete navigable household onboarding.

**Acceptance:** Can traverse create/join/pending/demo approved states; errors are understandable; unauthorized household content not accidentally shown in UI simulation.

### Codex prompt — Phase 3

```text
Implement ONLY Phase 3 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Create the household entry, create household, join household, membership pending, and setup checklist screens. Use Roomie's approved playful yellow/cream/pastel design and existing shared components. Use a small typed, fictional demo household state to demonstrate transitions; no real API calls, fabricated approvals, or database changes. Make invalid/expired codes and pending approval visible and testable. Respect existing navigation, validate forms, run checks, and stop after Phase 3.
```

---

## Phase 4 — Main tabs, Home, Chores, and detail flows

**Objective:** Deliver the most demonstrable portfolio UI experience.

**Screens:** `RUI-13`–`RUI-18`.

**Tasks**
1. Implement five-tab navigation: Home, Chores, Schedule, Fairness, Household; show active tab in yellow.
2. Home: greeting, household switch/name, notifications, weekly completion card, today/upcoming chores, pending approvals.
3. Chores: filters All/Mine/Upcoming/Completed, task cards with pastel category icons, search, add.
4. Chore Details: assigned member, due date, effort, recurrence, assignment explanation, Mark as Done, Request Reschedule.
5. Create/Edit Chore form; completion confirmation dialog; reschedule request form.
6. Use one typed shared demo-data module to avoid inconsistent counts between screens.
7. Update demo state predictably when marking a chore complete; show confirmation before changing state.

**Deliverable:** Functional interactive Home + Chores prototype.

**Acceptance:** Every visible button works or is clearly disabled; filters change results; completion updates progress; no duplicate completion; navigation preserves tab state; no hardcoded demo metrics contradict task data.

### Codex prompt — Phase 4

```text
Implement ONLY Phase 4 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Build the five-tab shell and polished Home, Chores, Chore Details, Create/Edit Chore, completion confirmation, and reschedule request screens. Follow the approved Roomie reference closely in hierarchy and styling, but improve touch target sizes and responsiveness. Use one typed local fictional dataset and derived UI counts, not duplicated hardcoded numbers. Completion and filters must work in demo state, with confirmation and feedback. Do not add backend integration or fairness algorithm logic yet. Preserve existing routes safely, run TypeScript/lint checks, verify navigation, and stop.
```

---

## Phase 5 — Schedule and availability

**Objective:** Build readable schedule planning and safe class import review.

**Screens:** `RUI-19`–`RUI-22`.

**Tasks**
1. Weekly calendar/list with labeled busy (lavender), available (mint), and unknown states.
2. Add/edit availability with day, start/end time, repeat, overlap validation.
3. Week navigation, empty/loading states, and responsive scroll behavior.
4. Class schedule import UI: file picker, selected file, processing, failure, and manual-entry fallback.
5. AI extraction review UI: original preview, editable extracted entries, add/delete corrections, explicit Confirm.
6. **Do not claim AI extraction works** until a real service is connected; use clearly labeled mock extraction samples or leave the feature in demo mode.
7. Show only appropriate availability summaries to housemates, not private class details.

**Deliverable:** Interactive availability calendar and clearly labeled demo import/review flow.

**Acceptance:** Time validation works, calendar changes reflect local state, extraction is never auto-confirmed, manual fallback works, no private schedule exposed in household views.

### Codex prompt — Phase 5

```text
Implement ONLY Phase 5 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Build Roomie's weekly availability screen with lavender busy blocks and mint available blocks, editing controls, conflict validation, and safe-area scrolling. Add class schedule import and review screens as a clearly labeled DEMO flow until an actual extraction API exists. Require explicit user review/correction/confirmation; provide manual entry and failure states. Keep private class details separate from shared availability. Use typed local data and existing components; do not introduce AI calls, backend changes, or NativeWind. Run checks and stop.
```

---

## Phase 6 — Fairness, weekly plan, and unanimous approval

**Objective:** Make Roomie's distinctive value transparent and trustworthy.

**Screens:** `RUI-23`–`RUI-25` plus assignment explanation/change request.

**Tasks**
1. Fairness Overview: rolling 4-week range, effort totals, labeled member distribution chart, legend, explanatory copy.
2. Assignment explanation shows availability, effort, rotation/fixed rule, and recent history; explanation must reflect the actual engine when integrated.
3. Proposed Weekly Plan: assignment cards, week range, warnings, review/approve/request changes.
4. Approval Status: named members, pending/approved/requested changes, plan version.
5. UI-only simulation may use a typed deterministic mock plan, clearly labeled. **Do not invent fairness calculations or describe them as production results.**
6. A plan is active only after all required members approve the **same version**. If plan changes, clear outdated approvals.
7. Avoid competitive leaderboards or shaming language; fairness is a shared planning aid.

**Deliverable:** Explainable fairness and plan-approval prototype.

**Acceptance:** Charts include numbers/units, no contradictory totals, plan cannot be falsely labeled approved, plan version changes invalidate previous approvals, request changes shows clear status.

### Codex prompt — Phase 6

```text
Implement ONLY Phase 6 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Create polished Fairness Overview, Assignment Explanation, Proposed Weekly Plan, Approval Status, and Request Changes screens using Roomie's approved design. Reuse the existing @roomie/fairness-engine package only after inspecting its actual API; otherwise show explicitly labeled deterministic demo values and do not pretend to calculate real fairness. Display the rolling four-week period, effort units, and accessible member breakdown. Enforce UI state rules: unanimous approval of the same plan version is required, edits invalidate old approvals, and unapproved plans stay proposed. No backend integration or unrelated features. Run checks and stop.
```

---

## Phase 7 — Notifications, household members, profile, themes

**Objective:** Complete the 17-panel reference and essential supporting settings.

**Screens:** `RUI-26`–`RUI-30`.

**Tasks**
1. Notifications list: All/Chores/Approvals/Household, read/unread, context navigation.
2. Household/Members: household header, members, invite, pending requests, preferences.
3. Profile: avatar, edit profile, security, appearance, notification preferences, privacy, help, logout.
4. Light/dark/system theme using tokens; persist preference if a suitable existing storage mechanism is present.
5. Restrict management actions based on demo role permissions; never show fake success for real account deletion.
6. Audit all screens for empty/loading/error/disabled states.

**Deliverable:** Complete navigable reference screen set and supporting settings.

**Acceptance:** Tabs and deep links work; theme consistent; settings controls perform actual local behavior or are visibly demo/disabled; no private data leaks in shared UI.

### Codex prompt — Phase 7

```text
Implement ONLY Phase 7 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Complete Notifications, Household/Members, Invite/Requests, Profile, and Settings screens based on the approved Roomie mockup. Implement meaningful demo read/unread, navigation, and local appearance settings, with light/dark/system support using typed tokens. Use safe role-based UI gating for household management. Avoid fake destructive account operations or false backend success. Add empty/error/loading states and verify the full 17-panel visual reference coverage. Run checks and stop.
```

---

## Phase 8 — UX polish, accessibility, testing, and portfolio showcase

**Objective:** Convert the prototype into a dependable, polished demo before backend integration.

**Tasks**
1. Audit every screen against the uploaded reference and design tokens.
2. Test smaller phones, large text, dark mode, safe areas, keyboard, scroll, and tab overlap.
3. Add screen-reader labels, logical focus order, meaningful status text, reduced-motion handling.
4. Check contrast and status differentiation beyond color alone.
5. Verify all buttons and links; no dead ends or fake success.
6. Add focused tests for component states and UI navigation; validate local state consistency.
7. Capture representative iOS and Android screenshots, plus a short guided demo flow.
8. Document which screens are functional UI demos versus connected to backend services.
9. Commit only after review; keep a known-good recovery point.

**Deliverable:** Portfolio-ready interactive mobile UI demo and UI test checklist.

**Acceptance:** No major navigation errors, readable and operable on supported devices, TypeScript/lint/tests pass, demo claims accurate.

### Codex prompt — Phase 8

```text
Implement ONLY Phase 8 of ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md. Audit and polish the existing Roomie mobile UI against the approved composite mockup. Prioritize accessibility, responsive layouts, small-screen and large-text behavior, safe areas, keyboard handling, reduced motion, contrast, light/dark theme, consistent component states, and working navigation. Add appropriate tests and a concise portfolio demo walkthrough. Do not add new product features, backend endpoints, dependencies, or NativeWind. Run existing checks and report issues fixed, unresolved limitations, and device testing still needed. Stop after Phase 8.
```

---

## Phase 9 — Optional: real API and business-logic integration (separate project milestone)

**Not required to finish the UI/UX prototype.** Connect existing Express/Prisma/MySQL API, authentication, membership authorization, schedule import service, and shared deterministic fairness engine only after backend contracts and security requirements are defined.

**Integration order:** authentication → household membership → chores → availability → fairness plan generation → approvals → notifications → optional AI extraction.

**Guardrails:** use real server validation, no plaintext passwords, server-authoritative approval states, explicit error handling, privacy boundaries, and tests. Do not silently replace demo data with partially wired production flows.

---

## 5. UX acceptance scenarios (run at the end of relevant phases)

1. **First launch:** App opens without a stuck splash to Welcome; onboarding Next/Back/Skip leads to email sign-in.
2. **Passwordless demo:** Invalid email, incomplete/incorrect/expired example codes show feedback. Resend respects its countdown; edit email invalidates progress. Profile validates display name with optional avatar, then stops at demo completion. Keyboard never hides submission. No real account or session is created.
3. **Create household:** User enters name, selects icon, sees setup checklist.
4. **Join household:** Invalid invitation shows a helpful error; pending request does not grant household access.
5. **Home to chores:** User opens an assigned chore, reads details, confirms completion, and sees progress update.
6. **Chore filters:** All/Mine/Upcoming/Completed show the correct derived subsets.
7. **Availability:** User adds a Monday time block; overlapping entries are flagged and editable.
8. **Schedule import:** User sees a sample extracted class at the wrong time, edits it, then explicitly confirms; no automatic acceptance.
9. **Fairness:** User sees a four-week workload breakdown with effort units and an explanation of an assignment.
10. **Approval:** Two of three members approve; status remains pending. Editing the proposal invalidates previous approvals.
11. **Notifications:** Tapping a weekly-plan notification opens the correct plan review screen.
12. **Theme:** Switching to dark mode updates all visible surfaces and text without contrast failures.
13. **Accessibility:** Larger text and screen-reader labels remain usable; controls are not hidden under bottom tabs.
14. **Offline:** Demo/local screens clearly communicate unavailable server actions rather than claiming successful sync.

---

## 6. Recommended implementation sequence and commit checkpoints

| Checkpoint | Scope | Suggested commit message |
|---|---|---|
| 0 | Audit only | No commit required |
| 1 | Theme and primitives | `feat(mobile): add Roomie design tokens and UI primitives` |
| 2 | Onboarding and auth UI | `feat(mobile): add onboarding and auth screens` |
| 3 | Household onboarding | `feat(mobile): add household setup flow` |
| 4 | Tabs, home, chores | `feat(mobile): build home and chore management UI` |
| 5 | Schedule UI | `feat(mobile): add availability and schedule review UI` |
| 6 | Fairness and approval | `feat(mobile): add fairness and weekly plan review UI` |
| 7 | Notifications/settings | `feat(mobile): complete household and settings UI` |
| 8 | Polish/testing | `test(mobile): polish and validate Roomie mobile UX` |

**Important:** The user decides when to commit. Codex should report results and ask before making a commit if the user has not authorized it.

---

## 7. One-time master prompt for Codex

**Recommended:** Save this plan under `D:\roomie\docs\ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md` and use the phase-specific prompts **one at a time**. Do **not** request the whole UI in a single unverified pass.

```text
Read docs/ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md completely, then inspect the current Roomie repository. Use the user's approved composite Roomie mockup as the visual reference: cream backgrounds, yellow accents, rounded cards, friendly house illustration, pastel lavender/mint/peach category treatments, and five-tab mobile navigation. This is an existing working Expo SDK 58 + React Native + TypeScript pnpm monorepo; do not reset or replace it. NativeWind 5 RC caused iOS bundling failures, so keep its Metro integration disabled and use StyleSheet + typed theme tokens. Implement ONLY the phase I explicitly name, preserving all prior work. Build small, verifiable changes, use accessible responsive components, separate fictional demo state from real backend behavior, run available TypeScript/lint/tests, and report files changed, results, limitations, and the next manual device test. Stop after the requested phase; do not automatically advance, commit, install packages, or modify the backend.
```

---

## 8. What is explicitly NOT part of the initial UI implementation

- Real account creation/login without a working API.
- Real AI schedule extraction without an integrated service.
- Real fairness calculations without inspecting/integrating the existing shared engine.
- Automatic weekly approval without all required members' consent.
- Real push delivery, database persistence, account deletion, or payments.
- NativeWind reactivation, Expo upgrades, or broad project restructuring.
- Unrequested gamification, leaderboards, expense tracking, or social feeds.

---

## 9. Definition of done for the UI/UX milestone

The UI/UX milestone is complete when the approved reference's 17 key screens are faithfully represented in a coherent, navigable mobile app; essential supporting flows are present; demo behavior is explicitly identified; responsive and accessible states are covered; iOS and Android have been tested; and the working Expo project remains stable. Backend integration is a **separate milestone**, not a hidden requirement of this visual implementation plan.
