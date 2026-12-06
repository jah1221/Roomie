import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { HOUSEHOLD_LIMITS } from '@roomie/shared';
import { AppError } from '../lib/errors.js';

export interface HouseholdRecord {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  timezone: string;
  weekStartDay: number;
  status: 'ACTIVE' | 'ARCHIVED';
  lastMonthlyCheckNotifiedAt?: Date | null;
  createdAt: Date;
}

export interface HouseholdMemberRecord {
  id: string;
  householdId: string;
  userId: string;
  displayName?: string | null;
  role: 'ADMIN' | 'RENTER';
  participatesInChores: boolean;
  status: 'PENDING' | 'ACTIVE' | 'LEFT' | 'REJECTED';
  shareWeight: number;
  approvedAt: Date | null;
  leftAt: Date | null;
  createdAt: Date;
}

export interface HouseholdInviteRecord {
  id: string;
  householdId: string;
  code: string;
  createdById: string;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface ChoreRecord {
  id: string;
  householdId: string;
  title: string;
  description: string | null;
  presetKey: string | null;
  effortPoints: number;
  estimatedMinutes: number;
  recurrenceType: 'DAILY' | 'WEEKLY' | 'ONCE';
  weekdays: number[] | null;
  dueDate: string | null;
  dueWindowStart: number;
  dueWindowEnd: number;
  assignmentMode: 'ADAPTIVE' | 'ROTATING' | 'FIXED';
  fixedMemberId: string | null;
  isArchived: boolean;
  createdAt: Date;
}

export interface NotificationRecord {
  id: string;
  userId: string;
  householdId: string | null;
  type: string;
  title: string;
  body: string;
  deepLink: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface CreateChoreRecordInput {
  householdId: string;
  title: string;
  description?: string | null;
  presetKey?: string | null;
  effortPoints: number;
  estimatedMinutes: number;
  recurrenceType: 'DAILY' | 'WEEKLY' | 'ONCE';
  weekdays?: number[] | null;
  dueDate?: string | null;
  dueWindowStart: number;
  dueWindowEnd: number;
  assignmentMode: 'ADAPTIVE' | 'ROTATING' | 'FIXED';
  fixedMemberId?: string | null;
}

export interface LeaveHouseholdResult {
  departedMember: HouseholdMemberRecord;
  newAdminMember: HouseholdMemberRecord | null;
  householdArchived: boolean;
  remainingActiveUserIds: string[];
  unresolvedAssignmentsCount: number;
}

export interface HouseholdRepository {
  findUserActiveOrPendingMembership(userId: string): Promise<HouseholdMemberRecord | null>;
  listUserActiveMemberships(userId: string): Promise<HouseholdMemberRecord[]>;
  findHouseholdById(householdId: string): Promise<HouseholdRecord | null>;
  findMemberByUserAndHousehold(
    userId: string,
    householdId: string,
  ): Promise<HouseholdMemberRecord | null>;
  findMemberById(memberId: string): Promise<HouseholdMemberRecord | null>;
  listMembers(
    householdId: string,
    status?: 'PENDING' | 'ACTIVE' | 'LEFT' | 'REJECTED',
  ): Promise<HouseholdMemberRecord[]>;

  createHouseholdWithAdmin(data: {
    userId: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    timezone: string;
    weekStartDay: number;
    adminParticipatesInChores: boolean;
    initialInviteCode: string;
    initialChores: Omit<CreateChoreRecordInput, 'householdId'>[];
  }): Promise<{
    household: HouseholdRecord;
    adminMember: HouseholdMemberRecord;
    invite: HouseholdInviteRecord;
    chores: ChoreRecord[];
  }>;

  updateHousehold(
    householdId: string,
    data: {
      name?: string;
      description?: string | null;
      icon?: string | null;
      timezone?: string;
      weekStartDay?: number;
      lastMonthlyCheckNotifiedAt?: Date | null;
    },
  ): Promise<HouseholdRecord>;

  updateMemberParticipation(
    memberId: string,
    participatesInChores: boolean,
  ): Promise<HouseholdMemberRecord>;

  createInvite(data: {
    householdId: string;
    code: string;
    createdById: string;
  }): Promise<HouseholdInviteRecord>;
  findActiveInviteByCode(code: string): Promise<HouseholdInviteRecord | null>;
  findLatestActiveInvite(householdId: string): Promise<HouseholdInviteRecord | null>;

