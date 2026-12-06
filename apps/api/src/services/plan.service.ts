import { z } from 'zod';
import {
  addDaysIso,
  calculateRollingFairness,
  findFittingSlot,
  generateWeeklyPlan,
  resolveMemberFreeIntervalsForDate,
  type EngineChore,
  type EngineMember,
} from '@roomie/fairness-engine';
import {
  CompleteAssignmentSchema,
  CreateChangeRequestSchema,
  IsoDateSchema,
  RespondChangeRequestSchema,
} from '@roomie/shared';
import { AppError } from '../lib/errors.js';
import type { HouseholdRepository } from '../repositories/household.repository.js';
import type { PlanRepository } from '../repositories/plan.repository.js';
import type { ScheduleRepository } from '../repositories/schedule.repository.js';

const GeneratePlanRequestSchema = z.object({
  weekStartDate: IsoDateSchema,
  approvalDeadlineAt: z.string().datetime().optional(),
});

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function formatIsoDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function serializeProofPhotoUrls(urls: string[]): string | null {
  const clean = urls.filter((u) => typeof u === 'string' && u.trim().length > 0).slice(0, 3);
  if (clean.length === 0) return null;
  if (clean.length === 1) return clean[0];
  return JSON.stringify(clean);
}

function parseProofPhotoUrls(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const trimmed = raw.trim();
  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((u): u is string => typeof u === 'string' && u.length > 0).slice(0, 3);
      }
    } catch {
      // Fall through to single URL
    }
  }
  return [trimmed];
}

function previousThreeWeeks(weekStartDate: string): string[] {
  return [
    addDaysIso(weekStartDate, -21).isoDate,
    addDaysIso(weekStartDate, -14).isoDate,
    addDaysIso(weekStartDate, -7).isoDate,
  ];
}

export class PlanService {
  constructor(
    private readonly planRepo: PlanRepository,
    private readonly householdRepo: HouseholdRepository,
    private readonly scheduleRepo: ScheduleRepository,
  ) {}

  /**
   * Checks whether 30+ days have elapsed since household creation or last monthly check-in.
   * Sends a single app-native notification to active homeowners when due.
   */
  async checkMonthlyInspectionDue(householdId: string, now: Date = new Date()): Promise<boolean> {
    const household = await this.householdRepo.findHouseholdById(householdId);
    if (!household || household.status !== 'ACTIVE') return false;

    const baseline = household.lastMonthlyCheckNotifiedAt ?? household.createdAt;
    if (now.getTime() - baseline.getTime() < THIRTY_DAYS_MS) {
      return false;
    }

    await this.householdRepo.updateHousehold(householdId, {
      lastMonthlyCheckNotifiedAt: now,
    });

    const activeMembers = await this.householdRepo.listMembers(householdId, 'ACTIVE');
    const admins = activeMembers.filter((m) => m.role === 'ADMIN');
    if (admins.length > 0) {
      await this.householdRepo.createNotifications(
        admins.map((admin) => ({
          userId: admin.userId,
          householdId,
          type: 'MONTHLY_CHECKIN',
          title: `Monthly unit check-in: ${household.name}`,
          body: `A full month has passed — check the current cleanliness state and photo proofs for ${household.name}.`,
          deepLink: '/unit-monitor',
        })),
      );
    }

    return true;
  }

