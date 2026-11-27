# Roomie functionality-first plan: Phase 1 audit

Date: 2026-11-25  
Audited commit: `8019f7a`  
Status: Audit complete; report awaiting user agreement.  
Confidence: 95% in the repository baseline, not production readiness.

## Scope and evidence limits

This is Phase 1 of the functionality-first planning sequence discussed with the user. It is not Phase 1 of the older UI implementation plan. The deliverable is a repository audit. No application features, migrations, database setup, dependency installation, or commits are part of this phase.

Evidence includes the tracked-file inventory, repository directories, package manifests, configuration, mobile routes, authentication and onboarding source, existing tests, and project documentation. Generated files and installed dependencies are not application implementation evidence. No Android or iOS runtime test was performed in this audit. Source inspection and passing helper tests do not establish complete end-to-end functionality.

## Repository baseline

| Location | Actual state |
|---|---|
| Root `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml` | pnpm workspace configured for `apps/*` and `packages/*`; mobile and API development commands declared |
| `apps/mobile` | Only implemented application package; Expo, React Native, Expo Router, TypeScript |
| `apps/api` | Empty directory; no package manifest, server, routes, or database integration |
| `packages/shared` | Empty directory; no reusable contracts or validation implementation |
| `packages/fairness-engine` | Empty directory; no algorithm, public API, or tests |
| `docs` | Existing UI/UX phased plan; no separate proposal, SRS, or architecture decision record found |

The root API command names `@roomie/api`, but that package does not exist yet. A command declaration is not evidence of an implemented service.

Mobile manifest versions include Expo `~58.0.26`, React Native `0.88.1`, Expo Router `~58.0.32`, and TypeScript `~6.0.3`. These are manifest declarations, not a compatibility certification. Mobile TypeScript extends the Expo base configuration and enables strict checking.

NativeWind and related CSS dependencies remain installed. `apps/mobile/metro.config.js` uses the default Expo Metro configuration without NativeWind integration. Existing Roomie screens use StyleSheet and tokens in `src/theme`. Preserve this direction.

## Feature classification

“Completed and verified” below applies only to the named tested helper behavior. It does not imply a completed production workflow.

| Feature | Classification | Evidence and limitation |
|---|---|---|
| Demo email validation, OTP timing, profile state transitions | Completed and verified within demo scope | `apps/mobile/tests/auth-logic.test.mjs` passes against `src/features/auth/auth-logic.ts`; fixed public code, no server |
| Photo-picker helper validation and failure handling | Completed and verified within helper scope | `apps/mobile/tests/photo-picker.test.mjs`; native picker itself not device-verified |
| Welcome, onboarding, startup illustration loading | Implemented but unverified on devices in this audit | `src/app/(main)/index.tsx`, `src/features/onboarding/`; startup has retry/continue behavior |
| UI primitives and typed theme tokens | Implemented but unverified visually in this audit | `src/components/ui/`, `src/theme/`; typecheck passes |
| Persistent onboarding progress | Partially implemented | `onboarding-context.tsx` uses session-only React state; no persistent completion marker |
| Unified email entry and verification | Demo or mock implementation | `auth-form.tsx`, `verification-screen.tsx`, `demo-auth-context.tsx`; simulated request timing and code `123456` |
| Profile setup, avatars, local photo selection | Demo or mock implementation | `profile-screen.tsx`; profile lives in memory, photos are not uploaded |
| Legacy login/register/recovery routes | Implemented compatibility redirects | Route files redirect to `/auth/sign-in`; no separate password workflow |
| Production OTP, email delivery, accounts, sessions, logout | Not implemented | No backend or production auth adapter; demo reset is not session revocation |
| Household creation, invitations, admission, activation, departure | Not implemented | No corresponding feature modules, routes, or service |
| Fairness Agreement and revisions | Not implemented | No agreement storage, rules, or consent workflow |
| Chore CRUD, recurrence, deadlines, fixed/rotating assignment | Not implemented | No chore implementation |
| Availability, exceptions, class schedules, validity and renewal | Not implemented | No schedule implementation |
| AI schedule extraction and review | Not implemented | No import or extraction integration; final MVP inclusion unresolved |
| Adaptive planning and four-week fairness | Not implemented | Fairness-engine directory empty |
| Weekly approval, targeted reapproval, expiration, reminders | Not implemented | No plan state machine or jobs |
| Completion history, concerns, rescheduling, reassignment, carryover | Not implemented | No assignment or effort records |
| Household dashboard, notifications, pending actions | Not implemented | Current Home is a welcome screen; navigation has Home and Explore starter tabs |
| Theme customization | Partially implemented; refinement deferred | Light/dark token sets exist, but app configuration and root layout use light-mode policy; no saved preference |
| Advanced visual customization and polish | Deferred by current user direction | Follow functional completion; basic usability and accessibility remain required throughout |

