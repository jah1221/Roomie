import { z } from 'zod';
import { DEFAULT_DUE_WINDOW, EFFORT_POINTS } from './constants.js';

export const HouseholdRoleSchema = z.enum(['ADMIN', 'RENTER']);
export type HouseholdRole = z.infer<typeof HouseholdRoleSchema>;

export const MembershipStatusSchema = z.enum(['PENDING', 'ACTIVE', 'LEFT', 'REJECTED']);
export type MembershipStatus = z.infer<typeof MembershipStatusSchema>;

export const EffortLevelSchema = z.enum(['LIGHT', 'MEDIUM', 'HEAVY']);
export type EffortLevelValue = z.infer<typeof EffortLevelSchema>;

export const RecurrenceTypeSchema = z.enum(['DAILY', 'WEEKLY', 'ONCE']);
export type RecurrenceType = z.infer<typeof RecurrenceTypeSchema>;

export const AssignmentModeSchema = z.enum(['ADAPTIVE', 'ROTATING', 'FIXED']);
export type AssignmentMode = z.infer<typeof AssignmentModeSchema>;

export const AvailabilityBlockTypeSchema = z.enum(['BUSY', 'FREE']);
export type AvailabilityBlockType = z.infer<typeof AvailabilityBlockTypeSchema>;

export const AvailabilitySourceSchema = z.enum(['MANUAL', 'AI_IMPORT']);
export type AvailabilitySource = z.infer<typeof AvailabilitySourceSchema>;

export const ScheduleExceptionReasonSchema = z.enum([
  'EXAM_WEEK',
  'SCHOOL_DAY',
  'GOING_HOME',
  'OTHER',
]);
export type ScheduleExceptionReason = z.infer<typeof ScheduleExceptionReasonSchema>;

export const ScheduleExceptionOverrideSchema = z.enum(['UNAVAILABLE', 'CUSTOM']);
export type ScheduleExceptionOverride = z.infer<typeof ScheduleExceptionOverrideSchema>;

export const WeeklyPlanStatusSchema = z.enum([
  'DRAFT',
  'PENDING_APPROVAL',
  'ACTIVE',
  'EXPIRED',
  'SUPERSEDED',
]);
export type WeeklyPlanStatus = z.infer<typeof WeeklyPlanStatusSchema>;

export const AssignmentStatusSchema = z.enum([
  'PROPOSED',
  'ASSIGNED',
  'COMPLETED',
  'OVERDUE',
  'UNRESOLVED',
  'SKIPPED',
]);
export type AssignmentStatus = z.infer<typeof AssignmentStatusSchema>;

export const PlanApprovalDecisionSchema = z.enum(['APPROVED', 'CHANGES_REQUESTED']);
export type PlanApprovalDecision = z.infer<typeof PlanApprovalDecisionSchema>;

export const ChangeRequestTypeSchema = z.enum(['REASSIGN', 'SWAP', 'DEFER_NEXT_WEEK']);
export type ChangeRequestType = z.infer<typeof ChangeRequestTypeSchema>;

export const ChangeRequestStatusSchema = z.enum([
  'PENDING',
  'APPROVED',
  'REJECTED',
  'EXPIRED',
]);
export type ChangeRequestStatus = z.infer<typeof ChangeRequestStatusSchema>;

export const NotificationTypeSchema = z.enum([
  'JOIN_REQUEST',
  'JOIN_APPROVED',
  'JOIN_REJECTED',
  'PLAN_READY',
  'PLAN_REMINDER',
  'PLAN_EXPIRED',
  'PLAN_ACTIVATED',
  'CHANGE_REQUEST',
  'CHANGE_REQUEST_RESOLVED',
  'CHORE_COMPLETED',
  'MEMBER_LEFT',
  'ADMIN_SUCCEEDED',
  'SCHEDULE_EXPIRING',
]);
export type NotificationType = z.infer<typeof NotificationTypeSchema>;

export const IsoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date');

export const DayOfWeekSchema = z.number().int().min(0).max(6);
export const MinuteOfDaySchema = z.number().int().min(0).max(1440);

export const RequestOtpSchema = z.object({
  email: z.string().trim().email().max(254),
});

