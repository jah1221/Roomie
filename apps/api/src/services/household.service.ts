import crypto from 'node:crypto';
import { z } from 'zod';
import {
  CreateChoreSchema,
  CreateHouseholdSchema,
  DEFAULT_DUE_WINDOW,
  DEFAULT_ESTIMATED_MINUTES,
  HOUSEHOLD_LIMITS,
  JoinHouseholdSchema,
  effortLevelToPoints,
  getSharedCleaningPreset,
} from '@roomie/shared';
import { AppError } from '../lib/errors.js';
import type {
  ChoreRecord,
  CreateChoreRecordInput,
  HouseholdRepository,
} from '../repositories/household.repository.js';

const UpdateHouseholdSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).nullable().optional(),
  icon: z.string().trim().max(40).nullable().optional(),
  adminParticipatesInChores: z.boolean().optional(),
});

function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let code = '';
  for (let i = 0; i < 8; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

export class HouseholdService {
  constructor(private readonly repo: HouseholdRepository) {}

  async createHousehold(userId: string, rawInput: unknown) {
    const input = CreateHouseholdSchema.parse(rawInput);

    // Renters cannot create a household while active/pending in another dorm;
    // Homeowners (ADMIN) CAN create and manage multiple dorm units!
    const existing = await this.repo.findUserActiveOrPendingMembership(userId);
    if (existing && (existing.status === 'PENDING' || existing.role !== 'ADMIN')) {
      throw new AppError(
        409,
        'ALREADY_IN_HOUSEHOLD',
        existing.status === 'ACTIVE'
          ? 'You already belong to an active household as a tenant.'
          : 'You already have a pending household join request.',
      );
    }

    const initialChores: Omit<CreateChoreRecordInput, 'householdId'>[] = [];
    if (input.presetKeys && input.presetKeys.length > 0) {
      for (const key of input.presetKeys) {
        const preset = getSharedCleaningPreset(key);
        if (!preset) {
          throw new AppError(400, 'INVALID_PRESET_KEY', `Unknown shared cleaning preset: ${key}`);
        }
        initialChores.push({
          title: preset.title,
          description: preset.description,
          presetKey: preset.key,
          effortPoints: preset.effortPoints,
          estimatedMinutes: preset.estimatedMinutes,
          recurrenceType: preset.recurrenceType,
          weekdays: [...preset.defaultWeekdays],
          dueWindowStart: DEFAULT_DUE_WINDOW.START_MINUTE,
          dueWindowEnd: DEFAULT_DUE_WINDOW.END_MINUTE,
          assignmentMode: preset.defaultAssignmentMode,
        });
      }
    }

    return this.repo.createHouseholdWithAdmin({
      userId,
      name: input.name,
      description: input.description ?? null,
      icon: input.icon ?? null,
      timezone: input.timezone,
      weekStartDay: input.weekStartDay,
      adminParticipatesInChores: input.adminParticipatesInChores,
      initialInviteCode: generateInviteCode(),
      initialChores,
    });
  }

  async getCurrentHousehold(userId: string, preferredHouseholdId?: string) {
    let membership = preferredHouseholdId
      ? await this.repo.findMemberByUserAndHousehold(userId, preferredHouseholdId)
      : await this.repo.findUserActiveOrPendingMembership(userId);
    if (!membership && preferredHouseholdId) {
      membership = await this.repo.findUserActiveOrPendingMembership(userId);
    }
    if (!membership) {
      return { membership: null, household: null };
    }

    const household = await this.repo.findHouseholdById(membership.householdId);
    if (!household) {
      return { membership: null, household: null };
    }

    // Pending applicants MUST NOT see private household members, invites, or chores
    if (membership.status === 'PENDING') {
      return {
        membership,
        household: {
          id: household.id,
          name: household.name,
          status: household.status,
        },
      };
    }

    const [members, chores, activeInvite] = await Promise.all([
      this.repo.listMembers(household.id, 'ACTIVE'),
      this.repo.listChores(household.id),
      membership.role === 'ADMIN'
        ? this.repo.findLatestActiveInvite(household.id)
        : Promise.resolve(null),
    ]);

    return {
      membership,
      household,
      members,
      chores,
      activeInvite,
    };
  }

  async updateHousehold(userId: string, householdId: string, rawInput: unknown) {
    const admin = await this.requireAdmin(userId, householdId);
    const input = UpdateHouseholdSchema.parse(rawInput);

    const household = await this.repo.updateHousehold(householdId, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.icon !== undefined ? { icon: input.icon } : {}),
    });

    let updatedAdmin = admin;
    if (input.adminParticipatesInChores !== undefined) {
      updatedAdmin = await this.repo.updateMemberParticipation(
        admin.id,
        input.adminParticipatesInChores,
      );
    }

    return { household, adminMember: updatedAdmin };
  }

  async rotateInvite(userId: string, householdId: string) {
    await this.requireAdmin(userId, householdId);
    return this.repo.createInvite({
      householdId,
      code: generateInviteCode(),
      createdById: userId,
    });
  }

  async joinHousehold(userId: string, rawInput: unknown) {
    const { inviteCode } = JoinHouseholdSchema.parse(rawInput);
    const existing = await this.repo.findUserActiveOrPendingMembership(userId);
    if (existing) {
      throw new AppError(
        409,
        'ALREADY_IN_HOUSEHOLD',
        existing.status === 'ACTIVE'
          ? 'You already belong to an active household.'
          : 'You already have a pending join request.',
      );
    }

    const invite = await this.repo.findActiveInviteByCode(inviteCode.toUpperCase());
    if (!invite) {
      throw new AppError(404, 'INVALID_INVITE_CODE', 'Invitation code is invalid or expired.');
    }

    const household = await this.repo.findHouseholdById(invite.householdId);
    if (!household || household.status !== 'ACTIVE') {
      throw new AppError(404, 'HOUSEHOLD_UNAVAILABLE', 'This household is no longer active.');
    }

    const membership = await this.repo.createActiveMembershipAtomically(
      household.id,
      userId,
      HOUSEHOLD_LIMITS.MAX_ACTIVE_MEMBERS,
    );

    const admins = (await this.repo.listMembers(household.id, 'ACTIVE')).filter(
      (m) => m.role === 'ADMIN',
    );
    await this.repo.createNotifications(
      admins.map((admin) => ({
        userId: admin.userId,
        householdId: household.id,
        type: 'JOIN_APPROVED',
        title: 'New tenant joined your dorm',
        body: `A new tenant joined ${household.name} using your invite code.`,
        deepLink: '/(owner)/units',
      })),
    );

    return {
      membership,
      household: { id: household.id, name: household.name },
    };
  }

  async listPendingRequests(userId: string, householdId: string) {
    await this.requireAdmin(userId, householdId);
    return this.repo.listMembers(householdId, 'PENDING');
  }

  async approveJoinRequest(adminUserId: string, householdId: string, memberId: string) {
    await this.requireAdmin(adminUserId, householdId);
    const household = await this.repo.findHouseholdById(householdId);
    const approved = await this.repo.approvePendingMemberAtomically(
      householdId,
      memberId,
      HOUSEHOLD_LIMITS.MAX_ACTIVE_MEMBERS,
    );

    await this.repo.createNotifications([
      {
        userId: approved.userId,
        householdId,
        type: 'JOIN_APPROVED',
        title: 'Welcome to your household!',
        body: `Your request to join ${household?.name ?? 'the household'} was approved. Upload your class schedule to get started.`,
        deepLink: '/(tabs)/schedule',
      },
    ]);

    return approved;
  }

  async rejectJoinRequest(adminUserId: string, householdId: string, memberId: string) {
    await this.requireAdmin(adminUserId, householdId);
    const member = await this.repo.findMemberById(memberId);
    if (!member || member.householdId !== householdId || member.status !== 'PENDING') {
      throw new AppError(404, 'JOIN_REQUEST_NOT_FOUND', 'Pending membership request not found.');
    }

    const rejected = await this.repo.rejectPendingMember(memberId);
    await this.repo.createNotifications([
      {
        userId: rejected.userId,
        householdId,
        type: 'JOIN_REJECTED',
        title: 'Join request declined',
        body: 'Your household join request was declined by the homeowner.',
        deepLink: '/household',
      },
    ]);
    return rejected;
  }

  async leaveHousehold(userId: string, householdId: string) {
    const member = await this.requireActiveMember(userId, householdId);
    const household = await this.repo.findHouseholdById(householdId);
    const result = await this.repo.leaveHouseholdAtomically(householdId, member.id);

    const notifications: Array<{
      userId: string;
      householdId: string;
      type: string;
      title: string;
      body: string;
      deepLink: string;
    }> = [];

    for (const remainingUserId of result.remainingActiveUserIds) {
      notifications.push({
        userId: remainingUserId,
        householdId,
        type: 'MEMBER_LEFT',
        title: 'A household member left',
        body: `A member left ${household?.name ?? 'the household'}. Any unfinished chores have been flagged as unresolved.`,
        deepLink: '/(tabs)/household',
      });
    }

    if (result.newAdminMember) {
      notifications.push({
        userId: result.newAdminMember.userId,
        householdId,
        type: 'ADMIN_SUCCEEDED',
        title: 'You are now the household Admin',
        body: `The previous admin left ${household?.name ?? 'the household'}, so admin management transferred automatically to you.`,
        deepLink: '/(tabs)/household',
      });
    }

    await this.repo.createNotifications(notifications);
    return result;
  }

  async removeMember(adminUserId: string, householdId: string, targetMemberId: string) {
    const admin = await this.requireAdmin(adminUserId, householdId);
    if (admin.id === targetMemberId) {
      throw new AppError(
        400,
        'CANNOT_REMOVE_SELF',
        'Use leave household instead of removing yourself.',
      );
    }

    const target = await this.repo.findMemberById(targetMemberId);
    if (!target || target.householdId !== householdId || target.status !== 'ACTIVE') {
      throw new AppError(404, 'MEMBER_NOT_FOUND', 'Active household member not found.');
    }
    if (target.role === 'ADMIN') {
      throw new AppError(403, 'CANNOT_REMOVE_ADMIN', 'Cannot remove another household homeowner/admin.');
    }

    const household = await this.repo.findHouseholdById(householdId);
    const result = await this.repo.leaveHouseholdAtomically(householdId, target.id);

    const notifications: Array<{
      userId: string;
      householdId: string;
      type: string;
      title: string;
      body: string;
      deepLink: string;
    }> = [
      {
        userId: target.userId,
        householdId,
        type: 'MEMBER_REMOVED',
        title: `Removed from ${household?.name ?? 'your dorm unit'}`,
        body: 'The homeowner removed you from this dorm unit.',
        deepLink: '/(main)',
      },
    ];

    for (const remainingUserId of result.remainingActiveUserIds) {
      if (remainingUserId === adminUserId) continue;
      notifications.push({
        userId: remainingUserId,
        householdId,
        type: 'MEMBER_LEFT',
        title: 'A roommate was removed',
        body: `A tenant was removed from ${household?.name ?? 'the household'}. Any unfinished chores were marked unresolved for reassignment.`,
        deepLink: '/(main)/(dorm)/members',
      });
    }

    await this.repo.createNotifications(notifications);
    return result;
  }

  async listChores(userId: string, householdId: string): Promise<ChoreRecord[]> {
    await this.requireActiveMember(userId, householdId);
    return this.repo.listChores(householdId);
  }

  async createChore(userId: string, householdId: string, rawInput: unknown): Promise<ChoreRecord> {
    await this.requireAdmin(userId, householdId);
    const input = CreateChoreSchema.parse(rawInput);

    return this.repo.createChore({
      householdId,
      title: input.title,
      description: input.description ?? null,
      presetKey: input.presetKey ?? null,
      effortPoints: effortLevelToPoints(input.effortLevel),
      estimatedMinutes: input.estimatedMinutes ?? DEFAULT_ESTIMATED_MINUTES[input.effortLevel],
      recurrenceType: input.recurrenceType,
      weekdays: input.weekdays ?? (input.recurrenceType === 'DAILY' ? [0, 1, 2, 3, 4, 5, 6] : null),
      dueDate: input.dueDate ?? null,
      dueWindowStart: input.dueWindowStart,
      dueWindowEnd: input.dueWindowEnd,
      assignmentMode: input.assignmentMode,
      fixedMemberId: input.fixedMemberId ?? null,
    });
  }

  async archiveChore(userId: string, householdId: string, choreId: string): Promise<ChoreRecord> {
    await this.requireAdmin(userId, householdId);
    const chore = await this.repo.findChoreById(choreId);
    if (!chore || chore.householdId !== householdId) {
      throw new AppError(404, 'CHORE_NOT_FOUND', 'Chore not found in this household.');
    }
    return this.repo.archiveChore(choreId);
  }

  async listNotifications(userId: string) {
    return this.repo.listNotifications(userId);
  }

  async markNotificationRead(userId: string, notificationId: string) {
    const updated = await this.repo.markNotificationRead(userId, notificationId);
    if (!updated) {
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found.');
    }
    return updated;
  }

  async markAllNotificationsRead(userId: string) {
    const updatedCount = await this.repo.markAllNotificationsRead(userId);
    return { updatedCount };
  }

  private async requireActiveMember(userId: string, householdId: string) {
    const member = await this.repo.findMemberByUserAndHousehold(userId, householdId);
    if (!member || member.status !== 'ACTIVE') {
      throw new AppError(403, 'FORBIDDEN_HOUSEHOLD', 'Active household membership is required.');
    }
    return member;
  }

  private async requireAdmin(userId: string, householdId: string) {
    const member = await this.requireActiveMember(userId, householdId);
    if (member.role !== 'ADMIN') {
      throw new AppError(403, 'ADMIN_REQUIRED', 'Only the household homeowner/admin can perform this action.');
    }
    return member;
  }
}
