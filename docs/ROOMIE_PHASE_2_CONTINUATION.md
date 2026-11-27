# Roomie Phase 2 continuation notes

Saved: 2026-11-25

## Read this first tomorrow

We are defining Roomie's functionality-first master development plan. Phase 1 repository audit is complete. Phase 2 MVP scope and business rules are in progress. The user is pausing to rest and wants to continue from this note, without repeating the discussion.

Next action: prepare one consolidated Phase 2 draft containing the approved rules below and clearly labeled recommendations for unresolved gaps. Do not continue with a long series of one-question-per-message approvals. The user explicitly asked how much discussion remained; bundle the remaining decisions for review.

No application features, database schema, migrations, dependencies, or backend setup are authorized by this note. Only planning documents have been created. Discuss and obtain agreement on each phase report before advancing. The user requests at least 92% confidence before proceeding; use evidence-based qualitative confidence and do not inflate scores to pass that threshold. Confidence in a planning approach is different from implementation readiness.

Suggested restart prompt:

> Read docs/ROOMIE_PHASE_2_CONTINUATION.md and docs/ROOMIE_FUNCTIONAL_PHASE_1_AUDIT.md. Continue our functionality-first planning from the saved decisions. Prepare the consolidated Phase 2 draft with approved rules separated from unresolved recommendations. Do not implement application features yet.

## Objective and constraints

- Finish end-to-end functional workflows before dedicated visual polish.
- Preserve Expo, React Native, Expo Router, TypeScript, pnpm monorepo, Node.js/Express backend direction, shared contracts package, and dedicated fairness-engine package.
- Preserve StyleSheet and existing design tokens. NativeWind remains disabled.
- Keep usability, accessibility, security, and data integrity throughout functional development.
- Keep the proposed relational schema normalized and manageable. No migrations or database implementation during planning.
- The user's original feature list is a review checklist, not blanket approval to expand MVP.
- The original API request ended at “For each endpoint, specify:”. No subsequent field list was supplied. Recommend an inventory covering method/path, purpose, authentication/authorization, request/response, validation, business rules, errors, concurrency/idempotency, and dependencies; mark this as a proposed reporting format.

## Phase 1 evidence

Read `ROOMIE_FUNCTIONAL_PHASE_1_AUDIT.md` for the detailed report and source references.

- Audited commit: `8019f7a`.
- Working mobile onboarding, email verification, and profiles are demos with in-memory state.
- Welcome, reusable UI primitives, typed themes, avatars, and local photo selection exist.
- `apps/api`, `packages/shared`, and `packages/fairness-engine` are empty directories.
- No production authentication, persistent accounts, household management, chores, scheduling, fairness, approvals, or notifications exist.
- Fifteen helper tests passed; mobile TypeScript passed during the audit.
- Lint was blocked by missing ESLint configuration; Expo attempted setup and encountered a network permission failure. Do not treat lint as passing.
- No Android/iOS runtime verification was performed in this audit.
- The old UI plan mentions an existing Express/Prisma/MySQL backend and fairness engine absent from source. MySQL/Prisma approval remains unconfirmed.
- No separate proposal, SRS, or ADR was found. The user chose to define and approve the MVP together.
- Phase 1 baseline confidence: 95%. This is not production-readiness confidence.

## Planning sequence

1. Repository audit, complete; user moved on to Phase 2.
2. MVP scope and business rules, current phase.
3. End-to-end workflows and state transitions.
4. Backend architecture and database design, including comparison, entity specifications, and Mermaid ERD.
5. APIs and integrations.
6. Development milestones and testing.
7. Consolidated master-plan approval before application implementation.

## Confirmed Phase 2 decisions

These were explicitly approved in the conversation. Later decisions below replace earlier conflicting proposals.

### Membership and administration

- Maximum ten active members, including the admin. The user corrected the initial proposal of six.
- One person can create a household and begin setup. Shared planning requires at least two active members.
- Household creator starts as admin. Only the admin approves/rejects membership requests. Unanimous admission was replaced.
- Invitation codes/links create pending requests, not immediate access. Pending applicants do not count toward capacity and cannot access private household content.
- Capacity must hold even with concurrent admissions.
- Regular departure requires notification, not permission. The member confirms leaving; membership/access ends and remaining members receive in-app notification.
- Preserve completed effort and history; flag unfinished chores for resolution without automatic reassignment.
- When the admin leaves, automatically appoint the longest-serving remaining approved member, using membership approval date. No acceptance is required. Transfer and departure should occur together.
- “Active member” in succession means current approved membership, not recently online.
- Notify remaining members and the new admin. If nobody remains, archive the household and preserve history.
- Admin authority does not bypass agreed chore-plan consent. Exact administrative permissions beyond membership admission and succession still need consolidation.