export const VerifyOtpSchema = z.object({
  email: z.string().trim().email().max(254),
  code: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  avatarId: z.string().trim().min(1).max(40).nullable().optional(),
  avatarBg: z.string().regex(/^#[0-9A-Fa-f]{6}$/).nullable().optional(),
  photoUrl: z.string().url().nullable().optional(),
});

export const CreateHouseholdSchema = z.object({
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(240).optional(),
  icon: z.string().trim().max(40).optional(),
  timezone: z.string().trim().min(1).max(80).default('Asia/Manila'),
  weekStartDay: DayOfWeekSchema.default(1), // Monday
  adminParticipatesInChores: z.boolean().default(false),
  presetKeys: z.array(z.string().trim().min(1)).max(20).optional(),
});

export const JoinHouseholdSchema = z.object({
  inviteCode: z.string().trim().min(4).max(32),
});

export const CreateChoreSchema = z
  .object({
    title: z.string().trim().min(2).max(100),
    description: z.string().trim().max(300).optional(),
    presetKey: z.string().trim().max(60).nullable().optional(),
    effortLevel: EffortLevelSchema.default('LIGHT'),
    estimatedMinutes: z.number().int().min(5).max(240).optional(),
    recurrenceType: RecurrenceTypeSchema,
    weekdays: z.array(DayOfWeekSchema).min(1).max(7).optional(),
    dueDate: IsoDateSchema.optional(),
    dueWindowStart: MinuteOfDaySchema.default(DEFAULT_DUE_WINDOW.START_MINUTE),
    dueWindowEnd: MinuteOfDaySchema.default(DEFAULT_DUE_WINDOW.END_MINUTE),
    assignmentMode: AssignmentModeSchema.default('ADAPTIVE'),
    fixedMemberId: z.string().trim().min(1).nullable().optional(),
  })
  .refine((data) => data.dueWindowEnd > data.dueWindowStart, {
    message: 'dueWindowEnd must be after dueWindowStart',
    path: ['dueWindowEnd'],
  })
  .refine(
    (data) => (data.recurrenceType === 'ONCE' ? Boolean(data.dueDate) : true),
    {
      message: 'One-time chores require a dueDate',
      path: ['dueDate'],
    },
  )
  .refine(
    (data) => (data.assignmentMode === 'FIXED' ? Boolean(data.fixedMemberId) : true),
    {
      message: 'Fixed chores require fixedMemberId',
      path: ['fixedMemberId'],
    },
  );

export const AvailabilityBlockInputSchema = z
  .object({
    dayOfWeek: DayOfWeekSchema,
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    blockType: AvailabilityBlockTypeSchema.default('BUSY'),
    /** Owner-only label (e.g., "CS101 Lecture"). Never exposed to other members. */
    privateLabel: z.string().trim().max(100).nullable().optional(),
    source: AvailabilitySourceSchema.default('MANUAL'),
  })
  .refine((data) => data.endMinute > data.startMinute, {
    message: 'endMinute must be after startMinute',
    path: ['endMinute'],
  });
export type AvailabilityBlockInput = z.infer<typeof AvailabilityBlockInputSchema>;

export const AiExtractedScheduleBlockSchema = z
  .object({
    dayOfWeek: DayOfWeekSchema,
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(1).max(1440),
    privateLabel: z.string().trim().max(100).nullable().optional(),
    confidence: z.number().min(0).max(1).default(0.8),
  })
  .refine((data) => data.endMinute > data.startMinute, {
    message: 'endMinute must be after startMinute',
    path: ['endMinute'],
  });
export type AiExtractedScheduleBlock = z.infer<typeof AiExtractedScheduleBlockSchema>;

export const AiScheduleExtractionPreviewSchema = z.object({
  blocks: z.array(AiExtractedScheduleBlockSchema),
  warnings: z.array(z.string()).default([]),
});
export type AiScheduleExtractionPreview = z.infer<typeof AiScheduleExtractionPreviewSchema>;

export const CreateScheduleExceptionSchema = z
  .object({
    startDate: IsoDateSchema,
    endDate: IsoDateSchema,
    reasonType: ScheduleExceptionReasonSchema,
    /** Owner-only note (e.g., "Math 102 finals"). Never exposed to other members. */
    privateNote: z.string().trim().max(200).nullable().optional(),
    availabilityOverride: ScheduleExceptionOverrideSchema.default('UNAVAILABLE'),
    customFreeWindows: z
      .array(
        z
          .object({
            startMinute: z.number().int().min(0).max(1439),
            endMinute: z.number().int().min(1).max(1440),
          })
          .refine((w) => w.endMinute > w.startMinute, {
            message: 'endMinute must be after startMinute',
          }),
      )
      .optional(),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: 'endDate must be on or after startDate',
    path: ['endDate'],
  });
export type CreateScheduleExceptionInput = z.infer<typeof CreateScheduleExceptionSchema>;

export const CompleteAssignmentSchema = z.object({
  proofPhotoUrl: z.string().url().nullable().optional(),
  proofPhotoUrls: z.array(z.string().url()).max(3).optional(),
  note: z.string().trim().max(240).nullable().optional(),
});
export type CompleteAssignmentInput = z.infer<typeof CompleteAssignmentSchema>;

export const CreateChangeRequestSchema = z
  .object({
    type: ChangeRequestTypeSchema,
    targetMemberId: z.string().trim().min(1).nullable().optional(),
    proposedDueDate: IsoDateSchema.nullable().optional(),
    reason: z.string().trim().min(2).max(240),
  })
  .refine(
    (data) => (data.type === 'REASSIGN' || data.type === 'SWAP' ? Boolean(data.targetMemberId) : true),
    {
      message: 'Reassignment and swap requests require targetMemberId',
      path: ['targetMemberId'],
    },
  )
  .refine(
    (data) => (data.type === 'DEFER_NEXT_WEEK' ? Boolean(data.proposedDueDate) : true),
    {
      message: 'Deferral requests require proposedDueDate',
      path: ['proposedDueDate'],
    },
  );
export type CreateChangeRequestInput = z.infer<typeof CreateChangeRequestSchema>;

export const RespondChangeRequestSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().trim().max(240).optional(),
});

export function effortLevelToPoints(level: EffortLevelValue): 1 | 2 | 3 {
  return EFFORT_POINTS[level];
}