  /**
   * Automatically rolls over a finished 7-day weekly plan:
   * 1. Flags unfinished assignments as OVERDUE (0 pts awarded -> fairness auto-balances).
   * 2. Marks the finished plan as EXPIRED.
   * 3. Auto-generates a fresh 7-day weekly plan starting today (PENDING_APPROVAL).
   * 4. Notifies tenants & homeowners of the rollover and any unfinished chores.
   */
  async ensureWeeklyRollover(householdId: string, now: Date = new Date()) {
    const plans = await this.planRepo.listHouseholdPlans(householdId);
    const latest = plans[0];
    if (!latest) return { rolledOver: false, missedCount: 0 };
    if (latest.status !== 'ACTIVE' && latest.status !== 'PENDING_APPROVAL') {
      return { rolledOver: false, missedCount: 0 };
    }

    const todayIso = formatIsoDate(now);
    const weekEndIso = addDaysIso(latest.weekStartDate, 7).isoDate;
    const weekWindowElapsed = todayIso >= weekEndIso;
    const planAgeElapsed = now.getTime() - latest.createdAt.getTime() >= SEVEN_DAYS_MS;

    if (!weekWindowElapsed || !planAgeElapsed) {
      return { rolledOver: false, missedCount: 0 };
    }

    const [assignments, members, chores, household] = await Promise.all([
      this.planRepo.listPlanAssignments(latest.id),
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.householdRepo.listChores(householdId),
      this.householdRepo.findHouseholdById(householdId),
    ]);

    const unfinished = assignments.filter(
      (a) => a.status === 'ASSIGNED' || a.status === 'PROPOSED' || a.status === 'UNRESOLVED',
    );
    await Promise.all(
      unfinished.map((a) => this.planRepo.updateAssignment(a.id, { status: 'OVERDUE' })),
    );
    await this.planRepo.updatePlanStatus(latest.id, 'EXPIRED');

    const participatingMembers = members.filter((m) => m.participatesInChores);
    if (participatingMembers.length === 0 || chores.length === 0) {
      return { rolledOver: true, missedCount: unfinished.length };
    }

    const admin = members.find((m) => m.role === 'ADMIN') ?? participatingMembers[0];
    const generated = await this.generatePlanInternal(admin.userId, householdId, {
      weekStartDate: todayIso,
      approvalDeadlineAt: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
    });

    const missedHeavyCount = unfinished.filter((a) => a.effortPointsSnapshot >= 3).length;
    const missedSummary =
      unfinished.length > 0
        ? ` ${unfinished.length} chore${unfinished.length === 1 ? '' : 's'} from last week ${unfinished.length === 1 ? 'was' : 'were'} unfinished${missedHeavyCount > 0 ? ` (${missedHeavyCount} heavy)` : ''} and flagged for follow-up.`
        : ' Every chore from last week was completed!';

    const admins = members.filter((m) => m.role === 'ADMIN');
    await this.householdRepo.createNotifications([
      ...participatingMembers.map((m) => ({
        userId: m.userId,
        householdId,
        type: 'WEEKLY_ROLLOVER',
        title: 'New weekly chore plan ready',
        body: `Last week ended.${missedSummary} Review and approve this week's new assignments.`,
        deepLink: '/(dorm)/fairness',
      })),
      ...admins
        .filter((a) => !participatingMembers.some((p) => p.userId === a.userId))
        .map((a) => ({
          userId: a.userId,
          householdId,
          type: 'WEEKLY_ROLLOVER',
          title: `Weekly plan rolled over: ${household?.name ?? 'Unit'}`,
          body: `A new weekly plan was auto-generated for ${household?.name ?? 'your unit'}.${missedSummary}`,
          deepLink: '/unit-monitor',
        })),
    ]);

    return { rolledOver: true, missedCount: unfinished.length, newPlanId: generated.plan.id };
  }