### Household activation

All five prerequisites are approved before generating the first weekly plan:

1. At least two active members.
2. All active members confirm the current Fairness Agreement.
3. At least one chore has effort, recurrence or due date, and assignment rules.
4. Every active member submits availability covering the planning week. Explicit no-availability is valid; missing availability is not.
5. Household timezone and week-start day are set.

These enable generation only. A plan still needs approval to activate.

### Effort and fairness

- Light = 1 point, Medium = 2, Heavy = 3.
- Fixed assignments count toward workload.
- Proposed effort is used for planning; completed-effort history records work once completed.
- Effort changes apply prospectively and preserve past records.
- Availability controls when work can be scheduled. It does not automatically reduce fair share.
- Workload reductions require household agreement; exact consent threshold and reduction representation still need definition.
- If availability cannot accommodate a share, flag conflicts and propose alternatives. Do not silently redistribute or assign outside availability.
- Four-week planning window = previous three household weeks plus the week being planned.
- Previous weeks use completed effort; the proposed week uses planned effort. Show them separately.
- Balance toward agreed shares subject to availability and assignment constraints.
- Adjust targets by active membership days. New members inherit no earlier backlog.
- Joining does not automatically change an approved plan. Changes follow approval rules.
- Exact formula, rounding, partial-week attribution, and example-based validation remain unfinished. A simple 7:3 membership-days example was accepted as direction, not a complete algorithm.

### Unfinished work and carryover

- Overdue work remains assigned until an approved change resolves it, except departure makes it unresolved.
- Incomplete work earns no completed points.
- Outstanding work counts when assessing capacity and remains separate from completed effort. It must not automatically reward non-completion with less future responsibility.
- Deferral needs a proposed deadline and consent.
- Carryover preserves the same occurrence; completing it earns points once across week boundaries.
- Later recurring occurrences remain distinct unless the household explicitly approves skipping or combining work. Exact approval and accounting semantics for combining remain unresolved.
- Repeated unfinished work is flagged for discussion; no automatic penalties or reassignment.

### Weekly plan consent and expiration

- Every active member, including admin, confirms the final proposal version before activation.
- During review, members whose assignments, deadlines, or workload change must review the changed details again.
- Targeted review does not replace unanimous final confirmation. Old-version approval never silently counts as final confirmation of a new version.
- Post-activation changes need affected-member consent and the specific thresholds below.
- Every proposal has a visible deadline in household timezone, before the earliest proposed chore starts.
- Members may request changes or decline. Silence never counts as consent.
- Missing unanimity at the deadline expires the proposal. None of its assignments activate.
- Previously approved work remains under its existing dates; never automatically repeat the previous weekly plan.
- Any member may prepare a revised proposal with future dates. Preserve expired proposals and decisions.
- In-app reminders identify pending confirmations. Timing and push delivery are unresolved.

### Fairness Agreement revisions

- Any active member can propose a revision.
- Every active member, including admin, must approve it.
- Current agreement remains effective until approval; revisions have explicit effective weeks.
- Approved plans and completed records retain their original rules.
- Applying new rules to existing plans requires separate plan changes and consent.
- New members accept the current agreement before planning participation.
- Rules for a four-week window spanning agreement versions need worked examples.

### Availability and schedules

- Schedules have start/end dates; future schedules can be prepared in advance.
- Date-specific exceptions override regular weekly availability.
- Overlapping schedule versions must be corrected before saving.
- Missing/expired availability is unknown, never implicitly available.
- Schedule changes flag conflicts without silently altering approved assignments.
- Housemates see availability summaries; class names and private schedule details remain owner-only.

### Completion and corrections

- Only the assigned member marks a chore complete.
- Credit the effort recorded on the assignment once, in the week actually completed. Retain original due date.
- Members may raise concerns about completion.
- Corrections require an explanation and confirmation from the assigned member plus one other active member.
- Preserve the original record and adjust credit; do not erase history.
- If another roommate performs the chore, approve reassignment before they record completion and receive credit.
- Corrections involving an unavailable/departed assignee remain unresolved.

### Changes to active plans

| Change | Approved consent threshold |
|---|---|
| Reschedule within same week, affecting nobody else | Assignee plus one other active member |
| Voluntary reassignment | Current assignee and willing recipient |
| Swap | Both assignees |
| Deferral to another week | All active members |
| Change affecting additional members | Those members also approve |

- Existing assignment remains until change approval. Expired requests leave an unresolved conflict; no silent application.
- Completed work follows correction rules, not reassignment.
- Define “affected” precisely and reconcile these thresholds with pending-plan review during consolidation.

### Chore definitions and recurrence

