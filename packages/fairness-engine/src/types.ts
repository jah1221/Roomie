import type {
  AssignmentMode,
  AvailabilityBlockType,
  RecurrenceType,
  ScheduleExceptionOverride,
  ScheduleExceptionReason,
} from '@roomie/shared';

export interface TimeInterval {
  /** Inclusive start minute of day (0..1439) */
  startMinute: number;
  /** Exclusive end minute of day (1..1440) */
  endMinute: number;
}

export interface EngineAvailabilityBlock {
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  startMinute: number;
  endMinute: number;
  blockType: AvailabilityBlockType;
}

export interface EngineScheduleException {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reasonType: ScheduleExceptionReason;
  availabilityOverride: ScheduleExceptionOverride;
  customFreeWindows?: readonly TimeInterval[];
}

export interface MemberWeekHistory {
  /** Week start date (YYYY-MM-DD), e.g., w-3, w-2, w-1 */
  weekStartDate: string;
  /** Days active as an approved participating member in that week (0..7) */
  activeDays: number;
  /** Approved Fairness Agreement share weight for that week (default 1.0, 0 if exempt) */
  shareWeight: number;
  /** Completed effort points credited in that week */
  completedPoints: number;
}

export interface EngineMember {
  memberId: string;
  displayName: string;
  /** False for manager-only Homeowner/Admin; true for renters and opt-in admins */
  participatesInChores: boolean;
  /** Active days in the target planning week (0..7, usually 7) */
  targetWeekActiveDays: number;
  /** Share weight in the target planning week (default 1.0, 0..1) */
  targetWeekShareWeight: number;
  /**
   * True only if the member has explicitly submitted availability covering the planning week.
   * False means availability is UNKNOWN (never implicitly available).
   */
  hasSubmittedAvailability: boolean;
  availabilityBlocks: readonly EngineAvailabilityBlock[];
  exceptions: readonly EngineScheduleException[];
  /** Previous 3 weeks' completed effort & weights */
  previousWeeks: readonly MemberWeekHistory[];
  /** Overdue / outstanding effort points carried over (tracked separately from completed) */
  outstandingPoints?: number;
}

export interface EngineChore {
  choreId: string;
  title: string;
  effortPoints: 1 | 2 | 3;
  estimatedMinutes: number;
  recurrenceType: RecurrenceType;
  /** 0 = Sunday .. 6 = Saturday; required for DAILY/WEEKLY */
  weekdays?: readonly number[];
  /** Required for ONCE */
  dueDate?: string;
  /** Permitted completion window start/end in minutes from midnight */
  dueWindowStart: number;
  dueWindowEnd: number;
  assignmentMode: AssignmentMode;
  fixedMemberId?: string | null;
  /** Ordered memberIds for ROTATING chores */
  rotationOrder?: readonly string[];
  /** Next index into rotationOrder for ROTATING chores */
  nextRotationIndex?: number;
}

export interface GenerateWeeklyPlanInput {
  /** Inclusive start date of the 7-day planning week (YYYY-MM-DD) */
  weekStartDate: string;
  /** Ordered start dates of the previous 3 household weeks */
  previousWeekStartDates: readonly string[];
  members: readonly EngineMember[];
  chores: readonly EngineChore[];
}

export type ConflictCode =
  | 'NO_AVAILABLE_MEMBER'
  | 'FIXED_MEMBER_UNAVAILABLE'
  | 'ROTATION_MEMBER_UNAVAILABLE'
  | 'UNKNOWN_AVAILABILITY'
  | 'INSUFFICIENT_PARTICIPATING_MEMBERS';

export interface SuggestedAlternative {
  type: 'ASSIGN_OTHER_MEMBER' | 'DEFER_TOMORROW' | 'DEFER_NEXT_WEEK' | 'ADJUST_WINDOW';
  memberId?: string;
  description: string;
}

export interface PlannedAssignment {
  choreId: string;
  title: string;
  dueDate: string;
  dayOfWeek: number;
  effortPoints: 1 | 2 | 3;
  estimatedMinutes: number;
  dueWindowStart: number;
  dueWindowEnd: number;
  assignmentMode: AssignmentMode;
  assignedMemberId: string | null;
  status: 'PROPOSED' | 'UNRESOLVED';
  conflictCode?: ConflictCode;
  conflictReason?: string;
  suggestedAlternatives: SuggestedAlternative[];
}

export interface MemberFairnessSummary {
  memberId: string;
  displayName: string;
  participatesInChores: boolean;
  previous3WeeksCompleted: number;
  plannedWeekPoints: number;
  outstandingPoints: number;
  fourWeekTarget: number;
  fourWeekActualPlusPlanned: number;
  /** Negative = under-assigned; Positive = over-assigned */
  fairnessDelta: number;
}

export interface GenerateWeeklyPlanOutput {
  weekStartDate: string;
  assignments: PlannedAssignment[];
  fairness: MemberFairnessSummary[];
  /** Updated rotation cursors for ROTATING chores (choreId -> nextRotationIndex) */
  updatedRotationCursors: Record<string, number>;
  /** Household-level warnings (e.g., <2 participating members or unknown schedules) */
  warnings: string[];
}