  private async generatePlanInternal(
    actorUserId: string,
    householdId: string,
    input: { weekStartDate: string; approvalDeadlineAt?: string },
  ) {
    const prevWeeks = previousThreeWeeks(input.weekStartDate);
    const [members, chores, allBlocks, allExceptions, completions] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.householdRepo.listChores(householdId),
      this.scheduleRepo.listHouseholdBlocks(householdId),
      this.scheduleRepo.listHouseholdExceptions(householdId),
      this.planRepo.listHouseholdCompletions(householdId, prevWeeks),
    ]);

    if (chores.length === 0) {
      throw new AppError(
        400,
        'NO_CHORES_DEFINED',
        'Add at least one shared cleaning chore before generating a weekly plan.',
      );
    }

    const engineMembers: EngineMember[] = members.map((m) => {
      const mBlocks = allBlocks.filter((b) => b.userId === m.userId);
      const mExceptions = allExceptions.filter((e) => e.userId === m.userId);
      return {
        memberId: m.id,
        displayName: m.userId,
        participatesInChores: m.participatesInChores,
        targetWeekActiveDays: 7,
        targetWeekShareWeight: m.shareWeight,
        hasSubmittedAvailability: mBlocks.length > 0 || mExceptions.length > 0,
        availabilityBlocks: mBlocks.map((b) => ({
          dayOfWeek: b.dayOfWeek,
          startMinute: b.startMinute,
          endMinute: b.endMinute,
          blockType: b.blockType,
        })),
        exceptions: mExceptions.map((e) => ({
          startDate: e.startDate,
          endDate: e.endDate,
          reasonType: e.reasonType,
          availabilityOverride: e.availabilityOverride,
          customFreeWindows: e.customFreeWindows ?? undefined,
        })),
        previousWeeks: prevWeeks.map((w) => ({
          weekStartDate: w,
          activeDays: 7,
          shareWeight: m.shareWeight,
          completedPoints: completions
            .filter((c) => c.completedByMemberId === m.id && c.creditedWeekStart === w)
            .reduce((sum, c) => sum + c.pointsAwarded, 0),
        })),
      };
    });

    const engineChores: EngineChore[] = chores.map((c) => ({
      choreId: c.id,
      title: c.title,
      effortPoints: (c.effortPoints === 1 || c.effortPoints === 2 || c.effortPoints === 3
        ? c.effortPoints
        : 1) as 1 | 2 | 3,
      estimatedMinutes: c.estimatedMinutes,
      recurrenceType: c.recurrenceType,
      weekdays: c.weekdays ?? undefined,
      dueDate: c.dueDate ?? undefined,
      dueWindowStart: c.dueWindowStart,
      dueWindowEnd: c.dueWindowEnd,
      assignmentMode: c.assignmentMode,
      fixedMemberId: c.fixedMemberId,
    }));

    const engineOutput = generateWeeklyPlan({
      weekStartDate: input.weekStartDate,
      previousWeekStartDates: prevWeeks,
      members: engineMembers,
      chores: engineChores,
    });

    const approvalDeadlineAt = input.approvalDeadlineAt
      ? new Date(input.approvalDeadlineAt)
      : new Date(Date.now() + 24 * 60 * 60 * 1000);

    const { plan, assignments } = await this.planRepo.createWeeklyPlanWithAssignments({
      householdId,
      weekStartDate: input.weekStartDate,
      approvalDeadlineAt,
      createdByUserId: actorUserId,
      assignments: engineOutput.assignments.map((a) => ({
        choreId: a.choreId,
        assignedMemberId: a.assignedMemberId,
        dueDate: a.dueDate,
        effortPointsSnapshot: a.effortPoints,
        status: a.status,
        conflictReason: a.conflictReason ?? null,
      })),
    });

    return { plan, assignments, engineOutput, members };
  }

  async generatePlan(userId: string, householdId: string, rawInput: unknown) {
    const caller = await this.requireActiveMember(userId, householdId);
    if (caller.role !== 'ADMIN') {
      throw new AppError(
        403,
        'ADMIN_REQUIRED',
        'Only the household homeowner/admin can generate weekly chore plans.',
      );
    }
    const input = GeneratePlanRequestSchema.parse(rawInput);

    const { plan, assignments, engineOutput, members } = await this.generatePlanInternal(
      userId,
      householdId,
      input,
    );

    const participatingMembers = members.filter((m) => m.participatesInChores);
    await this.householdRepo.createNotifications(
      participatingMembers.map((m) => ({
        userId: m.userId,
        householdId,
        type: 'PLAN_READY',
        title: 'Weekly chore plan ready for your approval',
        body: `Review and approve your shared cleaning assignments for the week of ${input.weekStartDate}.`,
        deepLink: '/(dorm)/fairness',
      })),
    );

    return {
      plan,
      assignments,
      fairness: engineOutput.fairness,
      warnings: engineOutput.warnings,
    };
  }

  async getManagedHouseholdsOverview(userId: string) {
    const memberships = await this.householdRepo.listUserActiveMemberships(userId);
    const adminMemberships = memberships.filter((m) => m.role === 'ADMIN');

    const units = await Promise.all(
      adminMemberships.map(async (membership) => {
        const hid = membership.householdId;
        await Promise.all([
          this.checkMonthlyInspectionDue(hid),
          this.ensureWeeklyRollover(hid),
        ]);
        const [household, activeMembers, pendingMembers, chores, invite, plans, completions] =
          await Promise.all([
            this.householdRepo.findHouseholdById(hid),
            this.householdRepo.listMembers(hid, 'ACTIVE'),
            this.householdRepo.listMembers(hid, 'PENDING'),
            this.householdRepo.listChores(hid),
            this.householdRepo.findLatestActiveInvite(hid),
            this.planRepo.listHouseholdPlans(hid),
            this.planRepo.listHouseholdCompletions(hid),
          ]);

        if (!household || household.status !== 'ACTIVE') return null;

        const latestPlan = plans[0] ?? null;
        const assignments = latestPlan ? await this.planRepo.listPlanAssignments(latestPlan.id) : [];
        const totalAssignments = assignments.length;
        const completedAssignments = assignments.filter((a) => a.status === 'COMPLETED').length;
        const choreById = new Map(chores.map((c) => [c.id, c]));
        const assignmentById = new Map(assignments.map((a) => [a.id, a]));
        const memberNameById = new Map(
          activeMembers.map((m) => [m.id, m.displayName?.trim() || 'Tenant']),
        );

        const monthlyCheckDue =
          household.lastMonthlyCheckNotifiedAt != null &&
          Date.now() - household.lastMonthlyCheckNotifiedAt.getTime() < 3 * 24 * 60 * 60 * 1000;

        const evidences = completions
          .filter((c) => Boolean(c.proofPhotoUrl) || Boolean(c.note))
          .sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime())
          .map((c) => {
            const asg = assignmentById.get(c.assignmentId);
            const chore = asg ? choreById.get(asg.choreId) : undefined;
            const urls = parseProofPhotoUrls(c.proofPhotoUrl);
            return {
              id: c.id,
              householdId: hid,
              householdName: household.name,
              assignmentId: c.assignmentId,
              choreTitle: chore?.title ?? 'Shared Cleaning',
              completedByMemberId: c.completedByMemberId,
              completedByName: memberNameById.get(c.completedByMemberId) ?? 'Tenant',
              completedAt: c.completedAt.toISOString(),
              pointsAwarded: c.pointsAwarded,
              proofPhotoUrl: urls[0] ?? null,
              proofPhotoUrls: urls,
              note: c.note,
            };
          });

        return {
          id: household.id,
          name: household.name,
          inviteCode: invite?.code ?? '',
          adminParticipatesInChores: membership.participatesInChores,
          activeMembersCount: activeMembers.length,
          pendingRequestsCount: pendingMembers.length,
          choresCount: chores.length,
          planStatus: latestPlan?.status ?? 'NONE',
          totalAssignments,
          completedAssignments,
          monthlyCheckDue,
          evidences,
        };
      }),
    );

    const validUnits = units.filter((u): u is NonNullable<typeof u> => u !== null);
    const allEvidences = validUnits
      .flatMap((u) => u.evidences)
      .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

    return { units: validUnits, evidences: allEvidences };
  }

  async getLatestPlan(userId: string, householdId: string) {
    await this.requireActiveMember(userId, householdId);
    await Promise.all([
      this.checkMonthlyInspectionDue(householdId),
      this.ensureWeeklyRollover(householdId),
    ]);
    const plans = await this.planRepo.listHouseholdPlans(householdId);
    const latest = plans[0];
    if (!latest) {
      return { plan: null, assignments: [], approvals: [], previousWeekMissed: [] };
    }
    const previousExpiredPlan = plans.find((p) => p.id !== latest.id && p.status === 'EXPIRED');
    const [assignments, approvals, completions, prevAssignments, chores] = await Promise.all([
      this.planRepo.listPlanAssignments(latest.id),
      this.planRepo.listPlanApprovals(latest.id, latest.version),
      this.planRepo.listHouseholdCompletions(householdId),
      previousExpiredPlan
        ? this.planRepo.listPlanAssignments(previousExpiredPlan.id)
        : Promise.resolve([]),
      this.householdRepo.listChores(householdId),
    ]);
    const choreTitleById = new Map(chores.map((c) => [c.id, c.title]));
    const completionByAssignment = new Map(completions.map((c) => [c.assignmentId, c]));
    const previousWeekMissed = prevAssignments
      .filter((a) => a.status === 'OVERDUE')
      .map((a) => ({
        id: a.id,
        choreId: a.choreId,
        choreTitle: choreTitleById.get(a.choreId) ?? 'Shared Cleaning',
        assignedMemberId: a.assignedMemberId,
        dueDate: a.dueDate,
        effortPoints: a.effortPointsSnapshot,
      }));
    return {
      plan: latest,
      assignments: assignments.map((a) => {
        const urls = parseProofPhotoUrls(completionByAssignment.get(a.id)?.proofPhotoUrl);
        return {
          ...a,
          proofPhotoUrl: urls[0] ?? null,
          proofPhotoUrls: urls,
        };
      }),
      approvals,
      previousWeekMissed,
    };
  }

  async getPlan(userId: string, householdId: string, planId: string) {
    await this.requireActiveMember(userId, householdId);
    const plan = await this.planRepo.findPlanById(planId);
    if (!plan || plan.householdId !== householdId) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }
    const [assignments, approvals] = await Promise.all([
      this.planRepo.listPlanAssignments(plan.id),
      this.planRepo.listPlanApprovals(plan.id, plan.version),
    ]);
    return { plan, assignments, approvals };
  }

  async approvePlan(userId: string, householdId: string, planId: string) {
    const member = await this.requireActiveMember(userId, householdId);
    if (!member.participatesInChores) {
      throw new AppError(
        403,
        'NON_PARTICIPATING_MEMBER',
        'Only chore-participating members approve weekly chore assignments.',
      );
    }

    const plan = await this.planRepo.findPlanById(planId);
    if (!plan || plan.householdId !== householdId) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }
    if (plan.status !== 'PENDING_APPROVAL') {
      throw new AppError(
        409,
        'PLAN_NOT_PENDING',
        `Cannot approve a plan in ${plan.status} status.`,
      );
    }

    const now = new Date();
    if (now > plan.approvalDeadlineAt) {
      await this.planRepo.updatePlanStatus(plan.id, 'EXPIRED');
      const members = await this.householdRepo.listMembers(householdId, 'ACTIVE');
      await this.householdRepo.createNotifications(
        members.map((m) => ({
          userId: m.userId,
          householdId,
          type: 'PLAN_EXPIRED',
          title: 'Weekly chore plan expired',
          body: `The weekly plan for ${plan.weekStartDate} expired without unanimous approval. Generate a revised proposal.`,
          deepLink: '/(dorm)/fairness',
        })),
      );
      throw new AppError(
        409,
        'PLAN_EXPIRED',
        'Approval deadline has passed. Silence does not count as consent; generate a revised plan.',
      );
    }

    const approval = await this.planRepo.upsertPlanApproval({
      weeklyPlanId: plan.id,
      planVersion: plan.version,
      memberId: member.id,
      decision: 'APPROVED',
    });

    const [activeMembers, approvals] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.planRepo.listPlanApprovals(plan.id, plan.version),
    ]);

    const requiredMemberIds = activeMembers
      .filter((m) => m.participatesInChores)
      .map((m) => m.id);
    const approvedIds = new Set(
      approvals.filter((a) => a.decision === 'APPROVED').map((a) => a.memberId),
    );
    const allApproved =
      requiredMemberIds.length > 0 &&
      requiredMemberIds.every((id) => approvedIds.has(id));

    let updatedPlan = plan;
    if (allApproved) {
      updatedPlan = await this.planRepo.activatePlanAndAssignments(plan.id);
      await this.householdRepo.createNotifications(
        activeMembers.map((m) => ({
          userId: m.userId,
          householdId,
          type: 'PLAN_ACTIVATED',
          title: 'Weekly chore plan is now active!',
          body: `Everyone approved the shared cleaning plan for the week of ${plan.weekStartDate}.`,
          deepLink: '/(dorm)/home',
        })),
      );
    }

    return { plan: updatedPlan, approval, allApproved };
  }

  async sendApprovalReminders(userId: string, householdId: string, planId: string) {
    await this.requireActiveMember(userId, householdId);
    const plan = await this.planRepo.findPlanById(planId);
    if (!plan || plan.householdId !== householdId) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }
    if (plan.status !== 'PENDING_APPROVAL') {
      return { remindedUserIds: [] as string[] };
    }

    const [members, approvals] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.planRepo.listPlanApprovals(plan.id, plan.version),
    ]);
    const approvedIds = new Set(
      approvals.filter((a) => a.decision === 'APPROVED').map((a) => a.memberId),
    );
    const pendingMembers = members.filter(
      (m) => m.participatesInChores && !approvedIds.has(m.id),
    );

    await this.householdRepo.createNotifications(
      pendingMembers.map((m) => ({
        userId: m.userId,
        householdId,
        type: 'PLAN_REMINDER',
        title: 'Reminder: Approve your weekly chore plan',
        body: `Your approval is still needed for the week of ${plan.weekStartDate} before the deadline.`,
        deepLink: '/(dorm)/fairness',
      })),
    );

    return { remindedUserIds: pendingMembers.map((m) => m.userId) };
  }

  async sendChoreReminders(adminUserId: string, householdId: string) {
    const caller = await this.requireActiveMember(adminUserId, householdId);
    if (caller.role !== 'ADMIN') {
      throw new AppError(
        403,
        'ADMIN_REQUIRED',
        'Only the household homeowner/admin can send chore reminders.',
      );
    }

    const household = await this.householdRepo.findHouseholdById(householdId);
    const plans = await this.planRepo.listHouseholdPlans(householdId);
    const plan = plans[0];
    if (!plan) {
      return { notifiedCount: 0, remindedUserIds: [] as string[], reason: 'NO_PLAN' as const };
    }

    if (plan.status === 'PENDING_APPROVAL') {
      const { remindedUserIds } = await this.sendApprovalReminders(adminUserId, householdId, plan.id);
      return {
        notifiedCount: remindedUserIds.length,
        remindedUserIds,
        reason: 'APPROVAL_REMINDER' as const,
      };
    }

    if (plan.status !== 'ACTIVE') {
      return { notifiedCount: 0, remindedUserIds: [] as string[], reason: 'NO_ACTIVE_PLAN' as const };
    }

    const [members, assignments] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.planRepo.listPlanAssignments(plan.id),
    ]);

    const pendingByMemberId = new Map<string, number>();
    for (const a of assignments) {
      if (a.assignedMemberId && (a.status === 'ASSIGNED' || a.status === 'OVERDUE')) {
        pendingByMemberId.set(a.assignedMemberId, (pendingByMemberId.get(a.assignedMemberId) ?? 0) + 1);
      }
    }

    const targets = members.filter((m) => (pendingByMemberId.get(m.id) ?? 0) > 0);
    if (targets.length === 0) {
      return { notifiedCount: 0, remindedUserIds: [] as string[], reason: 'ALL_COMPLETED' as const };
    }

    const unitName = household?.name ?? 'your dorm unit';
    await this.householdRepo.createNotifications(
      targets.map((m) => {
        const count = pendingByMemberId.get(m.id) ?? 1;
        return {
          userId: m.userId,
          householdId,
          type: 'CHORE_REMINDER',
          title: `Chore reminder from ${unitName}`,
          body: `You have ${count} pending shared cleaning ${count === 1 ? 'chore' : 'chores'} this week. Tap to view and mark done.`,
          deepLink: '/(dorm)/home',
        };
      }),
    );

    return {
      notifiedCount: targets.length,
      remindedUserIds: targets.map((m) => m.userId),
      reason: 'CHORE_REMINDER' as const,
    };
  }

  async getReassignCandidates(userId: string, assignmentId: string) {
    const assignment = await this.planRepo.findAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Chore assignment not found.');
    }
    const plan = await this.planRepo.findPlanById(assignment.weeklyPlanId);
    if (!plan) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }
    const requester = await this.requireActiveMember(userId, plan.householdId);
    const [members, chore, allBlocks, allExceptions] = await Promise.all([
      this.householdRepo.listMembers(plan.householdId, 'ACTIVE'),
      this.householdRepo.findChoreById(assignment.choreId),
      this.scheduleRepo.listHouseholdBlocks(plan.householdId),
      this.scheduleRepo.listHouseholdExceptions(plan.householdId),
    ]);

    const { dayOfWeek } = addDaysIso(assignment.dueDate, 0);
    const windowStart = chore?.dueWindowStart ?? 480;
    const windowEnd = chore?.dueWindowEnd ?? 1320;
    const duration = chore?.estimatedMinutes ?? 30;

    const otherTenants = members.filter(
      (m) => m.participatesInChores && m.id !== requester.id && m.id !== assignment.assignedMemberId,
    );

    const candidates = otherTenants.map((m) => {
      const mBlocks = allBlocks.filter((b) => b.userId === m.userId);
      const mExceptions = allExceptions.filter((e) => e.userId === m.userId);
      const engineMember: EngineMember = {
        memberId: m.id,
        displayName: m.displayName ?? m.userId,
        participatesInChores: true,
        targetWeekActiveDays: 7,
        targetWeekShareWeight: m.shareWeight,
        hasSubmittedAvailability: mBlocks.length > 0 || mExceptions.length > 0,
        availabilityBlocks: mBlocks.map((b) => ({
          dayOfWeek: b.dayOfWeek,
          startMinute: b.startMinute,
          endMinute: b.endMinute,
          blockType: b.blockType,
        })),
        exceptions: mExceptions.map((e) => ({
          startDate: e.startDate,
          endDate: e.endDate,
          reasonType: e.reasonType,
          availabilityOverride: e.availabilityOverride,
          customFreeWindows: e.customFreeWindows ?? undefined,
        })),
        previousWeeks: [],
      };
      const free = resolveMemberFreeIntervalsForDate(engineMember, assignment.dueDate, dayOfWeek);
      const slot = free ? findFittingSlot(free, windowStart, windowEnd, duration) : null;
      return {
        memberId: m.id,
        displayName: m.displayName ?? 'Tenant',
        available: Boolean(slot),
        hasSubmittedAvailability: engineMember.hasSubmittedAvailability,
      };
    });

    candidates.sort((a, b) => Number(b.available) - Number(a.available));
    const recommendedMemberId = candidates.find((c) => c.available)?.memberId ?? null;
    const allBusy = recommendedMemberId === null;
    const isHeavyChore = assignment.effortPointsSnapshot >= 3;

    return {
      assignmentId: assignment.id,
      dueDate: assignment.dueDate,
      isHeavyChore,
      allBusy,
      canDeferWhenAllBusy: allBusy && isHeavyChore,
      tomorrowDate: addDaysIso(assignment.dueDate, 1).isoDate,
      nextWeekDate: addDaysIso(assignment.dueDate, 7).isoDate,
      recommendedMemberId,
      candidates,
    };
  }

  async createChangeRequest(userId: string, assignmentId: string, rawInput: unknown) {
    const input = CreateChangeRequestSchema.parse(rawInput);
    const assignment = await this.planRepo.findAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Chore assignment not found.');
    }
    const plan = await this.planRepo.findPlanById(assignment.weeklyPlanId);
    if (!plan) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }

    const requester = await this.requireActiveMember(userId, plan.householdId);
    if (!requester.participatesInChores) {
      throw new AppError(
        403,
        'TENANTS_ONLY_REASSIGNMENT',
        'Only participating tenants can request or manage chore reassignments.',
      );
    }
    if (assignment.status === 'COMPLETED') {
      throw new AppError(409, 'ALREADY_COMPLETED', 'Completed chores cannot be reassigned.');
    }
    const canDeferUnresolved =
      input.type === 'DEFER_NEXT_WEEK' && assignment.status === 'UNRESOLVED';
    if (!canDeferUnresolved && assignment.assignedMemberId !== requester.id) {
      throw new AppError(
        403,
        'NOT_ASSIGNED_MEMBER',
        'Only the assigned tenant can request a reassignment or deferral.',
      );
    }

    if (input.targetMemberId) {
      const target = await this.householdRepo.findMemberById(input.targetMemberId);
      if (
        !target ||
        target.householdId !== plan.householdId ||
        target.status !== 'ACTIVE' ||
        !target.participatesInChores
      ) {
        throw new AppError(
          400,
          'INVALID_TARGET_MEMBER',
          'Target roommate must be an active participating member of this household.',
        );
      }
    }

    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const changeRequest = await this.planRepo.createChangeRequest({
      assignmentId: assignment.id,
      type: input.type,
      requestedByMemberId: requester.id,
      targetMemberId: input.targetMemberId ?? null,
      proposedDueDate: input.proposedDueDate ?? null,
      reason: input.reason,
      expiresAt,
    });

    if (input.targetMemberId) {
      const target = await this.householdRepo.findMemberById(input.targetMemberId);
      if (target) {
        await this.householdRepo.createNotifications([
          {
            userId: target.userId,
            householdId: plan.householdId,
            type: 'CHANGE_REQUEST',
            title: 'Chore reassignment request',
            body: `A roommate asked if you can take a chore on ${assignment.dueDate}. Approve or decline — it will not be assigned unless you approve.`,
            deepLink: '/(dorm)/fairness',
          },
        ]);
      }
    }

    return { changeRequest };
  }

  async listHouseholdChangeRequests(userId: string, householdId: string) {
    await this.requireActiveMember(userId, householdId);
    const [requests, chores] = await Promise.all([
      this.planRepo.listHouseholdChangeRequests(householdId),
      this.householdRepo.listChores(householdId),
    ]);
    const choreById = new Map(chores.map((c) => [c.id, c]));
    const enriched = await Promise.all(
      requests.map(async (req) => {
        const assignment = await this.planRepo.findAssignmentById(req.assignmentId);
        const chore = assignment ? choreById.get(assignment.choreId) : null;
        return {
          ...req,
          choreTitle: chore?.title ?? 'Shared Cleaning',
          dueDate: assignment?.dueDate ?? null,
        };
      }),
    );
    return { changeRequests: enriched };
  }

  async respondToChangeRequest(userId: string, requestId: string, rawInput: unknown) {
    const { decision } = RespondChangeRequestSchema.parse(rawInput);
    const req = await this.planRepo.findChangeRequestById(requestId);
    if (!req) {
      throw new AppError(404, 'CHANGE_REQUEST_NOT_FOUND', 'Change request not found.');
    }
    if (req.status !== 'PENDING') {
      throw new AppError(409, 'CHANGE_REQUEST_RESOLVED', 'This request has already been resolved.');
    }

    const assignment = await this.planRepo.findAssignmentById(req.assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Chore assignment not found.');
    }
    const plan = await this.planRepo.findPlanById(assignment.weeklyPlanId);
    if (!plan) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }

    const responder = await this.requireActiveMember(userId, plan.householdId);
    if (!responder.participatesInChores && req.type !== 'DEFER_NEXT_WEEK') {
      throw new AppError(
        403,
        'TENANTS_ONLY_REASSIGNMENT',
        'Only participating tenants can approve or decline chore reassignments.',
      );
    }

    if (new Date() > req.expiresAt) {
      await this.planRepo.updateChangeRequestStatus(req.id, 'EXPIRED');
      throw new AppError(
        409,
        'CHANGE_REQUEST_EXPIRED',
        'This change request expired; the existing assignment remains unchanged.',
      );
    }

    // Consent rule: Reassignment / Swap MUST be approved by the target roommate
    if (req.type === 'REASSIGN' || req.type === 'SWAP') {
      if (responder.id !== req.targetMemberId) {
        throw new AppError(
          403,
          'TARGET_APPROVAL_REQUIRED',
          'Only the requested roommate can approve or decline taking this chore.',
        );
      }
    } else if (responder.id === req.requestedByMemberId) {
      throw new AppError(
        403,
        'OTHER_MEMBER_APPROVAL_REQUIRED',
        'Another active member or the homeowner must approve a deferral request.',
      );
    }

    const updatedRequest = await this.planRepo.updateChangeRequestStatus(req.id, decision);
    let updatedAssignment = assignment;

    if (decision === 'APPROVED') {
      if (req.type === 'REASSIGN' && req.targetMemberId) {
        updatedAssignment = await this.planRepo.updateAssignment(assignment.id, {
          assignedMemberId: req.targetMemberId,
          status: plan.status === 'ACTIVE' ? 'ASSIGNED' : 'PROPOSED',
          conflictReason: null,
        });
      } else if (req.type === 'DEFER_NEXT_WEEK' && req.proposedDueDate) {
        updatedAssignment = await this.planRepo.updateAssignment(assignment.id, {
          dueDate: req.proposedDueDate,
        });
      }
    }

    const requester = await this.householdRepo.findMemberById(req.requestedByMemberId);
    if (requester) {
      await this.householdRepo.createNotifications([
        {
          userId: requester.userId,
          householdId: plan.householdId,
          type: 'CHANGE_REQUEST_RESOLVED',
          title:
            decision === 'APPROVED'
              ? 'Chore request approved'
              : 'Chore request declined',
          body:
            decision === 'APPROVED'
              ? 'Your roommate approved your chore change request.'
              : 'Your roommate declined the request; the original assignment remains in place.',
          deepLink: '/(dorm)/fairness',
        },
      ]);
    }

    return { changeRequest: updatedRequest, assignment: updatedAssignment };
  }

  async completeAssignment(userId: string, assignmentId: string, rawInput: unknown) {
    const input = CompleteAssignmentSchema.parse(rawInput);
    const assignment = await this.planRepo.findAssignmentById(assignmentId);
    if (!assignment) {
      throw new AppError(404, 'ASSIGNMENT_NOT_FOUND', 'Chore assignment not found.');
    }
    const plan = await this.planRepo.findPlanById(assignment.weeklyPlanId);
    if (!plan) {
      throw new AppError(404, 'PLAN_NOT_FOUND', 'Weekly plan not found.');
    }
    if (plan.status !== 'ACTIVE') {
      throw new AppError(
        409,
        'PLAN_NOT_ACTIVE',
        'Chores can only be marked as done after the weekly plan is approved and active.',
      );
    }

    const member = await this.requireActiveMember(userId, plan.householdId);
    if (assignment.assignedMemberId !== member.id) {
      throw new AppError(
        403,
        'ONLY_ASSIGNEE_CAN_COMPLETE',
        'Only the assigned roommate can mark this chore as done.',
      );
    }

    const existingCompletion = await this.planRepo.findCompletionByAssignmentId(assignment.id);
    if (existingCompletion || assignment.status === 'COMPLETED') {
      throw new AppError(409, 'ALREADY_COMPLETED', 'This chore has already been marked as done.');
    }

    const submittedUrls =
      input.proofPhotoUrls && input.proofPhotoUrls.length > 0
        ? input.proofPhotoUrls.slice(0, 3)
        : input.proofPhotoUrl
          ? [input.proofPhotoUrl]
          : [];

    const result = await this.planRepo.completeAssignmentAtomically({
      assignmentId: assignment.id,
      completedByMemberId: member.id,
      creditedWeekStart: plan.weekStartDate,
      pointsAwarded: assignment.effortPointsSnapshot,
      proofPhotoUrl: serializeProofPhotoUrls(submittedUrls),
      note: input.note ?? null,
    });

    const admins = (await this.householdRepo.listMembers(plan.householdId, 'ACTIVE')).filter(
      (m) => m.role === 'ADMIN' && m.userId !== userId,
    );
    await this.householdRepo.createNotifications(
      admins.map((admin) => ({
        userId: admin.userId,
        householdId: plan.householdId,
        type: 'CHORE_COMPLETED',
        title: 'Shared chore marked as done',
        body: submittedUrls.length > 0
          ? 'A roommate completed a shared chore and attached photo proof.'
          : 'A roommate completed a shared chore.',
        deepLink: '/(owner)/evidences',
      })),
    );

    return result;
  }

  async getHouseholdFairness(userId: string, householdId: string, weekStartDate: string) {
    await this.requireActiveMember(userId, householdId);
    const validWeek = IsoDateSchema.parse(weekStartDate);
    const prevWeeks = previousThreeWeeks(validWeek);
    const [members, completions] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.planRepo.listHouseholdCompletions(householdId, [...prevWeeks, validWeek]),
    ]);

    const engineMembers: EngineMember[] = members.map((m) => ({
      memberId: m.id,
      displayName: m.userId,
      participatesInChores: m.participatesInChores,
      targetWeekActiveDays: 7,
      targetWeekShareWeight: m.shareWeight,
      hasSubmittedAvailability: true,
      availabilityBlocks: [],
      exceptions: [],
      previousWeeks: prevWeeks.map((w) => ({
        weekStartDate: w,
        activeDays: 7,
        shareWeight: m.shareWeight,
        completedPoints: completions
          .filter((c) => c.completedByMemberId === m.id && c.creditedWeekStart === w)
          .reduce((sum, c) => sum + c.pointsAwarded, 0),
      })),
    }));

    const currentWeekPointsByMember: Record<string, number> = {};
    let currentWeekTotal = 0;
    for (const m of members) {
      const pts = completions
        .filter((c) => c.completedByMemberId === m.id && c.creditedWeekStart === validWeek)
        .reduce((sum, c) => sum + c.pointsAwarded, 0);
      currentWeekPointsByMember[m.id] = pts;
      currentWeekTotal += pts;
    }

    return {
      weekStartDate: validWeek,
      previousWeekStartDates: prevWeeks,
      fairness: calculateRollingFairness(
        engineMembers,
        prevWeeks,
        currentWeekPointsByMember,
        currentWeekTotal,
      ),
    };
  }

  private async requireActiveMember(userId: string, householdId: string) {
    const member = await this.householdRepo.findMemberByUserAndHousehold(userId, householdId);
    if (!member || member.status !== 'ACTIVE') {
      throw new AppError(403, 'FORBIDDEN_HOUSEHOLD', 'Active household membership is required.');
    }
    return member;
  }
}
