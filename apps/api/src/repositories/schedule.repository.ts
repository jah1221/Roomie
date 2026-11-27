import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type {
  AiScheduleExtractionPreview,
  AvailabilityBlockInput,
  CreateScheduleExceptionInput,
} from '@roomie/shared';

export interface AvailabilityBlockRecord {
  id: string;
  userId: string;
  householdId: string;
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  blockType: 'BUSY' | 'FREE';
  privateLabel: string | null;
  source: 'MANUAL' | 'AI_IMPORT';
  createdAt: Date;
}

export interface ScheduleExceptionRecord {
  id: string;
  userId: string;
  householdId: string;
  startDate: string;
  endDate: string;
  reasonType: 'EXAM_WEEK' | 'SCHOOL_DAY' | 'GOING_HOME' | 'OTHER';
  privateNote: string | null;
  availabilityOverride: 'UNAVAILABLE' | 'CUSTOM';
  customFreeWindows: Array<{ startMinute: number; endMinute: number }> | null;
  createdAt: Date;
}

export interface ScheduleImportRecord {
  id: string;
  userId: string;
  status: 'PROCESSING' | 'PREVIEW_READY' | 'CONFIRMED' | 'DISCARDED' | 'FAILED';
  extracted: AiScheduleExtractionPreview | null;
  createdAt: Date;
}

export interface ScheduleRepository {
  replaceMemberBlocks(
    userId: string,
    householdId: string,
    blocks: AvailabilityBlockInput[],
  ): Promise<AvailabilityBlockRecord[]>;
  listMemberBlocks(userId: string, householdId: string): Promise<AvailabilityBlockRecord[]>;
  listHouseholdBlocks(householdId: string): Promise<AvailabilityBlockRecord[]>;

  createException(
    userId: string,
    householdId: string,
    input: CreateScheduleExceptionInput,
  ): Promise<ScheduleExceptionRecord>;
  listMemberExceptions(userId: string, householdId: string): Promise<ScheduleExceptionRecord[]>;
  listHouseholdExceptions(householdId: string): Promise<ScheduleExceptionRecord[]>;
  deleteException(userId: string, householdId: string, exceptionId: string): Promise<boolean>;

  createImport(
    userId: string,
    extracted: AiScheduleExtractionPreview,
  ): Promise<ScheduleImportRecord>;
  findImportById(importId: string): Promise<ScheduleImportRecord | null>;
  updateImportStatus(
    importId: string,
    status: 'CONFIRMED' | 'DISCARDED' | 'FAILED',
  ): Promise<ScheduleImportRecord>;
}

export class PrismaScheduleRepository implements ScheduleRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async replaceMemberBlocks(
    userId: string,
    householdId: string,
    blocks: AvailabilityBlockInput[],
  ): Promise<AvailabilityBlockRecord[]> {
    return this.prisma.$transaction(async (tx) => {
      await tx.availabilityBlock.deleteMany({ where: { userId, householdId } });
      const created: AvailabilityBlockRecord[] = [];
      for (const b of blocks) {
        const row = await tx.availabilityBlock.create({
          data: {
            userId,
            householdId,
            dayOfWeek: b.dayOfWeek,
            startMinute: b.startMinute,
            endMinute: b.endMinute,
            blockType: b.blockType,
            privateLabel: b.privateLabel ?? null,
            source: b.source,
          },
        });
        created.push(row);
      }
      return created;
    });
  }

  listMemberBlocks(userId: string, householdId: string): Promise<AvailabilityBlockRecord[]> {
    return this.prisma.availabilityBlock.findMany({
      where: { userId, householdId },
      orderBy: [{ dayOfWeek: 'asc' }, { startMinute: 'asc' }],
    });
  }

  listHouseholdBlocks(householdId: string): Promise<AvailabilityBlockRecord[]> {
    return this.prisma.availabilityBlock.findMany({
      where: { householdId },
      orderBy: [{ userId: 'asc' }, { dayOfWeek: 'asc' }, { startMinute: 'asc' }],
    });
  }

  async createException(
    userId: string,
    householdId: string,
    input: CreateScheduleExceptionInput,
  ): Promise<ScheduleExceptionRecord> {
    const row = await this.prisma.scheduleException.create({
      data: {
        userId,
        householdId,
        startDate: input.startDate,
        endDate: input.endDate,
        reasonType: input.reasonType,
        privateNote: input.privateNote ?? null,
        availabilityOverride: input.availabilityOverride,
        customFreeWindows: input.customFreeWindows ?? undefined,
      },
    });
    return {
      ...row,
      customFreeWindows: Array.isArray(row.customFreeWindows)
        ? (row.customFreeWindows as Array<{ startMinute: number; endMinute: number }>)
        : null,
    };
  }

  async listMemberExceptions(
    userId: string,
    householdId: string,
  ): Promise<ScheduleExceptionRecord[]> {
    const rows = await this.prisma.scheduleException.findMany({
      where: { userId, householdId },
      orderBy: { startDate: 'asc' },
    });
    return rows.map((row) => ({
      ...row,
      customFreeWindows: Array.isArray(row.customFreeWindows)
        ? (row.customFreeWindows as Array<{ startMinute: number; endMinute: number }>)
        : null,
    }));
  }

  async listHouseholdExceptions(householdId: string): Promise<ScheduleExceptionRecord[]> {
    const rows = await this.prisma.scheduleException.findMany({
      where: { householdId },
      orderBy: [{ userId: 'asc' }, { startDate: 'asc' }],
    });
    return rows.map((row) => ({
      ...row,
      customFreeWindows: Array.isArray(row.customFreeWindows)
        ? (row.customFreeWindows as Array<{ startMinute: number; endMinute: number }>)
        : null,
    }));
  }

  async deleteException(
    userId: string,
    householdId: string,
    exceptionId: string,
  ): Promise<boolean> {
    const result = await this.prisma.scheduleException.deleteMany({
      where: { id: exceptionId, userId, householdId },
    });
    return result.count > 0;
  }

  async createImport(
    userId: string,
    extracted: AiScheduleExtractionPreview,
  ): Promise<ScheduleImportRecord> {
    const row = await this.prisma.scheduleImport.create({
      data: {
        userId,
        status: 'PREVIEW_READY',
        extractedJson: extracted,
      },
    });
    return {
      id: row.id,
      userId: row.userId,
      status: row.status,
      extracted: row.extractedJson as AiScheduleExtractionPreview | null,
      createdAt: row.createdAt,
    };
  }

  async findImportById(importId: string): Promise<ScheduleImportRecord | null> {
    const row = await this.prisma.scheduleImport.findUnique({ where: { id: importId } });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      status: row.status,
      extracted: row.extractedJson as AiScheduleExtractionPreview | null,
      createdAt: row.createdAt,
    };
  }

  async updateImportStatus(
    importId: string,
    status: 'CONFIRMED' | 'DISCARDED' | 'FAILED',
  ): Promise<ScheduleImportRecord> {
    const row = await this.prisma.scheduleImport.update({
      where: { id: importId },
      data: { status },
    });
    return {
      id: row.id,
      userId: row.userId,
      status: row.status,
      extracted: row.extractedJson as AiScheduleExtractionPreview | null,
      createdAt: row.createdAt,
    };
  }
}