- All active members can create/manage chore definitions or propose edits.
- Use effort and assignment rules from the approved agreement.
- Edits/archiving affect future proposals; never silently modify approved assignments or history.
- Fixed assignments still require consent through plan approval. Admin follows the same consent rules.
- Supported recurrence: one-time with due date; selected weekdays every week or every two weeks.
- Monthly/more complex recurrence is deferred.
- Fixed: suggest the same member each occurrence.
- Rotating: cycle eligible members in stable order.
- Adaptive: choose based on availability and fairness calculation.
- Unavailable fixed/next-rotation member produces a conflict and suggested alternatives, not silent reassignment or skipped turn.
- Rotation cursor behavior after approved substitutions needs a concrete rule.

## Replaced decisions: do not revive

- Six-member limit -> ten.
- Equal authority over admission / unanimous admission -> admin alone approves admission.
- Accepted admin transfer required before departure -> automatic succession to longest-serving remaining approved member.
- Admin permission required to leave -> notification-only departure.
- Leave-request reminder at 48 hours and overdue notice at seven days -> removed with approval-based leaving.
- Support fallback for stuck leave requests -> no longer needed for regular departure and was never approved as a feature.

## Proposals not yet approved

### Last question before the pause

The assistant proposed separate estimated duration and a permitted completion window for every chore. Example: a three-point Heavy chore lasts 45 minutes and needs a continuous slot within Saturday 9 AM–6 PM, the member's availability, and other assignments. If no slot fits, leave it unresolved and suggest alternatives.

The user did not approve or reject this. They asked how much discussion remained, then requested this handoff. Do not mark duration, continuous slots, or completion windows as approved.

### Earlier proposed MVP boundaries needing explicit closure

- Passwordless email OTP, unified entry, persistent sessions, profile editing, logout: consistent with user checklist and existing direction; exact account/security behavior remains to specify.
- One active household per account: present in user checklist and repeatedly used as a planning premise; include in consolidated scope for explicit confirmation.
- Manual class schedules, future schedules and breaks: proposed in MVP; detailed break/renewal behavior not fully settled.
- AI extraction deferred: recommended, not explicitly approved. User asked about risks instead of approving that feature boundary.
- Push notifications deferred: recommended, not explicitly approved. In-app-only reminders may be weak for unanimous approval workflows.
- No offline editing, no chat/AI mediator, advanced customization deferred: proposed boundaries, not all explicitly approved together.
- Automatic pause of new planning below two members follows activation direction, but handling retained assignments with one remaining member needs definition.
- Assigning departed members' unresolved chores to a volunteer plus one confirmer was proposed in a departure-policy question. The user instead corrected departure permission behavior. Treat that threshold as unapproved.
- Invalidating pending proposals after membership changes was proposed in the same discussion; finalize it explicitly.

## Remaining work, bundled into four groups

### 1. Scheduling details

Duration versus effort; completion windows versus exact time slots; timezone and week start; daylight-saving/date boundaries; schedule renewal and academic breaks; recurrence boundaries and rotating substitutions.

### 2. Approval and membership edge cases

Members joining/leaving mid-review; outdated generation inputs; definition of affected members; approval rejection and request expiry; disputed completion involving departed members; workload-reduction consent; one-member household behavior; admin succession tie-breaking; unresolved chores after departure.

Also resolve how to avoid generating impractical plans when someone explicitly reports no availability. The approved activation rule permits generation with explicit zero availability; the planner must return honest conflicts rather than false feasibility.

### 3. MVP boundary decisions

AI extraction, push reminders, account controls and retention, manual scheduling scope, offline behavior. Distinguish essential workflows from optional additions. Do not silently mark earlier recommendations approved.

### 4. Consistency review and approval

Test concrete examples across membership proration, agreement versions, cross-week completion, carryover, and consent. Produce a decision register with approved/proposed/unresolved/deferred status. Assign an overall Phase 2 readiness confidence only after review. Individual conversational scores of 93–95% are not proof that the whole phase is ready.

## Later technical planning requirements

- Explain a simple Express application structure with routes/controllers/services/data access, authorization, validation, logging, errors, environment setup, jobs, email, optional AI, and automated tests.
- Compare relational database choices unless prior approval can be established. Do not silently finalize MySQL, PostgreSQL, Prisma, or another ORM.
- Design normalized entities with attributes, PK/FK, relationships, constraints, indexes, and retention; include Mermaid ERD.
- Map each user-journey stage to screens, services, entities, endpoints, rules, validation, dependencies, failures, and acceptance criteria.
- Produce dependency-ordered end-to-end implementation milestones with tests and report gates.
- Keep advanced UI polish after functional stability; preserve accessibility throughout.

## Next-session stopping rule

Present the consolidated Phase 2 draft and grouped decisions for user review. Do not scaffold the backend or implement any approved business rule merely because the user accepted its behavior during planning. The user wants to agree on reports before implementation.