  createPendingMembership(data: {
    householdId: string;
    userId: string;
  }): Promise<HouseholdMemberRecord>;

  createActiveMembershipAtomically(
    householdId: string,
    userId: string,
    maxActiveMembers: number,
  ): Promise<HouseholdMemberRecord>;

  approvePendingMemberAtomically(
    householdId: string,
    memberId: string,
    maxActiveMembers: number,
  ): Promise<HouseholdMemberRecord>;

  rejectPendingMember(memberId: string): Promise<HouseholdMemberRecord>;

  leaveHouseholdAtomically(
    householdId: string,
    memberId: string,
  ): Promise<LeaveHouseholdResult>;

  listChores(householdId: string): Promise<ChoreRecord[]>;
  findChoreById(choreId: string): Promise<ChoreRecord | null>;
  createChore(data: CreateChoreRecordInput): Promise<ChoreRecord>;
  updateChore(
    choreId: string,
    data: Partial<Omit<CreateChoreRecordInput, 'householdId'>>,
  ): Promise<ChoreRecord>;
  archiveChore(choreId: string): Promise<ChoreRecord>;

  createNotifications(
    items: Array<{
      userId: string;
      householdId?: string | null;
      type: string;
      title: string;
      body: string;
      deepLink?: string | null;
    }>,
  ): Promise<void>;
  listNotifications(userId: string): Promise<NotificationRecord[]>;
  markNotificationRead(userId: string, notificationId: string): Promise<NotificationRecord | null>;
  markAllNotificationsRead(userId: string): Promise<number>;
}

function mapPrismaChore(row: {
  id: string;
  householdId: string;
  title: string;
  description: string | null;
  presetKey: string | null;
  effortPoints: number;
  estimatedMinutes: number;
  recurrenceType: 'DAILY' | 'WEEKLY' | 'ONCE';
  weekdaysJson: unknown;
  dueDate: string | null;
  dueWindowStart: number;
  dueWindowEnd: number;
  assignmentMode: 'ADAPTIVE' | 'ROTATING' | 'FIXED';
  fixedMemberId: string | null;
  isArchived: boolean;
  createdAt: Date;
}): ChoreRecord {
  return {
    id: row.id,
    householdId: row.householdId,
    title: row.title,
    description: row.description,
    presetKey: row.presetKey,
    effortPoints: row.effortPoints,
    estimatedMinutes: row.estimatedMinutes,
    recurrenceType: row.recurrenceType,
    weekdays: Array.isArray(row.weekdaysJson) ? (row.weekdaysJson as number[]) : null,
    dueDate: row.dueDate,
    dueWindowStart: row.dueWindowStart,
    dueWindowEnd: row.dueWindowEnd,
    assignmentMode: row.assignmentMode,
    fixedMemberId: row.fixedMemberId,
    isArchived: row.isArchived,
    createdAt: row.createdAt,
  };
}

function mapPrismaMember(row: {
  id: string;
  householdId: string;
  userId: string;
  user?: { displayName: string | null; email: string } | null;
  role: 'ADMIN' | 'RENTER';
  participatesInChores: boolean;
  status: 'PENDING' | 'ACTIVE' | 'LEFT' | 'REJECTED';
  shareWeight: unknown;
  approvedAt: Date | null;
  leftAt: Date | null;
  createdAt: Date;
}): HouseholdMemberRecord {
  return {
    id: row.id,
    householdId: row.householdId,
    userId: row.userId,
    displayName: row.user?.displayName ?? row.user?.email ?? null,
    role: row.role,
    participatesInChores: row.participatesInChores,
    status: row.status,
    shareWeight: Number(row.shareWeight),
    approvedAt: row.approvedAt,
    leftAt: row.leftAt,
    createdAt: row.createdAt,
  };
}

export class PrismaHouseholdRepository implements HouseholdRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findUserActiveOrPendingMembership(userId: string): Promise<HouseholdMemberRecord | null> {
    const row = await this.prisma.householdMember.findFirst({
      where: { userId, status: { in: ['ACTIVE', 'PENDING'] } },
      orderBy: { createdAt: 'desc' },
    });
    return row ? mapPrismaMember(row) : null;
  }

