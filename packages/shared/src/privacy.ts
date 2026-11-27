import type {
  AvailabilityBlockType,
  ScheduleExceptionOverride,
  ScheduleExceptionReason,
} from './schemas.js';

export interface PrivateAvailabilityBlock {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  blockType: AvailabilityBlockType;
  privateLabel?: string | null;
}

export interface PublicAvailabilityBlock {
  dayOfWeek: number;
  startMinute: number;
  endMinute: number;
  blockType: AvailabilityBlockType;
}

export interface PrivateScheduleException {
  startDate: string;
  endDate: string;
  reasonType: ScheduleExceptionReason;
  privateNote?: string | null;
  availabilityOverride: ScheduleExceptionOverride;
}

export interface PublicScheduleException {
  startDate: string;
  endDate: string;
  availabilityOverride: ScheduleExceptionOverride;
}

/**
 * Strips owner-only class names before exposing availability blocks to roommates or admin.
 */
export function toPublicAvailabilitySummary(
  blocks: readonly PrivateAvailabilityBlock[],
): PublicAvailabilityBlock[] {
  return blocks.map(({ dayOfWeek, startMinute, endMinute, blockType }) => ({
    dayOfWeek,
    startMinute,
    endMinute,
    blockType,
  }));
}

/**
 * Strips owner-only reason labels and notes before exposing busy/away dates to roommates or admin.
 */
export function toPublicExceptionSummary(
  exceptions: readonly PrivateScheduleException[],
): PublicScheduleException[] {
  return exceptions.map(({ startDate, endDate, availabilityOverride }) => ({
    startDate,
    endDate,
    availabilityOverride,
  }));
}