Paths beginning with `src/` in this table are relative to `apps/mobile`.

## Documentation reconciliation

Primary document reviewed: `docs/ROOMIE_UI_UX_PHASED_IMPLEMENTATION_PLAN.md`.

| Documentation statement or direction | Source evidence | Planning consequence |
|---|---|---|
| Existing Express/Prisma/MySQL API and shared fairness engine | Backend and package directories are empty | Treat implementation as new work. MySQL/Prisma is a documented mention, not sufficient evidence of an approved technology decision |
| Welcome route at `src/app/index.tsx` | Current route is `src/app/(main)/index.tsx` | Use actual route structure when planning changes |
| Five household tabs and functional screens | Current native tabs are Home and Explore | Planned screens must not be counted as completed |
| Older navigation refers to login/register/recovery | Source redirects legacy routes to unified email entry | Preserve passwordless direction |
| Role-based management permissions | Current user checklist asks for equal member permissions | Resolve admission and consent policies explicitly; do not silently introduce owner/admin authority |
| Plan edits invalidate approvals; same-version unanimity required | User checklist also requests targeted reapproval | Define which consent survives which edits before designing approval storage or APIs |
| Backend integration follows UI polish | Current user instruction prioritizes functional workflows | New master plan will replace development sequencing while retaining the design system |
| README recommends npm and starter reset instructions | Root workspace is pnpm; user prohibits replacement | Treat README as starter documentation, not authorization to reset or change package managers |

Other relevant files reviewed include `apps/mobile/AGENTS.md`, `apps/mobile/README.md`, package manifests, Metro configuration, TypeScript configuration, and `app.json`. No separate completion report, proposal, SRS, SQL schema, Prisma schema, or ADR was found in the inspected project files. This does not establish that external requirements do not exist.

## Verification record

The following checks ran during this conversation against the unchanged baseline:

| Check | Result |
|---|---|
| `node --test apps/mobile/tests/auth-logic.test.mjs apps/mobile/tests/photo-picker.test.mjs` | 15 passed, 0 failed |
| `pnpm --filter @roomie/mobile exec tsc --noEmit` | Passed |
| `pnpm --filter @roomie/mobile lint` in CI mode | Failed: no ESLint configuration; Expo attempted automatic setup and encountered `EACCES` network failure |
| Initial and subsequent `git status --short` | Clean before creating this report; Git warned that the global ignore file was inaccessible |
| Android and iOS manual checks | Not run; no device verification claimed |

Node emitted a module-type warning when importing TypeScript helpers. Tests still passed. The mobile package has no `test` script, so the root recursive test command cannot be assumed to execute these tests; this audit invoked them explicitly.

Lint setup is future foundation work. Do not install or generate configuration as part of this documentation-only phase. No check failure was repaired here.

## Preserved direction

- Keep Expo, React Native, Expo Router, TypeScript, pnpm, and the monorepo.
- Keep Node.js/Express/TypeScript as the proposed backend direction specified by the user.
- Keep dedicated shared and fairness-engine packages, implementing them only when their contracts are approved.
- Keep StyleSheet and existing design tokens; leave NativeWind integration disabled.
- Reuse usable screens and components, replacing demo state with real services at the appropriate milestone.
- Preserve loading, error, keyboard, accessible-control, and privacy behavior during functional development.

## Decisions required in Phase 2

| Decision | Why it blocks downstream planning |
|---|---|
| Authoritative approved requirements and exact MVP scope | The review checklist is not permission to expand MVP |
| Maximum membership, admission threshold, one-active-household semantics | Determines membership constraints, authorization, and concurrent admission behavior |
| Household activation prerequisites and departure behavior | Determines eligibility for planning and handling of outstanding assignments |
| Effort levels, rolling-window boundaries, membership adjustment | Determines the actual fairness calculation and history requirements |
| Agreement approval and revision policy | Determines which rules apply to existing and future plans |
| Affected-member definition, targeted reapproval, final unanimity | Determines valid consent after edits, membership changes, and deadlines |
| Timezone, week boundary, schedule expiry, unknown availability | Determines recurrence, scheduling, and expiration behavior |
| Deferral, carryover, completion corrections, and effort attribution | Determines how to prevent duplicate counting and preserve history |
| Database/ORM prior approval and AI extraction MVP status | Determines technology comparison and conditional integration scope |

These remain unresolved. Phase 1 does not silently choose values or mark downstream implementation ready.

## Phase conclusion and review gate

The audit is complete with 95% confidence in its repository baseline. This is a qualitative assessment supported by source inspection and limited automated checks, not a statistical probability. External requirements and native runtime behavior remain unverified.

Accepting this report confirms the baseline only. The next phase is requirements reconciliation, producing an MVP register and explicit business-rule decisions. Await user agreement on this report before advancing. No application implementation is authorized by this audit's completion.