  async listUserActiveMemberships(userId: string): Promise<HouseholdMemberRecord[]> {
    const rows = await this.prisma.householdMember.findMany({
      where: { userId, status: 'ACTIVE' },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(mapPrismaMember);
  }

  findHouseholdById(householdId: string): Promise<HouseholdRecord | null> {
    return this.prisma.household.findUnique({ where: { id: householdId } });
  }

  async findMemberByUserAndHousehold(
    userId: string,
    householdId: string,
  ): Promise<HouseholdMemberRecord | null> {
    const row = await this.prisma.householdMember.findFirst({
      where: { userId, householdId, status: { in: ['ACTIVE', 'PENDING'] } },
      orderBy: { createdAt: 'desc' },
    });
    return row ? mapPrismaMember(row) : null;
  }

  async findMemberById(memberId: string): Promise<HouseholdMemberRecord | null> {
    const row = await this.prisma.householdMember.findUnique({ where: { id: memberId } });
    return row ? mapPrismaMember(row) : null;
  }

  async listMembers(
    householdId: string,
    status?: 'PENDING' | 'ACTIVE' | 'LEFT' | 'REJECTED',
  ): Promise<HouseholdMemberRecord[]> {
    const rows = await this.prisma.householdMember.findMany({
      where: { householdId, ...(status ? { status } : {}) },
      include: { user: { select: { displayName: true, email: true } } },
      orderBy: [{ approvedAt: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(mapPrismaMember);
  }

  async createHouseholdWithAdmin(data: {
    userId: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    timezone: string;
    weekStartDay: number;
    adminParticipatesInChores: boolean;
    initialInviteCode: string;
    initialChores: Omit<CreateChoreRecordInput, 'householdId'>[];
  }) {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const household = await tx.household.create({
        data: {
          name: data.name,
          description: data.description ?? null,
          icon: data.icon ?? null,
          timezone: data.timezone,
          weekStartDay: data.weekStartDay,
        },
      });

      const adminMemberRow = await tx.householdMember.create({
        data: {
          householdId: household.id,
          userId: data.userId,
          role: 'ADMIN',
          participatesInChores: data.adminParticipatesInChores,
          status: 'ACTIVE',
          approvedAt: now,
        },
      });

      const invite = await tx.householdInvite.create({
        data: {
          householdId: household.id,
          code: data.initialInviteCode,
          createdById: data.userId,
        },
      });

      const chores: ChoreRecord[] = [];
      for (const choreInput of data.initialChores) {
        const created = await tx.chore.create({
          data: {
            householdId: household.id,
            title: choreInput.title,
            description: choreInput.description ?? null,
            presetKey: choreInput.presetKey ?? null,
            effortPoints: choreInput.effortPoints,
            estimatedMinutes: choreInput.estimatedMinutes,
            recurrenceType: choreInput.recurrenceType,
            weekdaysJson: choreInput.weekdays ?? undefined,
            dueDate: choreInput.dueDate ?? null,
            dueWindowStart: choreInput.dueWindowStart,
            dueWindowEnd: choreInput.dueWindowEnd,
            assignmentMode: choreInput.assignmentMode,
            fixedMemberId: choreInput.fixedMemberId ?? null,
          },
        });
        chores.push(mapPrismaChore(created));
      }

      return {
        household,
        adminMember: mapPrismaMember(adminMemberRow),
        invite,
        chores,
      };
    });
  }

  updateHousehold(
    householdId: string,
    data: {
      name?: string;
      description?: string | null;
      icon?: string | null;
      timezone?: string;
      weekStartDay?: number;
      lastMonthlyCheckNotifiedAt?: Date | null;
    },
  ): Promise<HouseholdRecord> {
    return this.prisma.household.update({
      where: { id: householdId },
      data,
    });
  }

  async updateMemberParticipation(
    memberId: string,
    participatesInChores: boolean,
  ): Promise<HouseholdMemberRecord> {
    const row = await this.prisma.householdMember.update({
      where: { id: memberId },
      data: { participatesInChores },
    });
    return mapPrismaMember(row);
  }

  async createInvite(data: {
    householdId: string;
    code: string;
    createdById: string;
  }): Promise<HouseholdInviteRecord> {
    await this.prisma.householdInvite.updateMany({
      where: { householdId: data.householdId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return this.prisma.householdInvite.create({ data });
  }

  findActiveInviteByCode(code: string): Promise<HouseholdInviteRecord | null> {
    return this.prisma.householdInvite.findFirst({
      where: {
        code,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
  }

  findLatestActiveInvite(householdId: string): Promise<HouseholdInviteRecord | null> {
    return this.prisma.householdInvite.findFirst({
      where: {
        householdId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createPendingMembership(data: {
    householdId: string;
    userId: string;
  }): Promise<HouseholdMemberRecord> {
    const row = await this.prisma.householdMember.create({
      data: {
        householdId: data.householdId,
        userId: data.userId,
        role: 'RENTER',
        participatesInChores: true,
        status: 'PENDING',
      },
    });
    return mapPrismaMember(row);
  }

  async createActiveMembershipAtomically(
    householdId: string,
    userId: string,
    maxActiveMembers: number,
  ): Promise<HouseholdMemberRecord> {
    return this.prisma.$transaction(async (tx) => {
      const activeCount = await tx.householdMember.count({
        where: { householdId, status: 'ACTIVE' },
      });
      if (activeCount >= maxActiveMembers) {
        throw new AppError(
          409,
          'HOUSEHOLD_FULL',
          `Household has reached its maximum capacity of ${maxActiveMembers} active members.`,
        );
      }
      const row = await tx.householdMember.create({
        data: {
          householdId,
          userId,
          role: 'RENTER',
          participatesInChores: true,
          status: 'ACTIVE',
          approvedAt: new Date(),
        },
      });
      return mapPrismaMember(row);
    });
  }

  async approvePendingMemberAtomically(
    householdId: string,
    memberId: string,
    maxActiveMembers: number,
  ): Promise<HouseholdMemberRecord> {
    return this.prisma.$transaction(async (tx) => {
      const activeCount = await tx.householdMember.count({
        where: { householdId, status: 'ACTIVE' },
      });
      if (activeCount >= maxActiveMembers) {
        throw new AppError(
          409,
          'HOUSEHOLD_FULL',
          `Household has reached its maximum capacity of ${maxActiveMembers} active members.`,
        );
      }

      const member = await tx.householdMember.findUnique({ where: { id: memberId } });
      if (!member || member.householdId !== householdId || member.status !== 'PENDING') {
        throw new AppError(404, 'JOIN_REQUEST_NOT_FOUND', 'Pending membership request not found.');
      }

      const updated = await tx.householdMember.update({
        where: { id: memberId },
        data: { status: 'ACTIVE', approvedAt: new Date() },
      });
      return mapPrismaMember(updated);
    });
  }

  async rejectPendingMember(memberId: string): Promise<HouseholdMemberRecord> {
    const updated = await this.prisma.householdMember.update({
      where: { id: memberId },
      data: { status: 'REJECTED' },
    });
    return mapPrismaMember(updated);
  }

  async leaveHouseholdAtomically(
    householdId: string,
    memberId: string,
  ): Promise<LeaveHouseholdResult> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const member = await tx.householdMember.findUnique({ where: { id: memberId } });
      if (!member || member.householdId !== householdId || member.status !== 'ACTIVE') {
        throw new AppError(404, 'MEMBER_NOT_FOUND', 'Active household membership not found.');
      }

      const departed = await tx.householdMember.update({
        where: { id: memberId },
        data: { status: 'LEFT', leftAt: now },
      });

      const unresolved = await tx.choreAssignment.updateMany({
        where: {
          assignedMemberId: memberId,
          status: { in: ['PROPOSED', 'ASSIGNED', 'OVERDUE'] },
        },
        data: {
          assignedMemberId: null,
          status: 'UNRESOLVED',
          conflictReason: 'Assigned member left the household.',
        },
      });

      await tx.changeRequest.updateMany({
        where: {
          status: 'PENDING',
          OR: [{ requestedByMemberId: memberId }, { targetMemberId: memberId }],
        },
        data: { status: 'EXPIRED' },
      });

      const remaining = await tx.householdMember.findMany({
        where: { householdId, status: 'ACTIVE' },
        orderBy: [{ approvedAt: 'asc' }, { id: 'asc' }],
      });

      let newAdminMember: HouseholdMemberRecord | null = null;
      let householdArchived = false;

      if (remaining.length === 0) {
        await tx.household.update({
          where: { id: householdId },
          data: { status: 'ARCHIVED' },
        });
        householdArchived = true;
      } else if (member.role === 'ADMIN') {
        const successor = await tx.householdMember.update({
          where: { id: remaining[0].id },
          data: { role: 'ADMIN' },
        });
        newAdminMember = mapPrismaMember(successor);
      }

      return {
        departedMember: mapPrismaMember(departed),
        newAdminMember,
        householdArchived,
        remainingActiveUserIds: remaining.map((m) => m.userId),
        unresolvedAssignmentsCount: unresolved.count,
      };
    });
  }

  async listChores(householdId: string): Promise<ChoreRecord[]> {
    const rows = await this.prisma.chore.findMany({
      where: { householdId, isArchived: false },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(mapPrismaChore);
  }

  async findChoreById(choreId: string): Promise<ChoreRecord | null> {
    const row = await this.prisma.chore.findUnique({ where: { id: choreId } });
    return row ? mapPrismaChore(row) : null;
  }

  async createChore(data: CreateChoreRecordInput): Promise<ChoreRecord> {
    const row = await this.prisma.chore.create({
      data: {
        householdId: data.householdId,
        title: data.title,
        description: data.description ?? null,
        presetKey: data.presetKey ?? null,
        effortPoints: data.effortPoints,
        estimatedMinutes: data.estimatedMinutes,
        recurrenceType: data.recurrenceType,
        weekdaysJson: data.weekdays ?? undefined,
        dueDate: data.dueDate ?? null,
        dueWindowStart: data.dueWindowStart,
        dueWindowEnd: data.dueWindowEnd,
        assignmentMode: data.assignmentMode,
        fixedMemberId: data.fixedMemberId ?? null,
      },
    });
    return mapPrismaChore(row);
  }

  async updateChore(
    choreId: string,
    data: Partial<Omit<CreateChoreRecordInput, 'householdId'>>,
  ): Promise<ChoreRecord> {
    const row = await this.prisma.chore.update({
      where: { id: choreId },
      data: {
        ...(data.title !== undefined ? { title: data.title } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.effortPoints !== undefined ? { effortPoints: data.effortPoints } : {}),
        ...(data.estimatedMinutes !== undefined ? { estimatedMinutes: data.estimatedMinutes } : {}),
        ...(data.recurrenceType !== undefined ? { recurrenceType: data.recurrenceType } : {}),
        ...(data.weekdays !== undefined ? { weekdaysJson: data.weekdays ?? undefined } : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate } : {}),
        ...(data.dueWindowStart !== undefined ? { dueWindowStart: data.dueWindowStart } : {}),
        ...(data.dueWindowEnd !== undefined ? { dueWindowEnd: data.dueWindowEnd } : {}),
        ...(data.assignmentMode !== undefined ? { assignmentMode: data.assignmentMode } : {}),
        ...(data.fixedMemberId !== undefined ? { fixedMemberId: data.fixedMemberId } : {}),
      },
    });
    return mapPrismaChore(row);
  }

  async archiveChore(choreId: string): Promise<ChoreRecord> {
    const row = await this.prisma.chore.update({
      where: { id: choreId },
      data: { isArchived: true },
    });
    return mapPrismaChore(row);
  }

  async createNotifications(
    items: Array<{
      userId: string;
      householdId?: string | null;
      type: string;
      title: string;
      body: string;
      deepLink?: string | null;
    }>,
  ): Promise<void> {
    if (items.length === 0) return;
    await this.prisma.notification.createMany({
      data: items.map((item) => ({
        userId: item.userId,
        householdId: item.householdId ?? null,
        type: item.type,
        title: item.title,
        body: item.body,
        deepLink: item.deepLink ?? null,
      })),
    });
  }

  listNotifications(userId: string): Promise<NotificationRecord[]> {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationRecord | null> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) return null;
    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: new Date() },
    });
  }

  async markAllNotificationsRead(userId: string): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return result.count;
  }
}

export class InMemoryHouseholdRepository implements HouseholdRepository {
  private readonly households = new Map<string, HouseholdRecord>();
  private readonly members = new Map<string, HouseholdMemberRecord>();
  private readonly invites = new Map<string, HouseholdInviteRecord>();
  private readonly chores = new Map<string, ChoreRecord>();
  private readonly notifications = new Map<string, NotificationRecord>();

  async findUserActiveOrPendingMembership(userId: string): Promise<HouseholdMemberRecord | null> {
    const matches = Array.from(this.members.values())
      .filter((m) => m.userId === userId && (m.status === 'ACTIVE' || m.status === 'PENDING'))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return matches[0] ?? null;
  }

  async listUserActiveMemberships(userId: string): Promise<HouseholdMemberRecord[]> {
    return Array.from(this.members.values())
      .filter((m) => m.userId === userId && m.status === 'ACTIVE')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findHouseholdById(householdId: string): Promise<HouseholdRecord | null> {
    return this.households.get(householdId) ?? null;
  }

  async findMemberByUserAndHousehold(
    userId: string,
    householdId: string,
  ): Promise<HouseholdMemberRecord | null> {
    const matches = Array.from(this.members.values())
      .filter(
        (m) =>
          m.userId === userId &&
          m.householdId === householdId &&
          (m.status === 'ACTIVE' || m.status === 'PENDING'),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return matches[0] ?? null;
  }

  async findMemberById(memberId: string): Promise<HouseholdMemberRecord | null> {
    return this.members.get(memberId) ?? null;
  }

  async listMembers(
    householdId: string,
    status?: 'PENDING' | 'ACTIVE' | 'LEFT' | 'REJECTED',
  ): Promise<HouseholdMemberRecord[]> {
    return Array.from(this.members.values())
      .filter((m) => m.householdId === householdId && (!status || m.status === status))
      .sort((a, b) => {
        const ta = a.approvedAt?.getTime() ?? a.createdAt.getTime();
        const tb = b.approvedAt?.getTime() ?? b.createdAt.getTime();
        return ta - tb || a.id.localeCompare(b.id);
      });
  }

  async createHouseholdWithAdmin(data: {
    userId: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    timezone: string;
    weekStartDay: number;
    adminParticipatesInChores: boolean;
    initialInviteCode: string;
    initialChores: Omit<CreateChoreRecordInput, 'householdId'>[];
  }) {
    const now = new Date();
    const household: HouseholdRecord = {
      id: crypto.randomUUID(),
      name: data.name,
      description: data.description ?? null,
      icon: data.icon ?? null,
      timezone: data.timezone,
      weekStartDay: data.weekStartDay,
      status: 'ACTIVE',
      createdAt: now,
    };
    this.households.set(household.id, household);

    const adminMember: HouseholdMemberRecord = {
      id: crypto.randomUUID(),
      householdId: household.id,
      userId: data.userId,
      role: 'ADMIN',
      participatesInChores: data.adminParticipatesInChores,
      status: 'ACTIVE',
      shareWeight: 1,
      approvedAt: now,
      leftAt: null,
      createdAt: now,
    };
    this.members.set(adminMember.id, adminMember);

    const invite: HouseholdInviteRecord = {
      id: crypto.randomUUID(),
      householdId: household.id,
      code: data.initialInviteCode,
      createdById: data.userId,
      expiresAt: null,
      revokedAt: null,
      createdAt: now,
    };
    this.invites.set(invite.id, invite);

    const chores: ChoreRecord[] = [];
    for (const c of data.initialChores) {
      const chore = await this.createChore({ ...c, householdId: household.id });
      chores.push(chore);
    }

    return { household, adminMember, invite, chores };
  }

  async updateHousehold(
    householdId: string,
    data: {
      name?: string;
      description?: string | null;
      icon?: string | null;
      timezone?: string;
      weekStartDay?: number;
      lastMonthlyCheckNotifiedAt?: Date | null;
    },
  ): Promise<HouseholdRecord> {
    const h = this.households.get(householdId);
    if (!h) throw new AppError(404, 'HOUSEHOLD_NOT_FOUND', 'Household not found.');
    Object.assign(h, data);
    return h;
  }

  async updateMemberParticipation(
    memberId: string,
    participatesInChores: boolean,
  ): Promise<HouseholdMemberRecord> {
    const m = this.members.get(memberId);
    if (!m) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found.');
    m.participatesInChores = participatesInChores;
    return m;
  }

  async createInvite(data: {
    householdId: string;
    code: string;
    createdById: string;
  }): Promise<HouseholdInviteRecord> {
    const now = new Date();
    for (const inv of this.invites.values()) {
      if (inv.householdId === data.householdId && !inv.revokedAt) {
        inv.revokedAt = now;
      }
    }
    const invite: HouseholdInviteRecord = {
      id: crypto.randomUUID(),
      householdId: data.householdId,
      code: data.code,
      createdById: data.createdById,
      expiresAt: null,
      revokedAt: null,
      createdAt: now,
    };
    this.invites.set(invite.id, invite);
    return invite;
  }

  async findActiveInviteByCode(code: string): Promise<HouseholdInviteRecord | null> {
    const now = new Date();
    for (const inv of this.invites.values()) {
      if (inv.code === code && !inv.revokedAt && (!inv.expiresAt || inv.expiresAt > now)) {
        return inv;
      }
    }
    return null;
  }

  async findLatestActiveInvite(householdId: string): Promise<HouseholdInviteRecord | null> {
    const now = new Date();
    const active = Array.from(this.invites.values())
      .filter(
        (inv) =>
          inv.householdId === householdId &&
          !inv.revokedAt &&
          (!inv.expiresAt || inv.expiresAt > now),
      )
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return active[0] ?? null;
  }

  async createPendingMembership(data: {
    householdId: string;
    userId: string;
  }): Promise<HouseholdMemberRecord> {
    const member: HouseholdMemberRecord = {
      id: crypto.randomUUID(),
      householdId: data.householdId,
      userId: data.userId,
      role: 'RENTER',
      participatesInChores: true,
      status: 'PENDING',
      shareWeight: 1,
      approvedAt: null,
      leftAt: null,
      createdAt: new Date(),
    };
    this.members.set(member.id, member);
    return member;
  }

  async createActiveMembershipAtomically(
    householdId: string,
    userId: string,
    maxActiveMembers: number = HOUSEHOLD_LIMITS.MAX_ACTIVE_MEMBERS,
  ): Promise<HouseholdMemberRecord> {
    const activeCount = Array.from(this.members.values()).filter(
      (m) => m.householdId === householdId && m.status === 'ACTIVE',
    ).length;
    if (activeCount >= maxActiveMembers) {
      throw new AppError(
        409,
        'HOUSEHOLD_FULL',
        `Household has reached its maximum capacity of ${maxActiveMembers} active members.`,
      );
    }
    const now = new Date();
    const member: HouseholdMemberRecord = {
      id: crypto.randomUUID(),
      householdId,
      userId,
      role: 'RENTER',
      participatesInChores: true,
      status: 'ACTIVE',
      shareWeight: 1,
      approvedAt: now,
      leftAt: null,
      createdAt: now,
    };
    this.members.set(member.id, member);
    return member;
  }

  async approvePendingMemberAtomically(
    householdId: string,
    memberId: string,
    maxActiveMembers: number = HOUSEHOLD_LIMITS.MAX_ACTIVE_MEMBERS,
  ): Promise<HouseholdMemberRecord> {
    const activeCount = Array.from(this.members.values()).filter(
      (m) => m.householdId === householdId && m.status === 'ACTIVE',
    ).length;
    if (activeCount >= maxActiveMembers) {
      throw new AppError(
        409,
        'HOUSEHOLD_FULL',
        `Household has reached its maximum capacity of ${maxActiveMembers} active members.`,
      );
    }

    const member = this.members.get(memberId);
    if (!member || member.householdId !== householdId || member.status !== 'PENDING') {
      throw new AppError(404, 'JOIN_REQUEST_NOT_FOUND', 'Pending membership request not found.');
    }

    member.status = 'ACTIVE';
    member.approvedAt = new Date();
    return member;
  }

  async rejectPendingMember(memberId: string): Promise<HouseholdMemberRecord> {
    const member = this.members.get(memberId);
    if (!member) throw new AppError(404, 'JOIN_REQUEST_NOT_FOUND', 'Pending membership request not found.');
    member.status = 'REJECTED';
    return member;
  }

  async leaveHouseholdAtomically(
    householdId: string,
    memberId: string,
  ): Promise<LeaveHouseholdResult> {
    const member = this.members.get(memberId);
    if (!member || member.householdId !== householdId || member.status !== 'ACTIVE') {
      throw new AppError(404, 'MEMBER_NOT_FOUND', 'Active household membership not found.');
    }

    const wasAdmin = member.role === 'ADMIN';
    member.status = 'LEFT';
    member.leftAt = new Date();

    const remaining = await this.listMembers(householdId, 'ACTIVE');
    let newAdminMember: HouseholdMemberRecord | null = null;
    let householdArchived = false;

    if (remaining.length === 0) {
      const h = this.households.get(householdId);
      if (h) h.status = 'ARCHIVED';
      householdArchived = true;
    } else if (wasAdmin) {
      remaining[0].role = 'ADMIN';
      newAdminMember = remaining[0];
    }

    return {
      departedMember: member,
      newAdminMember,
      householdArchived,
      remainingActiveUserIds: remaining.map((m) => m.userId),
      unresolvedAssignmentsCount: 0,
    };
  }

  async listChores(householdId: string): Promise<ChoreRecord[]> {
    return Array.from(this.chores.values())
      .filter((c) => c.householdId === householdId && !c.isArchived)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  async findChoreById(choreId: string): Promise<ChoreRecord | null> {
    return this.chores.get(choreId) ?? null;
  }

  async createChore(data: CreateChoreRecordInput): Promise<ChoreRecord> {
    const chore: ChoreRecord = {
      id: crypto.randomUUID(),
      householdId: data.householdId,
      title: data.title,
      description: data.description ?? null,
      presetKey: data.presetKey ?? null,
      effortPoints: data.effortPoints,
      estimatedMinutes: data.estimatedMinutes,
      recurrenceType: data.recurrenceType,
      weekdays: data.weekdays ?? null,
      dueDate: data.dueDate ?? null,
      dueWindowStart: data.dueWindowStart,
      dueWindowEnd: data.dueWindowEnd,
      assignmentMode: data.assignmentMode,
      fixedMemberId: data.fixedMemberId ?? null,
      isArchived: false,
      createdAt: new Date(),
    };
    this.chores.set(chore.id, chore);
    return chore;
  }

  async updateChore(
    choreId: string,
    data: Partial<Omit<CreateChoreRecordInput, 'householdId'>>,
  ): Promise<ChoreRecord> {
    const chore = this.chores.get(choreId);
    if (!chore) throw new AppError(404, 'CHORE_NOT_FOUND', 'Chore not found.');
    Object.assign(chore, data);
    return chore;
  }

  async archiveChore(choreId: string): Promise<ChoreRecord> {
    const chore = this.chores.get(choreId);
    if (!chore) throw new AppError(404, 'CHORE_NOT_FOUND', 'Chore not found.');
    chore.isArchived = true;
    return chore;
  }

  async createNotifications(
    items: Array<{
      userId: string;
      householdId?: string | null;
      type: string;
      title: string;
      body: string;
      deepLink?: string | null;
    }>,
  ): Promise<void> {
    const now = new Date();
    for (const item of items) {
      const n: NotificationRecord = {
        id: crypto.randomUUID(),
        userId: item.userId,
        householdId: item.householdId ?? null,
        type: item.type,
        title: item.title,
        body: item.body,
        deepLink: item.deepLink ?? null,
        readAt: null,
        createdAt: now,
      };
      this.notifications.set(n.id, n);
    }
  }

  async listNotifications(userId: string): Promise<NotificationRecord[]> {
    return Array.from(this.notifications.values())
      .filter((n) => n.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async markNotificationRead(
    userId: string,
    notificationId: string,
  ): Promise<NotificationRecord | null> {
    const n = this.notifications.get(notificationId);
    if (!n || n.userId !== userId) return null;
    n.readAt = new Date();
    return n;
  }

  async markAllNotificationsRead(userId: string): Promise<number> {
    const now = new Date();
    let count = 0;
    for (const n of this.notifications.values()) {
      if (n.userId === userId && n.readAt === null) {
        n.readAt = now;
        count += 1;
      }
    }
    return count;
  }
}
