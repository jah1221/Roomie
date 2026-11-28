import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

export interface WeeklyPlanRecord {
  id: string;
  householdId: string;
  weekStartDate: string;
  version: number;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'ACTIVE' | 'EXPIRED' | 'SUPERSEDED';
  approvalDeadlineAt: Date;
  createdByUserId: string;
  createdAt: Date;
}

export interface ChoreAssignmentRecord {
  id: string;
  weeklyPlanId: string;
  choreId: string;
  assignedMemberId: string | null;
  dueDate: string;
  effortPointsSnapshot: number;
  status: 'PROPOSED' | 'ASSIGNED' | 'COMPLETED' | 'OVERDUE' | 'UNRESOLVED' | 'SKIPPED';
  conflictReason: string | null;
  createdAt: Date;
}

export interface PlanApprovalRecord {
  id: string;
  weeklyPlanId: string;
  planVersion: number;
  memberId: string;
  decision: 'APPROVED' | 'CHANGES_REQUESTED';
  note: string | null;
  decidedAt: Date;
}

export interface ChangeRequestRecord {
  id: string;
  assignmentId: string;
  type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
  requestedByMemberId: string;
  targetMemberId: string | null;
  proposedDueDate: string | null;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  expiresAt: Date;
  createdAt: Date;
  resolvedAt: Date | null;
}

export interface CompletionRecordData {
  id: string;
  assignmentId: string;
  completedByMemberId: string;
  completedAt: Date;
  creditedWeekStart: string;
  pointsAwarded: number;
  proofPhotoUrl: string | null;
  note: string | null;
}

export interface PlanRepository {
  createWeeklyPlanWithAssignments(data: {
    householdId: string;
    weekStartDate: string;
    approvalDeadlineAt: Date;
    createdByUserId: string;
    assignments: Array<{
      choreId: string;
      assignedMemberId: string | null;
      dueDate: string;
      effortPointsSnapshot: number;
      status: 'PROPOSED' | 'UNRESOLVED';
      conflictReason?: string | null;
    }>;
  }): Promise<{ plan: WeeklyPlanRecord; assignments: ChoreAssignmentRecord[] }>;

  findPlanById(planId: string): Promise<WeeklyPlanRecord | null>;
  listHouseholdPlans(householdId: string): Promise<WeeklyPlanRecord[]>;
  updatePlanStatus(
    planId: string,
    status: WeeklyPlanRecord['status'],
  ): Promise<WeeklyPlanRecord>;
  activatePlanAndAssignments(planId: string): Promise<WeeklyPlanRecord>;

  upsertPlanApproval(data: {
    weeklyPlanId: string;
    planVersion: number;
    memberId: string;
    decision: 'APPROVED' | 'CHANGES_REQUESTED';
    note?: string | null;
  }): Promise<PlanApprovalRecord>;
  listPlanApprovals(weeklyPlanId: string, planVersion: number): Promise<PlanApprovalRecord[]>;

  findAssignmentById(assignmentId: string): Promise<ChoreAssignmentRecord | null>;
  listPlanAssignments(weeklyPlanId: string): Promise<ChoreAssignmentRecord[]>;
  updateAssignment(
    assignmentId: string,
    data: {
      assignedMemberId?: string | null;
      dueDate?: string;
      status?: ChoreAssignmentRecord['status'];
      conflictReason?: string | null;
    },
  ): Promise<ChoreAssignmentRecord>;

  createChangeRequest(data: {
    assignmentId: string;
    type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
    requestedByMemberId: string;
    targetMemberId?: string | null;
    proposedDueDate?: string | null;
    reason: string;
    expiresAt: Date;
  }): Promise<ChangeRequestRecord>;
  findChangeRequestById(requestId: string): Promise<ChangeRequestRecord | null>;
  listHouseholdChangeRequests(householdId: string): Promise<ChangeRequestRecord[]>;
  updateChangeRequestStatus(
    requestId: string,
    status: ChangeRequestRecord['status'],
  ): Promise<ChangeRequestRecord>;