export class InMemoryScheduleRepository implements ScheduleRepository {
  private readonly blocks = new Map<string, AvailabilityBlockRecord>();
  private readonly exceptions = new Map<string, ScheduleExceptionRecord>();
  private readonly imports = new Map<string, ScheduleImportRecord>();

  async replaceMemberBlocks(
    userId: string,
    householdId: string,
    blocks: AvailabilityBlockInput[],
  ): Promise<AvailabilityBlockRecord[]> {
    for (const [id, existing] of this.blocks.entries()) {
      if (existing.userId === userId && existing.householdId === householdId) {
        this.blocks.delete(id);
      }
    }
    const now = new Date();
    const created: AvailabilityBlockRecord[] = [];
    for (const b of blocks) {
      const record: AvailabilityBlockRecord = {
        id: crypto.randomUUID(),
        userId,
        householdId,
        dayOfWeek: b.dayOfWeek,
        startMinute: b.startMinute,
        endMinute: b.endMinute,
        blockType: b.blockType,
        privateLabel: b.privateLabel ?? null,
        source: b.source,
        createdAt: now,
      };
      this.blocks.set(record.id, record);
      created.push(record);
    }
    return created;
  }

  async listMemberBlocks(userId: string, householdId: string): Promise<AvailabilityBlockRecord[]> {
    return Array.from(this.blocks.values())
      .filter((b) => b.userId === userId && b.householdId === householdId)
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startMinute - b.startMinute);
  }

  async listHouseholdBlocks(householdId: string): Promise<AvailabilityBlockRecord[]> {
    return Array.from(this.blocks.values())
      .filter((b) => b.householdId === householdId)
      .sort(
        (a, b) =>
          a.userId.localeCompare(b.userId) ||
          a.dayOfWeek - b.dayOfWeek ||
          a.startMinute - b.startMinute,
      );
  }

  async createException(
    userId: string,
    householdId: string,
    input: CreateScheduleExceptionInput,
  ): Promise<ScheduleExceptionRecord> {
    const record: ScheduleExceptionRecord = {
      id: crypto.randomUUID(),
      userId,
      householdId,
      startDate: input.startDate,
      endDate: input.endDate,
      reasonType: input.reasonType,
      privateNote: input.privateNote ?? null,
      availabilityOverride: input.availabilityOverride,
      customFreeWindows: input.customFreeWindows ?? null,
      createdAt: new Date(),
    };
    this.exceptions.set(record.id, record);
    return record;
  }

  async listMemberExceptions(
    userId: string,
    householdId: string,
  ): Promise<ScheduleExceptionRecord[]> {
    return Array.from(this.exceptions.values())
      .filter((e) => e.userId === userId && e.householdId === householdId)
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async listHouseholdExceptions(householdId: string): Promise<ScheduleExceptionRecord[]> {
    return Array.from(this.exceptions.values())
      .filter((e) => e.householdId === householdId)
      .sort((a, b) => a.userId.localeCompare(b.userId) || a.startDate.localeCompare(b.startDate));
  }

  async deleteException(
    userId: string,
    householdId: string,
    exceptionId: string,
  ): Promise<boolean> {
    const existing = this.exceptions.get(exceptionId);
    if (!existing || existing.userId !== userId || existing.householdId !== householdId) {
      return false;
    }
    this.exceptions.delete(exceptionId);
    return true;
  }

  async createImport(
    userId: string,
    extracted: AiScheduleExtractionPreview,
  ): Promise<ScheduleImportRecord> {
    const record: ScheduleImportRecord = {
      id: crypto.randomUUID(),
      userId,
      status: 'PREVIEW_READY',
      extracted,
      createdAt: new Date(),
    };
    this.imports.set(record.id, record);
    return record;
  }

  async findImportById(importId: string): Promise<ScheduleImportRecord | null> {
    return this.imports.get(importId) ?? null;
  }

  async updateImportStatus(
    importId: string,
    status: 'CONFIRMED' | 'DISCARDED' | 'FAILED',
  ): Promise<ScheduleImportRecord> {
    const existing = this.imports.get(importId);
    if (!existing) throw new Error('Import not found');
    existing.status = status;
    return existing;
  }
}
