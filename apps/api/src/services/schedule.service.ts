import { z } from 'zod';
import {
  AvailabilityBlockInputSchema,
  CreateScheduleExceptionSchema,
  toPublicAvailabilitySummary,
  toPublicExceptionSummary,
} from '@roomie/shared';
import { AppError } from '../lib/errors.js';
import type { ScheduleExtractor } from '../lib/schedule-extractor.js';
import type { HouseholdRepository } from '../repositories/household.repository.js';
import type { ScheduleRepository } from '../repositories/schedule.repository.js';

const ReplaceScheduleSchema = z.object({
  blocks: z.array(AvailabilityBlockInputSchema).max(100),
});

const AiExtractRequestSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  base64Data: z.string().min(16).max(10_000_000),
});

export class ScheduleService {
  constructor(
    private readonly scheduleRepo: ScheduleRepository,
    private readonly householdRepo: HouseholdRepository,
    private readonly extractor: ScheduleExtractor,
  ) {}

  async getMySchedule(userId: string, householdId: string) {
    await this.requireActiveMember(userId, householdId);
    const [blocks, exceptions] = await Promise.all([
      this.scheduleRepo.listMemberBlocks(userId, householdId),
      this.scheduleRepo.listMemberExceptions(userId, householdId),
    ]);
    return { blocks, exceptions };
  }

  async saveMySchedule(userId: string, householdId: string, rawInput: unknown) {
    await this.requireActiveMember(userId, householdId);
    const { blocks } = ReplaceScheduleSchema.parse(rawInput);
    const saved = await this.scheduleRepo.replaceMemberBlocks(userId, householdId, blocks);
    return { blocks: saved };
  }

  async extractFromImage(userId: string, householdId: string, rawInput: unknown) {
    await this.requireActiveMember(userId, householdId);
    const { mimeType, base64Data } = AiExtractRequestSchema.parse(rawInput);
    const preview = await this.extractor.extractFromImage({ mimeType, base64Data });
    const importRecord = await this.scheduleRepo.createImport(userId, preview);
    return {
      importId: importRecord.id,
      status: importRecord.status,
      preview,
    };
  }

  async confirmImport(
    userId: string,
    householdId: string,
    importId: string,
    rawInput: unknown,
  ) {
    await this.requireActiveMember(userId, householdId);
    const record = await this.scheduleRepo.findImportById(importId);
    if (!record || record.userId !== userId) {
      throw new AppError(404, 'IMPORT_NOT_FOUND', 'Schedule import preview not found.');
    }
    if (record.status !== 'PREVIEW_READY') {
      throw new AppError(409, 'IMPORT_ALREADY_RESOLVED', 'This schedule preview has already been finalized.');
    }

    const { blocks } = ReplaceScheduleSchema.parse(rawInput);
    const taggedBlocks = blocks.map((b) => ({ ...b, source: 'AI_IMPORT' as const }));
    const saved = await this.scheduleRepo.replaceMemberBlocks(userId, householdId, taggedBlocks);
    const updatedImport = await this.scheduleRepo.updateImportStatus(importId, 'CONFIRMED');
    return {
      importId: updatedImport.id,
      status: updatedImport.status,
      blocks: saved,
    };
  }

  async addException(userId: string, householdId: string, rawInput: unknown) {
    await this.requireActiveMember(userId, householdId);
    const input = CreateScheduleExceptionSchema.parse(rawInput);
    const exception = await this.scheduleRepo.createException(userId, householdId, input);
    return { exception };
  }

  async deleteException(userId: string, householdId: string, exceptionId: string) {
    await this.requireActiveMember(userId, householdId);
    const deleted = await this.scheduleRepo.deleteException(userId, householdId, exceptionId);
    if (!deleted) {
      throw new AppError(404, 'EXCEPTION_NOT_FOUND', 'Busy/Away exception not found.');
    }
  }

  /**
   * Returns privacy-stripped Busy/Free availability summaries for all active household members.
   * Class names (`privateLabel`), personal notes (`privateNote`), and reason categories are NEVER exposed.
   */
  async getHouseholdAvailabilitySummary(userId: string, householdId: string) {
    await this.requireActiveMember(userId, householdId);
    const [members, allBlocks, allExceptions] = await Promise.all([
      this.householdRepo.listMembers(householdId, 'ACTIVE'),
      this.scheduleRepo.listHouseholdBlocks(householdId),
      this.scheduleRepo.listHouseholdExceptions(householdId),
    ]);

    return {
      members: members.map((member) => {
        const memberBlocks = allBlocks.filter((b) => b.userId === member.userId);
        const memberExceptions = allExceptions.filter((e) => e.userId === member.userId);
        return {
          memberId: member.id,
          userId: member.userId,
          role: member.role,
          participatesInChores: member.participatesInChores,
          hasSubmittedAvailability: memberBlocks.length > 0 || memberExceptions.length > 0,
          blocks: toPublicAvailabilitySummary(memberBlocks),
          exceptions: toPublicExceptionSummary(memberExceptions),
        };
      }),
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