  findCompletionByAssignmentId(assignmentId: string): Promise<CompletionRecordData | null>;
  completeAssignmentAtomically(data: {
    assignmentId: string;
    completedByMemberId: string;
    creditedWeekStart: string;
    pointsAwarded: number;
    proofPhotoUrl?: string | null;
    note?: string | null;
  }): Promise<{ assignment: ChoreAssignmentRecord; completion: CompletionRecordData }>;
  listHouseholdCompletions(
    householdId: string,
    creditedWeekStarts?: readonly string[],
  ): Promise<CompletionRecordData[]>;
}

export class PrismaPlanRepository implements PlanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createWeeklyPlanWithAssignments(data: {
    householdId: string;
    weekStartDate: string;
    approvalDeadlineAt: Date;
    createdByUserId: string;
    assignments: Array<{
      choreId: string;
      assignedMemberId: string | null;
      dueDate: string;
      effortPointsSnapshot: number;
      status: 'PROPOSED' | 'UNRESOLVED';
      conflictReason?: string | null;
    }>;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.weeklyPlan.create({
        data: {
          householdId: data.householdId,
          weekStartDate: data.weekStartDate,
          version: 1,
          status: 'PENDING_APPROVAL',
          approvalDeadlineAt: data.approvalDeadlineAt,
          createdByUserId: data.createdByUserId,
        },
      });

      const assignments: ChoreAssignmentRecord[] = [];
      for (const item of data.assignments) {
        const created = await tx.choreAssignment.create({
          data: {
            weeklyPlanId: plan.id,
            choreId: item.choreId,
            assignedMemberId: item.assignedMemberId,
            dueDate: item.dueDate,
            effortPointsSnapshot: item.effortPointsSnapshot,
            status: item.status,
            conflictReason: item.conflictReason ?? null,
          },
        });
        assignments.push(created);
      }

      return { plan, assignments };
    });
  }

  findPlanById(planId: string): Promise<WeeklyPlanRecord | null> {
    return this.prisma.weeklyPlan.findUnique({ where: { id: planId } });
  }

  listHouseholdPlans(householdId: string): Promise<WeeklyPlanRecord[]> {
    return this.prisma.weeklyPlan.findMany({
      where: { householdId },
      orderBy: [{ weekStartDate: 'desc' }, { createdAt: 'desc' }],
    });
  }

  updatePlanStatus(
    planId: string,
    status: WeeklyPlanRecord['status'],
  ): Promise<WeeklyPlanRecord> {
    return this.prisma.weeklyPlan.update({ where: { id: planId }, data: { status } });
  }

  async activatePlanAndAssignments(planId: string): Promise<WeeklyPlanRecord> {
    return this.prisma.$transaction(async (tx) => {
      const plan = await tx.weeklyPlan.update({
        where: { id: planId },
        data: { status: 'ACTIVE' },
      });
      await tx.choreAssignment.updateMany({
        where: { weeklyPlanId: planId, status: 'PROPOSED' },
        data: { status: 'ASSIGNED' },
      });
      return plan;
    });
  }

  upsertPlanApproval(data: {
    weeklyPlanId: string;
    planVersion: number;
    memberId: string;
    decision: 'APPROVED' | 'CHANGES_REQUESTED';
    note?: string | null;
  }): Promise<PlanApprovalRecord> {
    return this.prisma.planApproval.upsert({
      where: {
        weeklyPlanId_planVersion_memberId: {
          weeklyPlanId: data.weeklyPlanId,
          planVersion: data.planVersion,
          memberId: data.memberId,
        },
      },
      create: {
        weeklyPlanId: data.weeklyPlanId,
        planVersion: data.planVersion,
        memberId: data.memberId,
        decision: data.decision,
        note: data.note ?? null,
      },
      update: {
        decision: data.decision,
        note: data.note ?? null,
        decidedAt: new Date(),
      },
    });
  }

  listPlanApprovals(weeklyPlanId: string, planVersion: number): Promise<PlanApprovalRecord[]> {
    return this.prisma.planApproval.findMany({
      where: { weeklyPlanId, planVersion },
      orderBy: { decidedAt: 'asc' },
    });
  }

  findAssignmentById(assignmentId: string): Promise<ChoreAssignmentRecord | null> {
    return this.prisma.choreAssignment.findUnique({ where: { id: assignmentId } });
  }

  listPlanAssignments(weeklyPlanId: string): Promise<ChoreAssignmentRecord[]> {
    return this.prisma.choreAssignment.findMany({
      where: { weeklyPlanId },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  updateAssignment(
    assignmentId: string,
    data: {
      assignedMemberId?: string | null;
      dueDate?: string;
      status?: ChoreAssignmentRecord['status'];
      conflictReason?: string | null;
    },
  ): Promise<ChoreAssignmentRecord> {
    return this.prisma.choreAssignment.update({ where: { id: assignmentId }, data });
  }

  createChangeRequest(data: {
    assignmentId: string;
    type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
    requestedByMemberId: string;
    targetMemberId?: string | null;
    proposedDueDate?: string | null;
    reason: string;
    expiresAt: Date;
  }): Promise<ChangeRequestRecord> {
    return this.prisma.changeRequest.create({
      data: {
        assignmentId: data.assignmentId,
        type: data.type,
        requestedByMemberId: data.requestedByMemberId,
        targetMemberId: data.targetMemberId ?? null,
        proposedDueDate: data.proposedDueDate ?? null,
        reason: data.reason,
        expiresAt: data.expiresAt,
      },
    });
  }

  findChangeRequestById(requestId: string): Promise<ChangeRequestRecord | null> {
    return this.prisma.changeRequest.findUnique({ where: { id: requestId } });
  }

  listHouseholdChangeRequests(householdId: string): Promise<ChangeRequestRecord[]> {
    return this.prisma.changeRequest.findMany({
      where: { assignment: { weeklyPlan: { householdId } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }

  updateChangeRequestStatus(
    requestId: string,
    status: ChangeRequestRecord['status'],
  ): Promise<ChangeRequestRecord> {
    return this.prisma.changeRequest.update({
      where: { id: requestId },
      data: { status, resolvedAt: new Date() },
    });
  }

  findCompletionByAssignmentId(assignmentId: string): Promise<CompletionRecordData | null> {
    return this.prisma.completionRecord.findUnique({ where: { assignmentId } });
  }

  async completeAssignmentAtomically(data: {
    assignmentId: string;
    completedByMemberId: string;
    creditedWeekStart: string;
    pointsAwarded: number;
    proofPhotoUrl?: string | null;
    note?: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.choreAssignment.update({
        where: { id: data.assignmentId },
        data: { status: 'COMPLETED' },
      });
      const completion = await tx.completionRecord.create({
        data: {
          assignmentId: data.assignmentId,
          completedByMemberId: data.completedByMemberId,
          creditedWeekStart: data.creditedWeekStart,
          pointsAwarded: data.pointsAwarded,
          proofPhotoUrl: data.proofPhotoUrl ?? null,
          note: data.note ?? null,
        },
      });
      return { assignment, completion };
    });
  }

  listHouseholdCompletions(
    householdId: string,
    creditedWeekStarts?: readonly string[],
  ): Promise<CompletionRecordData[]> {
    return this.prisma.completionRecord.findMany({
      where: {
        assignment: { weeklyPlan: { householdId } },
        ...(creditedWeekStarts && creditedWeekStarts.length > 0
          ? { creditedWeekStart: { in: [...creditedWeekStarts] } }
          : {}),
      },
    });
  }
}

export class InMemoryPlanRepository implements PlanRepository {
  private readonly plans = new Map<string, WeeklyPlanRecord>();
  private readonly assignments = new Map<string, ChoreAssignmentRecord>();
  private readonly approvals = new Map<string, PlanApprovalRecord>();
  private readonly changeRequests = new Map<string, ChangeRequestRecord>();
  private readonly completions = new Map<string, CompletionRecordData>();

  async createWeeklyPlanWithAssignments(data: {
    householdId: string;
    weekStartDate: string;
    approvalDeadlineAt: Date;
    createdByUserId: string;
    assignments: Array<{
      choreId: string;
      assignedMemberId: string | null;
      dueDate: string;
      effortPointsSnapshot: number;
      status: 'PROPOSED' | 'UNRESOLVED';
      conflictReason?: string | null;
    }>;
  }) {
    const now = new Date();
    const plan: WeeklyPlanRecord = {
      id: crypto.randomUUID(),
      householdId: data.householdId,
      weekStartDate: data.weekStartDate,
      version: 1,
      status: 'PENDING_APPROVAL',
      approvalDeadlineAt: data.approvalDeadlineAt,
      createdByUserId: data.createdByUserId,
      createdAt: now,
    };
    this.plans.set(plan.id, plan);

    const assignments: ChoreAssignmentRecord[] = [];
    for (const item of data.assignments) {
      const assignment: ChoreAssignmentRecord = {
        id: crypto.randomUUID(),
        weeklyPlanId: plan.id,
        choreId: item.choreId,
        assignedMemberId: item.assignedMemberId,
        dueDate: item.dueDate,
        effortPointsSnapshot: item.effortPointsSnapshot,
        status: item.status,
        conflictReason: item.conflictReason ?? null,
        createdAt: now,
      };
      this.assignments.set(assignment.id, assignment);
      assignments.push(assignment);
    }

    return { plan, assignments };
  }

  async findPlanById(planId: string): Promise<WeeklyPlanRecord | null> {
    return this.plans.get(planId) ?? null;
  }

  async listHouseholdPlans(householdId: string): Promise<WeeklyPlanRecord[]> {
    return Array.from(this.plans.values())
      .filter((p) => p.householdId === householdId)
      .sort(
        (a, b) =>
          b.weekStartDate.localeCompare(a.weekStartDate) ||
          b.createdAt.getTime() - a.createdAt.getTime(),
      );
  }

  async updatePlanStatus(
    planId: string,
    status: WeeklyPlanRecord['status'],
  ): Promise<WeeklyPlanRecord> {
    const plan = this.plans.get(planId);
    if (!plan) throw new Error('Plan not found');
    plan.status = status;
    return plan;
  }

  async activatePlanAndAssignments(planId: string): Promise<WeeklyPlanRecord> {
    const plan = this.plans.get(planId);
    if (!plan) throw new Error('Plan not found');
    plan.status = 'ACTIVE';
    for (const a of this.assignments.values()) {
      if (a.weeklyPlanId === planId && a.status === 'PROPOSED') {
        a.status = 'ASSIGNED';
      }
    }
    return plan;
  }

  async upsertPlanApproval(data: {
    weeklyPlanId: string;
    planVersion: number;
    memberId: string;
    decision: 'APPROVED' | 'CHANGES_REQUESTED';
    note?: string | null;
  }): Promise<PlanApprovalRecord> {
    const key = `${data.weeklyPlanId}::${data.planVersion}::${data.memberId}`;
    const existing = this.approvals.get(key);
    if (existing) {
      existing.decision = data.decision;
      existing.note = data.note ?? null;
      existing.decidedAt = new Date();
      return existing;
    }
    const record: PlanApprovalRecord = {
      id: crypto.randomUUID(),
      weeklyPlanId: data.weeklyPlanId,
      planVersion: data.planVersion,
      memberId: data.memberId,
      decision: data.decision,
      note: data.note ?? null,
      decidedAt: new Date(),
    };
    this.approvals.set(key, record);
    return record;
  }

  async listPlanApprovals(
    weeklyPlanId: string,
    planVersion: number,
  ): Promise<PlanApprovalRecord[]> {
    return Array.from(this.approvals.values()).filter(
      (a) => a.weeklyPlanId === weeklyPlanId && a.planVersion === planVersion,
    );
  }

  async findAssignmentById(assignmentId: string): Promise<ChoreAssignmentRecord | null> {
    return this.assignments.get(assignmentId) ?? null;
  }

  async listPlanAssignments(weeklyPlanId: string): Promise<ChoreAssignmentRecord[]> {
    return Array.from(this.assignments.values())
      .filter((a) => a.weeklyPlanId === weeklyPlanId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  async updateAssignment(
    assignmentId: string,
    data: {
      assignedMemberId?: string | null;
      dueDate?: string;
      status?: ChoreAssignmentRecord['status'];
      conflictReason?: string | null;
    },
  ): Promise<ChoreAssignmentRecord> {
    const assignment = this.assignments.get(assignmentId);
    if (!assignment) throw new Error('Assignment not found');
    Object.assign(assignment, data);
    return assignment;
  }

  async createChangeRequest(data: {
    assignmentId: string;
    type: 'REASSIGN' | 'SWAP' | 'DEFER_NEXT_WEEK';
    requestedByMemberId: string;
    targetMemberId?: string | null;
    proposedDueDate?: string | null;
    reason: string;
    expiresAt: Date;
  }): Promise<ChangeRequestRecord> {
    const req: ChangeRequestRecord = {
      id: crypto.randomUUID(),
      assignmentId: data.assignmentId,
      type: data.type,
      requestedByMemberId: data.requestedByMemberId,
      targetMemberId: data.targetMemberId ?? null,
      proposedDueDate: data.proposedDueDate ?? null,
      reason: data.reason,
      status: 'PENDING',
      expiresAt: data.expiresAt,
      createdAt: new Date(),
      resolvedAt: null,
    };
    this.changeRequests.set(req.id, req);
    return req;
  }

  async findChangeRequestById(requestId: string): Promise<ChangeRequestRecord | null> {
    return this.changeRequests.get(requestId) ?? null;
  }

  async listHouseholdChangeRequests(householdId: string): Promise<ChangeRequestRecord[]> {
    const planIds = new Set(
      Array.from(this.plans.values())
        .filter((p) => p.householdId === householdId)
        .map((p) => p.id),
    );
    const assignmentIds = new Set(
      Array.from(this.assignments.values())
        .filter((a) => planIds.has(a.weeklyPlanId))
        .map((a) => a.id),
    );
    return Array.from(this.changeRequests.values())
      .filter((r) => assignmentIds.has(r.assignmentId))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 30);
  }

  async updateChangeRequestStatus(
    requestId: string,
    status: ChangeRequestRecord['status'],
  ): Promise<ChangeRequestRecord> {
    const req = this.changeRequests.get(requestId);
    if (!req) throw new Error('ChangeRequest not found');
    req.status = status;
    req.resolvedAt = new Date();
    return req;
  }

  async findCompletionByAssignmentId(assignmentId: string): Promise<CompletionRecordData | null> {
    for (const c of this.completions.values()) {
      if (c.assignmentId === assignmentId) return c;
    }
    return null;
  }

  async completeAssignmentAtomically(data: {
    assignmentId: string;
    completedByMemberId: string;
    creditedWeekStart: string;
    pointsAwarded: number;
    proofPhotoUrl?: string | null;
    note?: string | null;
  }) {
    const assignment = this.assignments.get(data.assignmentId);
    if (!assignment) throw new Error('Assignment not found');
    assignment.status = 'COMPLETED';

    const completion: CompletionRecordData = {
      id: crypto.randomUUID(),
      assignmentId: data.assignmentId,
      completedByMemberId: data.completedByMemberId,
      completedAt: new Date(),
      creditedWeekStart: data.creditedWeekStart,
      pointsAwarded: data.pointsAwarded,
      proofPhotoUrl: data.proofPhotoUrl ?? null,
      note: data.note ?? null,
    };
    this.completions.set(completion.id, completion);
    return { assignment, completion };
  }

  async listHouseholdCompletions(
    householdId: string,
    creditedWeekStarts?: readonly string[],
  ): Promise<CompletionRecordData[]> {
    const planIds = new Set(
      Array.from(this.plans.values())
        .filter((p) => p.householdId === householdId)
        .map((p) => p.id),
    );
    const assignmentIds = new Set(
      Array.from(this.assignments.values())
        .filter((a) => planIds.has(a.weeklyPlanId))
        .map((a) => a.id),
    );
    return Array.from(this.completions.values()).filter(
      (c) =>
        assignmentIds.has(c.assignmentId) &&
        (!creditedWeekStarts ||
          creditedWeekStarts.length === 0 ||
          creditedWeekStarts.includes(c.creditedWeekStart)),
    );
  }
}
