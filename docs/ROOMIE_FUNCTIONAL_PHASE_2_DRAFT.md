# Roomie Functionality-First Plan: Phase 2 Consolidated Draft (MVP Scope & Business Rules)

**Date:** 2026-11-27  
**Baseline Commit:** `8019f7a` (per [ROOMIE_FUNCTIONAL_PHASE_1_AUDIT.md](./ROOMIE_FUNCTIONAL_PHASE_1_AUDIT.md))  
**Status:** Draft for bundled user review — **no implementation, backend scaffolding, schema, or dependency changes authorized.**  
**Current Phase 2 Readiness Confidence:** **74% (Below 92% gate)** — *see Section 5 for the evidence-based breakdown and exact closure criteria.*

---

## How to Review This Document

This document consolidates everything already approved in Phase 2 and bundles all remaining unresolved decisions into **4 reviewable groups** so we can close Phase 2 without a long chain of single-question messages.

- **Section 1** locks in rules you have already approved (and explicitly lists replaced proposals so they are never revived).
- **Section 2** presents **Groups 1–3** of unresolved decisions with concrete recommendations and clear IDs (`G1-1` … `G3-8`).
- **Section 3** presents **Group 4**: worked numerical/state consistency examples (fairness formula, agreement-version spanning, carryover, and consent).
- **Section 4** provides the **Master Decision Register** (`Approved` / `Proposed` / `Deferred (Proposed)` / `Replaced`).
- **Section 5** gives an honest qualitative confidence assessment.

To finalize Phase 2, you can reply with something like: *"Approve all recommendations except `G1-1` (prefer option B) and `G3-5` (keep in-app + email only)."*

---

## 1. Confirmed & Approved Rules (Locked Baseline)

These rules were explicitly approved prior to the pause and are carried forward unchanged.

### 1.1 Membership, Capacity & Administration
- **Capacity:** Maximum **10 active members** per household (including the admin). Capacity must hold under concurrent admissions.
- **Creation & Minimum for Planning:** One person can create a household and start setup; shared weekly planning requires **at least 2 active members**.
- **Admission:** The household creator starts as **admin**. Only the admin approves or rejects membership requests. Invitation codes/links create **pending requests**, never immediate access. Pending applicants do not count toward the 10-member cap and cannot view private household content.
- **Departure:** Regular departure is **notification-only** (no permission required). Once confirmed, membership and access end immediately, remaining members receive an in-app notification, completed effort/history is preserved, and unfinished chores are flagged unresolved (never silently reassigned).
- **Admin Succession:** When the admin leaves, the **longest-serving remaining approved member** (by membership approval date) is automatically appointed admin — no acceptance step required. Departure and transfer occur atomically; remaining members and the new admin are notified. If nobody remains, the household is archived with history preserved.
- **"Active Member" Definition:** Means current approved membership, not recently online.
- **Admin Consent Boundary:** Admin authority never bypasses agreed chore-plan or Fairness Agreement consent rules.

### 1.2 Household Activation Prerequisites (for First Weekly Plan Generation)
All 5 prerequisites must be satisfied before generating the first weekly plan (generation only — activation still requires unanimous approval):
1. At least **2 active members**.
2. All active members confirm the current **Fairness Agreement**.
3. At least **1 chore** has effort, recurrence or due date, and assignment rules.
4. Every active member submits **availability** covering the planning week (explicit "no availability" is valid; missing availability is not).
5. Household **timezone** and **week-start day** are set.

### 1.3 Effort, Fairness & Four-Week Rolling Window
- **Effort Scale:** `Light = 1`, `Medium = 2`, `Heavy = 3`.
- **Workload Accounting:** Fixed assignments count toward workload. Proposed effort is used for planning; completed-effort history records points once completed. Effort changes apply prospectively and preserve historical records.
- **Availability vs. Fair Share:** Availability controls *when* work can be scheduled; it does **not** automatically reduce a member's fair share. Workload reductions require explicit household agreement. If availability cannot accommodate a member's share, the planner flags conflicts and proposes alternatives (never silently redistributes or assigns outside availability).
- **Rolling Window:** 4-week planning window = **previous 3 household weeks (completed effort) + current week being planned (planned effort)**, displayed separately.
- **Membership-Day Adjustment:** Fair-share targets adjust by active membership days. New members inherit no prior backlog. Joining does not automatically alter an already-approved plan.

### 1.4 Unfinished Work & Carryover
- Overdue work stays assigned until an approved change resolves it (except departure, which flags it unresolved).
- Incomplete work earns **0 completed points**.
- Outstanding work counts when assessing capacity and is shown separately from completed effort; it must **not** automatically reward non-completion with less future responsibility.
- Deferral requires a proposed deadline and consent.
- Carryover preserves the **same occurrence**; completing it earns points **once** across week boundaries. Later recurring occurrences remain distinct unless the household explicitly approves skipping or combining.
- Repeated unfinished work is flagged for discussion — no automatic penalties or automatic reassignment.

### 1.5 Weekly Plan Consent & Expiration
- Every active member (including admin) must confirm the **final proposal version** before activation.
- During review, members whose assignments, deadlines, or workload change must review the changed details again; targeted review does **not** replace unanimous final confirmation. Old-version approval never silently carries over to a new version.
- Every proposal has a visible deadline (in household timezone) strictly before the earliest proposed chore starts.
- Members may request changes or decline; **silence never counts as consent**.
- Missing unanimity at the deadline **expires** the proposal; none of its assignments activate. Previously approved work remains under its existing dates (never auto-repeat the prior week's plan). Any member may prepare a revised proposal with future dates; expired proposals and decisions are preserved.

### 1.6 Fairness Agreement Revisions
- Any active member may propose a revision; **every active member** (including admin) must approve it.
- Current agreement stays active until approved; revisions carry an explicit effective week.
- Approved plans and completed records retain their original agreement rules. Applying new rules to existing plans requires separate plan changes and consent.
- New members accept the current agreement before participating in planning.

### 1.7 Availability & Schedules
- Schedules have start/end dates; future schedules can be prepared in advance.
- Date-specific exceptions override regular weekly availability.
- Overlapping schedule versions must be corrected before saving.
- Missing or expired availability is **unknown**, never implicitly available.
- Schedule changes flag conflicts without silently altering approved assignments.
- Housemates see **availability summaries only**; class names and private details remain owner-only.

### 1.8 Completion, Corrections & Active-Plan Changes
- Only the **assigned member** marks a chore complete. Effort is credited **once**, in the week actually completed, retaining the original due date.
- Members may raise completion concerns. Corrections require an explanation and confirmation from the **assigned member + 1 other active member**. Original records are preserved and credit is adjusted (history is never erased).
- If another roommate performs a chore, reassignment must be approved before they record completion and receive credit.
- Active-plan change thresholds (existing assignment remains until approved; expired requests leave an unresolved conflict; no silent application):

| Active-Plan Change | Approved Consent Threshold |
|---|---|
| Reschedule within same week, affecting nobody else | Assignee + 1 other active member |
| Voluntary reassignment | Current assignee + willing recipient |
| Swap | Both assignees |
| Deferral to another week | All active members |
| Change affecting additional members | Those additional members also approve |

### 1.9 Chore Definitions & Recurrence
- All active members can create/manage chore definitions or propose edits.
- Edits/archiving apply to future proposals only (never silently modify approved assignments or history).
- Fixed assignments still require consent through weekly plan approval.
- **Supported Recurrence (MVP):** One-time with due date; selected weekdays every week or every two weeks. Monthly and more complex recurrence are deferred.
- **Assignment Modes:** `Fixed` (suggest same member), `Rotating` (cycle eligible members in stable order), `Adaptive` (choose via availability + fairness calculation). If a fixed or next-rotation member is unavailable, produce a conflict + suggested alternatives (never silently reassign or skip a turn).

### 1.10 Replaced Proposals (Do Not Revive)
- ~~6-member limit~~ → **10 active members**.
- ~~Unanimous / equal admission~~ → **Admin-only admission**.
- ~~Admin transfer requires acceptance before leaving~~ → **Automatic succession to longest-serving remaining approved member**.
- ~~Admin permission required to leave~~ → **Notification-only departure**.
- ~~48-hour leave reminder, 7-day overdue leave notice, and support fallback~~ → **Removed**.

---

## 2. Bundled Unresolved Decisions & Recommendations

All remaining Phase 2 gaps are grouped below. Every item is currently **Proposed (Unapproved)** until you confirm or adjust it.

### Group 1: Scheduling Details

| ID | Topic | Recommended Rule (Proposed) | Alternatives / Trade-offs |
|---|---|---|---|
| **G1-1** | **Effort vs. Duration & Completion Windows** *(last question before pause)* | Keep **Effort (`1/2/3`)** separate from **Scheduling Fit**. Every chore has an **estimated duration** (defaults by effort: Light = 15m, Medium = 30m, Heavy = 60m, editable per chore) and a **permitted completion window** (defaults to full due day `08:00–22:00` household time, editable per chore). A member is considered available for an occurrence if they have at least one **continuous available block** $\ge$ estimated duration inside the permitted completion window (not already consumed by another assigned chore's duration in that same block). If no slot fits, leave the occurrence **unresolved** and suggest alternatives (other members, shifted window, or deferral). | **Option B (Simpler MVP):** Drop duration/continuous-slot packing and check only whether the member has *any* availability overlapping the chore's due day/window. Simpler to build, but can over-pack a member who only has a 15-minute gap. |
| **G1-2** | **Timezone, Week-Start & DST Boundaries** | Store all instants in **UTC**; store household timezone as an **IANA identifier** (e.g., `Asia/Manila`, `America/Los_Angeles`) and `weekStartDay` (Monday–Sunday). Interpret recurrence dates, week boundaries, and proposal deadlines in the household timezone. On **DST spring-forward**, nonexistent local times shift forward to the first valid instant after the gap; on **fall-back**, ambiguous local times use the first occurrence. Changing timezone or `weekStartDay` applies only to **future ungenerated weeks** (never retroactively mutates approved plans or historical week buckets). | None recommended; IANA + UTC is standard for preventing off-by-one-day bugs. |
| **G1-3** | **Schedule Renewal & Academic Breaks** | Support **schedule versions** with inclusive `[effectiveStartDate, effectiveEndDate]` ranges (non-overlapping validation on save) plus **date-specific exceptions** (single day or multi-day break ranges, e.g., exam week / holiday break, marked either "Unavailable" or "Custom hours"). Send an in-app renewal reminder **7 days** and **2 days** before a member's active schedule expires. Once expired with no successor schedule, availability is **unknown** and blocks new weekly plan generation until updated. | Could allow indefinite (no-end-date) schedules for non-student roommates; **Recommendation:** allow optional `effectiveEndDate = null` for regular schedules, while encouraging semester end dates when creating class schedules. |
| **G1-4** | **Explicit Zero-Availability Weeks** | Because activation allows explicit "no availability" for a planning week, the planner **does** run, assigns **0 occurrences** to that member for that week, and flags any resulting **fairness imbalance** or **unassignable fixed/rotating chores** as explicit conflicts with suggested alternatives (e.g., temporary workload-reduction proposal, deferral, or voluntary pickup by housemates whose future fairness targets reflect the extra completed effort). Never silently waive the member's fair share without an approved Fairness Agreement reduction. | Alternative: disallow zero-availability unless paired with a break/reduction request. (Not recommended — conflicts with approved activation rule.) |
| **G1-5** | **Recurrence Boundaries & Biweekly Anchor** | Weekly recurrence generates on matching weekdays within the target household week. **Biweekly** recurrence requires an explicit `anchorDate` (defaulting to the chore's creation/start date in household timezone) and fires when `(weekIndex - anchorWeekIndex) % 2 === 0` on the selected weekdays. Editing recurrence rules affects **future ungenerated weeks only**. | None; deterministic anchor avoids drift across month/year boundaries. |
| **G1-6** | **Rotation Cursor After Approved Substitutions** | Each rotating chore tracks a deterministic ordered member list (`rotationOrder`) and `nextRotationIndex`. When Member A is next in rotation:<br>1. **Normal completion:** cursor advances to the next member.<br>2. **Approved voluntary substitution/reassignment** (Member B covers for A): cursor **still advances past A** for that occurrence (so A isn't double-assigned back-to-back next week), while **B receives the completed effort points** in the 4-week fairness ledger.<br>3. **Approved swap** (A and B trade occurrences): cursor advances normally; each earns points for the occurrence they complete.<br>4. **Unavailable conflict left unresolved / skipped by household:** cursor **holds** at A unless the household explicitly approves advancing it. | Alternative: hold cursor at A whenever B substitutes so A owes the next turn. (Can feel punitive when B already gets fairness credit; advancing cursor + crediting B's effort is cleaner and avoids double-counting.) |

---

### Group 2: Approval, Consent & Membership Edge Cases

| ID | Topic | Recommended Rule (Proposed) | Alternatives / Trade-offs |
|---|---|---|---|
| **G2-1** | **Admin Permissions Scope** | Strictly scope **admin-only** actions to: (1) approve/reject pending join requests, (2) generate/revoke invitation codes, and (3) update household profile metadata (name, description, icon). **All other actions** (creating/editing chores, generating/editing proposals, proposing Fairness Agreement revisions, changing household timezone/week-start) are open to all active members and governed by the shared consent rules (with timezone/week-start changes requiring unanimous active-member consent like agreement rules). | Alternative: make timezone/week-start admin-only. (Keeping it unanimous prevents one person from shifting everyone's deadlines.) |
| **G2-2** | **Admin Succession Tie-Breaking** | Primary sort: earliest `approvedAt` timestamp (ascending). Tie-breaker if timestamps match to the millisecond: earliest `membershipId` / creation order, then lexicographical `userId`. Guarantees deterministic succession under concurrent admissions. | None needed. |
| **G2-3** | **Mid-Review Membership Changes & Stale Generation Inputs** | Any **pending weekly proposal** is automatically marked `NEEDS_REVISION` (all prior approvals invalidated) if: (a) a member **joins** or **leaves** the household, (b) a **Fairness Agreement revision** takes effect for that week, or (c) an active member updates availability/chores in a way that introduces a new conflict or changes the proposal. Pending Fairness Agreement revisions also invalidate prior approvals if membership changes (new member must approve; departed member's prior vote is dropped, and remaining members re-confirm if terms referenced them). | Keeps unanimous consent strictly truthful to the current household roster. |
| **G2-4** | **"Affected Member" Definition & Reconciling Review vs. Active Thresholds** | Define **affected member** as any active member whose: (1) assigned chore list changes, (2) due date or completion window changes, (3) total planned effort changes, or (4) participation in a swap/reassignment/deferral is added or removed.<br>• **During Pending Plan Review:** Editing a draft increments `proposalVersion`. Prior approvals from *all* members are invalidated (no silent carryover); UI highlights a **"Changed for you"** badge for affected members and **"Unchanged for you — confirm latest version"** for unaffected members. Activation requires **unanimous confirmation of the latest `proposalVersion`**.<br>• **After Plan Activation:** Use the approved active-plan change table (Section 1.8), where "affecting additional members" uses this exact definition. | Directly reconciles targeted re-review with strict same-version unanimity. |
| **G2-5** | **Active-Plan Change Request Expiry & Rejection** | Every active-plan change request (reschedule, reassignment, swap, deferral, completion correction) has an explicit `expiresAt`: **earliest affected chore's due time** or **48 hours from creation**, whichever is earlier (minimum 2 hours if created close to deadline, otherwise cannot be created past due). If any required approver **declines**, the request closes as `REJECTED`. If it hits `expiresAt` without all required approvals, it closes as `EXPIRED`, the **existing assignment remains unchanged**, and an unresolved conflict notice is shown. | Clear, predictable lifecycle; prevents zombie requests. |
| **G2-6** | **Unresolved Chores After Departure** | When a member leaves, their incomplete assignments in active plans move to `UNRESOLVED_DEPARTED`. Any remaining active member may **claim/volunteer** to take an unresolved occurrence, requiring confirmation from **1 other active member** (or **solo confirmation** if only 1 active member remains). Unclaimed occurrences can also be **dismissed/cancelled** by unanimous remaining active members. | Previously proposed in earlier discussion without explicit sign-off — presented here for explicit approval. |
| **G2-7** | **One-Member Household Behavior** | If departures drop a household to **1 active member**: (1) **new weekly plan generation is automatically paused** until a 2nd active member joins and completes prerequisites; (2) the sole member's own already-approved assignments remain actionable (they can complete or close them); (3) departed members' unresolved chores can be claimed or dismissed by the sole member; (4) history and Fairness Agreement remain preserved. | Avoids locking out the last remaining roommate from closing out an active week while enforcing the 2-member planning floor. |
| **G2-8** | **Disputed Completion Involving a Departed/Unavailable Member** | In MVP, standard completion corrections require `assignee + 1 other active member`. If the assignee has **departed**, the dispute is recorded as `UNRESOLVED_DISPUTED_DEPARTED` with an immutable audit note; the original completion record is **never erased**. **Recommendation:** Keep it strictly unresolved in MVP (flag visible in history) rather than allowing unilateral retroactive point removal against someone who can no longer respond. | Alternative: allow unanimous remaining active members ($\ge 2$) to adjust the credit with an audit trail. |
| **G2-9** | **Workload Reductions (Representation & Consent)** | Represent workload reductions as an optional per-member **`shareWeight`** in the Fairness Agreement (default `1.0`, allowed range `0.25`–`1.00` in `0.25` steps, or `0.0` for an approved temporary exemption) with optional `effectiveStartWeek` / `effectiveEndWeek`. Requires **unanimous active-member approval** (as a Fairness Agreement revision). | Simple, transparent, and plugs directly into the fairness math (see Section 3). |
| **G2-10** | **Combining or Skipping Carryover + Recurring Occurrences** | By default, an overdue carryover occurrence and the next week's recurring occurrence remain **separate**. Any member may propose either **Skip Next Occurrence** or **Combine into Carryover**; both require **unanimous active-member approval** (matching deferral). When combined/skipped, the later occurrence is marked `SKIPPED_COMBINED` (`0` points) and linked to the carryover occurrence so completing the carryover awards points **strictly once**. | Prevents double-crediting and silent skipping. |

---

### Group 3: MVP Boundary Decisions

| ID | Topic | Recommended MVP Scope (Proposed) | Deferred / Out of Scope |
|---|---|---|---|
| **G3-1** | **Authentication & Account Controls** | **In MVP:** Passwordless email OTP (6-digit, short TTL e.g. 10 min, rate-limited, single-use, hashed at rest, real email delivery via transactional provider), unified sign-in/sign-up entry, persistent authenticated sessions with token refresh & explicit **logout** (revoking session), profile editing (display name, bundled clay avatar or local/uploaded photo), and **account deletion** (triggers household departure flow if active, anonymizes personal identity while preserving household effort/audit history). | OAuth/social login (Google/Apple), passkeys, SMS OTP, multi-device session manager UI. |
| **G3-2** | **One Active Household Per Account** | **In MVP:** An account may belong to **at most 1 active household** (and have at most 1 pending join request at a time; creating a household or accepting an admission requires no active household). | Multi-household switching. |
| **G3-3** | **Manual Schedules, Future Versions & Breaks** | **In MVP:** Full manual weekly availability blocks, non-overlapping dated schedule versions (e.g., current + next semester), and date-specific exception/break overrides. | External calendar sync (Google/Apple Calendar ICS/OAuth). |
| **G3-4** | **AI Class Schedule Extraction** | **Deferred to Post-MVP.** Manual schedule entry is mandatory anyway as a fallback and review target; deferring AI OCR/extraction avoids LLM cost, parsing flakiness, and extra privacy surface during core MVP delivery. *(We will still keep the schedule import contract extensible in `packages/shared`.)* | Image/PDF syllabus & timetable AI extraction (`RUI-21`/`RUI-22`). |
| **G3-5** | **Notifications & Reminders** | **Recommendation:** **In-App Notification Center + Email Reminders** for MVP (e.g., proposal ready, 24h/4h before approval deadline, join request, departure/succession, schedule expiring). **Why:** Purely in-app reminders are weak for unanimous deadlines because a member who doesn't open the app can accidentally expire the household's plan; email is already required for OTP and avoids native push certificate/FCM/APNs setup overhead in MVP. | **Alternative:** Include Expo Push Notifications in MVP instead of (or alongside) email reminders. Requires EAS/FCM/APNs setup and physical device testing early. |
| **G3-6** | **Offline Behavior** | **No offline editing in MVP.** When offline, display a clear offline banner and retry controls; block mutations so unanimous approvals, capacity limits, and conflict checks stay authoritative on the server. | Offline mutation queue / CRDT sync. |
| **G3-7** | **Other Explicitly Deferred Features** | Defer: in-app household chat, AI conflict mediator, monthly/custom RRULE recurrence, advanced theme/visual polish (dark mode toggle & micro-animations wait until after functional stability; basic usability & accessibility remain required throughout). | All listed items deferred post-MVP. |
| **G3-8** | **Phase 5 API Specification Format** | Confirm this reporting schema for every endpoint in Phase 5: `Method & Path`, `Purpose`, `Auth / Authorization`, `Request / Response Schema`, `Validation Rules`, `Business Rules`, `Error Cases`, `Concurrency / Idempotency`, and `Dependencies`. | Open to additions if you want extra fields. |

---

## 3. Group 4: Fairness Math & Worked Consistency Examples

To verify that all approved and proposed rules fit together without contradictions, here is the **proposed fairness calculation** tested across 4 concrete scenarios.

### Proposed 4-Week Rolling Fairness Formula (for Approval)
For a planning window $W = \{w_{-3}, w_{-2}, w_{-1}, w_0\}$ (previous 3 household weeks + target planning week $w_0$):

1. **Per-Week Active Weight:** For each week $w \in W$ and active member $m$:
   - Let $d_{m,w} \in [0, 7]$ be the number of days member $m$ was an active approved member during week $w$.
   - Let $r_{m,w} \in [0, 1]$ be member $m$'s approved `shareWeight` under the Fairness Agreement effective in week $w$ (default `1.0`).
   - Effective weight for that week: $e_{m,w} = d_{m,w} \times r_{m,w}$.
2. **Per-Week Total Effort Pool ($P_w$):**
   - For completed past weeks ($w_{-3}, w_{-2}, w_{-1}$): $P_w = \sum_m \text{CompletedPoints}_{m,w}$.
   - For the planning week ($w_0$): $P_{w_0} = \sum \text{PlannedOccurrencePoints}_{w_0}$.
3. **Member's Target Share in Week $w$:**
   - If $\sum_k e_{k,w} > 0$:
     $$\text{Target}_{m,w} = P_w \times \frac{e_{m,w}}{\sum_k e_{k,w}}$$
4. **4-Week Rolling Target vs. Actual + Planned:**
   - **4-Week Target:** $\text{Target}_{m,W} = \sum_{w \in W} \text{Target}_{m,w}$ (computed to 2 decimal places; displayed rounded to 1 decimal place; no artificial integer rounding distortion).
   - **4-Week Actual + Planned:** $\text{Load}_{m,W} = \left(\sum_{w \in \{w_{-3},w_{-2},w_{-1}\}} \text{CompletedPoints}_{m,w}\right) + \text{PlannedPoints}_{m,w_0}$.
   - **Fairness Delta:** $\Delta_m = \text{Load}_{m,W} - \text{Target}_{m,W}$.
   - **Adaptive Assignment Objective:** Assign adaptive occurrences (respecting availability and duration/window rules) to the eligible member with the **lowest $\Delta_m$** (most under-target), breaking ties by lowest current-week planned points, then lowest 4-week completed points, then deterministic member ID.
   - **Zero-Backlog Guarantee for New Members:** Because $d_{m,w} = 0$ in weeks before $m$ joined, $\text{Target}_{m,w} = 0$ and $\text{CompletedPoints}_{m,w} = 0$ for those weeks — new members automatically inherit **zero backlog**.

---

### Example 1: Mid-Week Join (7:3 Membership-Day Proration)
- **Setup:** Alice has been active all of Week 1 ($d=7, r=1.0$). Bob is approved on Day 5 of Week 1 ($d=3, r=1.0$). Total completed effort in Week 1 = `10 pts`.
- **Effective Weights:** Alice = `7`, Bob = `3`, Sum = `10`.
- **Week 1 Targets:** Alice = $10 \times 7/10 = 7.0\text{ pts}$; Bob = $10 \times 3/10 = 3.0\text{ pts}$.
- **Prior Weeks ($w_{-3}, w_{-2}$):** Bob has $d=0 \implies \text{Target} = 0$, $\text{Completed} = 0$. Bob inherits no prior backlog.
- **Result:** Consistent with approved proration and zero-backlog rules.

### Example 2: 4-Week Window Spanning Agreement Versions (Workload Reduction)
- **Setup:** Alice and Bob are both active full weeks ($d=7$).
  - **Weeks 1–2 (Agreement v1):** Equal weights ($r_{\text{Alice}} = 1.0, r_{\text{Bob}} = 1.0$). Completed effort: `12 pts` in Week 1, `12 pts` in Week 2 (Target each = `6.0` + `6.0` = `12.0`). Suppose Alice completed `14 pts` and Bob completed `10 pts`.
  - **Weeks 3–4 (Agreement v2 — unanimously approved, effective Week 3):** Bob has an approved `0.5` workload reduction for finals ($r_{\text{Alice}} = 1.0, r_{\text{Bob}} = 0.5$, ratio `2:1`). Week 3 completed = `12 pts` (Targets: Alice `8.0`, Bob `4.0`; actuals: Alice `8`, Bob `4`). Week 4 planned pool = `12 pts` (Targets: Alice `8.0`, Bob `4.0`).
- **4-Week Totals:**
  - Alice Target = $6 + 6 + 8 + 8 = 28.0$. Prior completed = $14 + 8 = 22$. Remaining needed in Week 4 to reach parity = `6.0` (instead of `8.0`, because she carried `+2` extra in Weeks 1–2).
  - Bob Target = $6 + 6 + 4 + 4 = 20.0$. Prior completed = $10 + 4 = 14$. Remaining needed in Week 4 = `6.0` (compensating for his `-2` under-load from Weeks 1–2, subject to availability).
- **Result:** Past weeks strictly retain Agreement v1 rules; new weeks apply Agreement v2 rules; no historical rewrite occurs.

### Example 3: Cross-Week Completion, Carryover & Capacity
- **Setup:** Bob has a Heavy chore (`3 pts`) due Sunday of Week 2. He does not complete it by Sunday night.
  - **Week 2 Ledger:** Bob earns `0 pts` for this chore. It becomes `OVERDUE` and carries over as the **same occurrence** into Week 3.
  - **Week 3 Planning:** The `3 pts` overdue chore is shown separately under **Outstanding Work** (not Completed). It counts toward Bob's **scheduling capacity** so he isn't double-booked in the same slot, **without** reducing Bob's Week 3 fair-share target.
  - **Week 3 Completion:** Bob completes the carried-over chore on Tuesday of Week 3. He earns `+3 pts` **once**, recorded in **Week 3's completed ledger**, while the record retains its original Week 2 due date.
- **Result:** Zero double-counting, no reward for non-completion, full auditability.

### Example 4: Pending-Plan Edit → Targeted Re-Review → Unanimous Confirmation
- **Setup:** 3 active members (Alice, Bob, Cara). Weekly proposal `v1` is generated with deadline Sunday `18:00`.
  - Alice approves `v1` at `12:00`.
  - Bob requests a swap of Thursday Dishes with Cara. Cara edits the draft, creating `v2`.
  - **System Effect:**
    - `v1` approval by Alice is **invalidated** (never silently carries over to `v2`).
    - Bob and Cara see **"Changed for you"** diff highlights on Thursday Dishes.
    - Alice sees **"Your assignments are unchanged — please confirm v2"**.
    - All 3 members (Alice, Bob, Cara) must confirm `v2` before `18:00` for the plan to activate. If Cara doesn't confirm by `18:00`, `v2` expires and nothing activates.

---

## 4. Master Decision Register

| ID | Topic | Status | Summary |
|---|---|---|---|
| `D-01` | Household max capacity = 10 active members | **Approved** | Includes admin; enforced under concurrency |
| `D-02` | Admin-only admission; pending requests isolated | **Approved** | Invite creates pending request; no access until approved |
| `D-03` | Notification-only departure & auto admin succession | **Approved** | Longest-serving remaining approved member becomes admin atomically |
| `D-04` | 5 household activation prerequisites | **Approved** | ≥2 members, agreement confirmed, ≥1 chore, availability submitted, tz/week-start |
| `D-05` | Effort scale 1/2/3 & 4-week rolling window | **Approved** | Light=1, Med=2, Heavy=3; 3 completed + 1 planned week |
| `D-06` | Unfinished work, carryover & no auto-penalties | **Approved** | 0 pts if incomplete; single credit on completion; no auto-reassignment |
| `D-07` | Unanimous weekly plan & agreement consent | **Approved** | Same-version unanimity; visible deadline; silence ≠ consent; expires cleanly |
| `D-08` | Active-plan change consent thresholds | **Approved** | Table in Section 1.8 |
| `D-09` | Recurrence (one-time, weekly, biweekly) & modes | **Approved** | Fixed, Rotating, Adaptive; conflicts flagged, never silently reassigned |
| `D-10` | Availability privacy & unknown-when-expired | **Approved** | Summaries shared; class names private; missing/expired = unknown |
| `G1-1` | Duration & permitted completion windows | **Proposed** | Separate effort from duration + continuous-slot window check (or Option B) |
| `G1-2` | UTC storage, IANA tz, DST & week-start changes | **Proposed** | Future-only week-start/tz edits; standard DST handling |
| `G1-3` | Schedule renewal reminders & academic breaks | **Proposed** | Non-overlapping versions + multi-day break exceptions + 7d/2d reminders |
| `G1-4` | Explicit zero-availability conflict handling | **Proposed** | Run planner, assign 0, surface honest imbalance/assignment conflicts |
| `G1-5` | Biweekly recurrence anchor | **Proposed** | Explicit `anchorDate` in household timezone; future-only edits |
| `G1-6` | Rotation cursor after approved substitutions | **Proposed** | Advance cursor on approved substitution; fairness ledger credits substitute |
| `G2-1` | Strict admin-only permission boundary | **Proposed** | Admin limited to admissions, invites, and household metadata |
| `G2-2` | Admin succession tie-breaking | **Proposed** | `approvedAt` → `membershipId` → `userId` |
| `G2-3` | Proposal invalidation on membership/input change | **Proposed** | Auto-mark `NEEDS_REVISION` and invalidate prior approvals |
| `G2-4` | "Affected member" definition & review reconciliation | **Proposed** | Formal 4-part definition; targeted diff UI + strict latest-version unanimity |
| `G2-5` | Active-plan change request expiry & rejection | **Proposed** | Earlier of affected due time or 48h; expires without silent change |
| `G2-6` | Departed member's unresolved chores resolution | **Proposed** | Volunteer + 1 confirmer (or solo if 1 remains); unanimous cancel option |
| `G2-7` | One-member household behavior | **Proposed** | Pause new shared planning; keep own active tasks actionable |
| `G2-8` | Disputed completion with departed member | **Proposed** | Preserve record; keep flagged unresolved in MVP |
| `G2-9` | Workload reductions (`shareWeight`) | **Proposed** | `0.0`–`1.0` weight in Fairness Agreement; unanimous approval |
| `G2-10` | Combining/skipping carryover + next occurrence | **Proposed** | Unanimous approval; mark skipped occurrence `0 pts` linked to carryover |
| `G3-1` | Passwordless email OTP, sessions, logout, delete | **Proposed** | Real OTP email, revocable sessions, anonymizing account deletion |
| `G3-2` | One active household per account | **Proposed** | Max 1 active household + 1 pending request in MVP |
| `G3-3` | Manual schedules, future versions & breaks | **Proposed** | In MVP; external calendar sync deferred |
| `G3-4` | AI class schedule extraction | **Deferred (Proposed)** | Deferred post-MVP; keep contracts extensible |
| `G3-5` | In-app notifications + email reminders | **Proposed** | Email fallback protects unanimous deadlines; Expo Push optional alternative |
| `G3-6` | No offline editing in MVP | **Proposed** | Server-authoritative mutations with clear offline/retry UI |
| `G3-7` | Chat, AI mediator, monthly recurrence, polish | **Deferred (Proposed)** | Deferred post-MVP / post-functional stability |
| `G3-8` | Phase 5 API endpoint reporting format | **Proposed** | 9-field endpoint inventory template |
| `G4-1` | Exact 4-week fairness formula & tie-breakers | **Proposed** | Per-week weighted target sum + lowest-$\Delta$ adaptive assignment |

---

## 5. Phase 2 Readiness Confidence Assessment

- **Current Qualitative Confidence:** **74%** (does **not** yet meet the 92% gate to advance to Phase 3).
- **Why it is 74% today:**
  - **Strong foundation (+):** Core domain rules (`D-01`–`D-10`) are internally consistent, verified against the Phase 1 repo baseline, and free of the earlier contradictory proposals.
  - **Open gaps (-26%):**
    1. **Scheduling granularity (`G1-1`)** — Whether MVP enforces estimated durations + continuous slots vs. simpler day/window availability significantly impacts the data model (Phase 4) and fairness-engine API.
    2. **Notification delivery (`G3-5`) & AI extraction (`G3-4`)** — Need explicit sign-off because they determine external integrations in Phases 4–5.
    3. **Edge-case policies (`G2-1`–`G2-10`) & Fairness Formula (`G4-1`)** — Proposed and consistency-checked here, but not yet user-approved.
- **How we reach ≥ 92%:** Once you review Groups 1–4 and confirm (or adjust) the proposed items, we will update this document to `ROOMIE_FUNCTIONAL_PHASE_2_APPROVED.md` with every item resolved (`Approved` or `Deferred`), bringing Phase 2 readiness to **~94–95%** so we can cleanly advance to **Phase 3 (End-to-End Workflows & State Transitions)**.
