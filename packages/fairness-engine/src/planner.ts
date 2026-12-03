import { HOUSEHOLD_LIMITS } from '@roomie/shared';
import {
  consumeSlot,
  findFittingSlot,
  resolveMemberFreeIntervalsForDate,
} from './availability.js';
import { calculateRollingFairness } from './fairness.js';
import type {
  EngineChore,
  EngineMember,
  GenerateWeeklyPlanInput,
  GenerateWeeklyPlanOutput,
  PlannedAssignment,
  SuggestedAlternative,
  TimeInterval,
} from './types.js';

interface ExpandedOccurrence {
  chore: EngineChore;
  dueDate: string;
  dayOfWeek: number;
}

/**
 * Adds `days` to an ISO YYYY-MM-DD date string using UTC calendar arithmetic
 * so local machine timezones never shift dates.
 */
export function addDaysIso(isoDate: string, days: number): { isoDate: string; dayOfWeek: number } {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return {
    isoDate: `${year}-${month}-${day}`,
    dayOfWeek: dt.getUTCDay(),
  };
}

/**
 * Expands all active chores into dated occurrences within the 7-day planning week.
 */
function expandWeekOccurrences(
  weekStartDate: string,
  chores: readonly EngineChore[],
): ExpandedOccurrence[] {
  const weekDays = Array.from({ length: 7 }, (_, offset) => addDaysIso(weekStartDate, offset));
  const occurrences: ExpandedOccurrence[] = [];

  for (const chore of chores) {
    if (chore.recurrenceType === 'ONCE') {
      const match = weekDays.find((wd) => wd.isoDate === chore.dueDate);
      if (match) {
        occurrences.push({ chore, dueDate: match.isoDate, dayOfWeek: match.dayOfWeek });
      }
      continue;
    }

    const activeWeekdays =
      chore.weekdays && chore.weekdays.length > 0
        ? chore.weekdays
        : chore.recurrenceType === 'DAILY'
          ? [0, 1, 2, 3, 4, 5, 6]
          : [];

    for (const wd of weekDays) {
      if (activeWeekdays.includes(wd.dayOfWeek)) {
        occurrences.push({ chore, dueDate: wd.isoDate, dayOfWeek: wd.dayOfWeek });
      }
    }
  }

  // Deterministic ordering: chronological by date, then heavier chores first (better packing),
  // then FIXED -> ROTATING -> ADAPTIVE, then choreId.
  const modePriority: Record<EngineChore['assignmentMode'], number> = {
    FIXED: 0,
    ROTATING: 1,
    ADAPTIVE: 2,
  };

  return occurrences.sort((a, b) => {
    if (a.dueDate !== b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.chore.effortPoints !== b.chore.effortPoints) {
      return b.chore.effortPoints - a.chore.effortPoints;
    }
    if (modePriority[a.chore.assignmentMode] !== modePriority[b.chore.assignmentMode]) {
      return modePriority[a.chore.assignmentMode] - modePriority[b.chore.assignmentMode];
    }
    return a.chore.choreId.localeCompare(b.chore.choreId);
  });
}

/**
 * Generates a fair, availability-aware weekly chore proposal.
 * Never silently assigns outside availability or forces an unavailable fixed/rotating member.
 */
export function generateWeeklyPlan(input: GenerateWeeklyPlanInput): GenerateWeeklyPlanOutput {
  const warnings: string[] = [];
  const participating = input.members.filter((m) => m.participatesInChores);

  if (participating.length < HOUSEHOLD_LIMITS.MIN_PARTICIPATING_MEMBERS_FOR_PLAN) {
    warnings.push(
      `Shared weekly planning requires at least ${HOUSEHOLD_LIMITS.MIN_PARTICIPATING_MEMBERS_FOR_PLAN} participating members (currently ${participating.length}).`,
    );
  }

  for (const member of participating) {
    if (!member.hasSubmittedAvailability) {
      warnings.push(
        `${member.displayName} has not submitted availability for week ${input.weekStartDate}; treated as unknown.`,
      );
    }
  }

  const occurrences = expandWeekOccurrences(input.weekStartDate, input.chores);
  const totalPlannedPoolPoints = occurrences.reduce((sum, occ) => sum + occ.chore.effortPoints, 0);

  // Track remaining free intervals per (memberId, isoDate) so chores don't double-book slots
  const remainingFree = new Map<string, TimeInterval[] | null>();
  const dailyCountByMemberDate = new Map<string, number>();
  const getDailyCount = (memberId: string, isoDate: string) =>
    dailyCountByMemberDate.get(`${memberId}::${isoDate}`) ?? 0;
  const recordDailyAssignment = (memberId: string, isoDate: string) => {
    const key = `${memberId}::${isoDate}`;
    dailyCountByMemberDate.set(key, (dailyCountByMemberDate.get(key) ?? 0) + 1);
  };
  const getFreeMinutes = (member: EngineMember, isoDate: string, dayOfWeek: number) => {
    const intervals = getFree(member, isoDate, dayOfWeek);
    if (!intervals) return 0;
    return intervals.reduce((sum, iv) => sum + Math.max(0, iv.endMinute - iv.startMinute), 0);
  };
  const getFree = (member: EngineMember, isoDate: string, dayOfWeek: number) => {
    const key = `${member.memberId}::${isoDate}`;
    if (!remainingFree.has(key)) {
      remainingFree.set(key, resolveMemberFreeIntervalsForDate(member, isoDate, dayOfWeek));
    }
    return remainingFree.get(key) ?? null;
  };
  const bookSlot = (memberId: string, isoDate: string, slot: TimeInterval) => {
    const key = `${memberId}::${isoDate}`;
    const current = remainingFree.get(key);
    if (current) {
      remainingFree.set(key, consumeSlot(current, slot));
    }
  };

  const plannedPointsByMember: Record<string, number> = {};
  for (const m of input.members) {
    plannedPointsByMember[m.memberId] = 0;
  }

  const updatedRotationCursors: Record<string, number> = {};
  for (const chore of input.chores) {
    if (chore.assignmentMode === 'ROTATING') {
      updatedRotationCursors[chore.choreId] = chore.nextRotationIndex ?? 0;
    }
  }

  const assignments: PlannedAssignment[] = [];

  for (const occ of occurrences) {
    const { chore, dueDate, dayOfWeek } = occ;

    // Helper to list all currently available participating members for this occurrence
    const findAvailableMembers = (): Array<{ member: EngineMember; slot: TimeInterval }> => {
      const available: Array<{ member: EngineMember; slot: TimeInterval }> = [];
      for (const member of participating) {
        const free = getFree(member, dueDate, dayOfWeek);
        if (!free) continue;
        const slot = findFittingSlot(
          free,
          chore.dueWindowStart,
          chore.dueWindowEnd,
          chore.estimatedMinutes,
        );
        if (slot) {
          available.push({ member, slot });
        }
      }
      return available;
    };

    const buildAlternatives = (
      excludeMemberId?: string | null,
    ): SuggestedAlternative[] => {
      const alts: SuggestedAlternative[] = findAvailableMembers()
        .filter((a) => a.member.memberId !== excludeMemberId)
        .map((a) => ({
          type: 'ASSIGN_OTHER_MEMBER',
          memberId: a.member.memberId,
          description: `Ask ${a.member.displayName} (available on ${dueDate}) to take this chore with their approval.`,
        }));
      if (chore.effortPoints === 3) {
        alts.push({
          type: 'DEFER_TOMORROW',
          description: `Heavy chore: everyone busy on ${dueDate} — can be moved to tomorrow (${addDaysIso(dueDate, 1).isoDate}).`,
        });
        alts.push({
          type: 'DEFER_NEXT_WEEK',
          description: `Heavy chore: flag and move "${chore.title}" to next week.`,
        });
      } else {
        alts.push({
          type: 'ADJUST_WINDOW',
          description: `Ask a roommate to volunteer or adjust the completion window for "${chore.title}".`,
        });
      }
      return alts;
    };

    if (participating.length < HOUSEHOLD_LIMITS.MIN_PARTICIPATING_MEMBERS_FOR_PLAN) {
      assignments.push({
        choreId: chore.choreId,
        title: chore.title,
        dueDate,
        dayOfWeek,
        effortPoints: chore.effortPoints,
        estimatedMinutes: chore.estimatedMinutes,
        dueWindowStart: chore.dueWindowStart,
        dueWindowEnd: chore.dueWindowEnd,
        assignmentMode: chore.assignmentMode,
        assignedMemberId: null,
        status: 'UNRESOLVED',
        conflictCode: 'INSUFFICIENT_PARTICIPATING_MEMBERS',
        conflictReason: 'At least 2 participating members are required to generate shared assignments.',
        suggestedAlternatives: [],
      });
      continue;
    }

    if (chore.assignmentMode === 'FIXED') {
      const target = participating.find((m) => m.memberId === chore.fixedMemberId);
      const free = target ? getFree(target, dueDate, dayOfWeek) : null;
      const slot =
        target && free
          ? findFittingSlot(free, chore.dueWindowStart, chore.dueWindowEnd, chore.estimatedMinutes)
          : null;

      if (target && slot) {
        bookSlot(target.memberId, dueDate, slot);
        recordDailyAssignment(target.memberId, dueDate);
        plannedPointsByMember[target.memberId] += chore.effortPoints;
        assignments.push({
          choreId: chore.choreId,
          title: chore.title,
          dueDate,
          dayOfWeek,
          effortPoints: chore.effortPoints,
          estimatedMinutes: chore.estimatedMinutes,
          dueWindowStart: chore.dueWindowStart,
          dueWindowEnd: chore.dueWindowEnd,
          assignmentMode: chore.assignmentMode,
          assignedMemberId: target.memberId,
          status: 'PROPOSED',
          suggestedAlternatives: [],
        });
      } else {
        assignments.push({
          choreId: chore.choreId,
          title: chore.title,
          dueDate,
          dayOfWeek,
          effortPoints: chore.effortPoints,
          estimatedMinutes: chore.estimatedMinutes,
          dueWindowStart: chore.dueWindowStart,
          dueWindowEnd: chore.dueWindowEnd,
          assignmentMode: chore.assignmentMode,
          assignedMemberId: null,
          status: 'UNRESOLVED',
          conflictCode:
            target && !target.hasSubmittedAvailability
              ? 'UNKNOWN_AVAILABILITY'
              : 'FIXED_MEMBER_UNAVAILABLE',
          conflictReason: target
            ? `${target.displayName} (fixed assignee) is unavailable on ${dueDate}.`
            : 'Fixed assignee is not an active participating member.',
          suggestedAlternatives: buildAlternatives(chore.fixedMemberId),
        });
      }
      continue;
    }

    if (chore.assignmentMode === 'ROTATING') {
      const order =
        chore.rotationOrder && chore.rotationOrder.length > 0
          ? chore.rotationOrder.filter((id) => participating.some((m) => m.memberId === id))
          : participating.map((m) => m.memberId).sort((a, b) => a.localeCompare(b));

      const cursor = (updatedRotationCursors[chore.choreId] ?? 0) % Math.max(1, order.length);
      const nextMemberId = order[cursor];
      const target = participating.find((m) => m.memberId === nextMemberId);
      const free = target ? getFree(target, dueDate, dayOfWeek) : null;
      const slot =
        target && free
          ? findFittingSlot(free, chore.dueWindowStart, chore.dueWindowEnd, chore.estimatedMinutes)
          : null;

      if (target && slot) {
        bookSlot(target.memberId, dueDate, slot);
        recordDailyAssignment(target.memberId, dueDate);
        plannedPointsByMember[target.memberId] += chore.effortPoints;
        updatedRotationCursors[chore.choreId] = (cursor + 1) % order.length;
        assignments.push({
          choreId: chore.choreId,
          title: chore.title,
          dueDate,
          dayOfWeek,
          effortPoints: chore.effortPoints,
          estimatedMinutes: chore.estimatedMinutes,
          dueWindowStart: chore.dueWindowStart,
          dueWindowEnd: chore.dueWindowEnd,
          assignmentMode: chore.assignmentMode,
          assignedMemberId: target.memberId,
          status: 'PROPOSED',
          suggestedAlternatives: [],
        });
      } else {
        // Hold cursor at target and surface honest conflict (never silently skip turn)
        assignments.push({
          choreId: chore.choreId,
          title: chore.title,
          dueDate,
          dayOfWeek,
          effortPoints: chore.effortPoints,
          estimatedMinutes: chore.estimatedMinutes,
          dueWindowStart: chore.dueWindowStart,
          dueWindowEnd: chore.dueWindowEnd,
          assignmentMode: chore.assignmentMode,
          assignedMemberId: null,
          status: 'UNRESOLVED',
          conflictCode:
            target && !target.hasSubmittedAvailability
              ? 'UNKNOWN_AVAILABILITY'
              : 'ROTATION_MEMBER_UNAVAILABLE',
          conflictReason: target
            ? `${target.displayName} (next in rotation) is unavailable on ${dueDate}.`
            : 'No eligible members in rotation order.',
          suggestedAlternatives: buildAlternatives(nextMemberId),
        });
      }
      continue;
    }

    // ADAPTIVE mode: pick available participating member with lowest 4-week fairness delta
    const availableCandidates = findAvailableMembers();
    if (availableCandidates.length === 0) {
      const anyUnknown = participating.some((m) => !m.hasSubmittedAvailability);
      assignments.push({
        choreId: chore.choreId,
        title: chore.title,
        dueDate,
        dayOfWeek,
        effortPoints: chore.effortPoints,
        estimatedMinutes: chore.estimatedMinutes,
        dueWindowStart: chore.dueWindowStart,
        dueWindowEnd: chore.dueWindowEnd,
        assignmentMode: chore.assignmentMode,
        assignedMemberId: null,
        status: 'UNRESOLVED',
        conflictCode: anyUnknown ? 'UNKNOWN_AVAILABILITY' : 'NO_AVAILABLE_MEMBER',
        conflictReason: anyUnknown
          ? `No member with submitted availability fits "${chore.title}" on ${dueDate}.`
          : `Everyone is busy on ${dueDate} for "${chore.title}".`,
        suggestedAlternatives:
          chore.effortPoints === 3
            ? [
                {
                  type: 'DEFER_TOMORROW',
                  description: `Move heavy chore "${chore.title}" to tomorrow (${addDaysIso(dueDate, 1).isoDate}).`,
                },
                {
                  type: 'DEFER_NEXT_WEEK',
                  description: `Send heavy chore "${chore.title}" to next week.`,
                },
              ]
            : [
                {
                  type: 'ADJUST_WINDOW',
                  description: `Everyone is busy on ${dueDate} — ask for a volunteer or adjust the time window.`,
                },
              ],
      });
      continue;
    }

    const currentFairness = calculateRollingFairness(
      input.members,
      input.previousWeekStartDates,
      plannedPointsByMember,
      totalPlannedPoolPoints,
    );
    const fairnessById = new Map(currentFairness.map((f) => [f.memberId, f]));

    availableCandidates.sort((a, b) => {
      const fa = fairnessById.get(a.member.memberId)!;
      const fb = fairnessById.get(b.member.memberId)!;
      const dayCountA = getDailyCount(a.member.memberId, dueDate);
      const dayCountB = getDailyCount(b.member.memberId, dueDate);

      // Avoid stacking multiple chores on one student on the same day when fairness is close
      if (dayCountA !== dayCountB && Math.abs(fa.fairnessDelta - fb.fairnessDelta) <= 2) {
        return dayCountA - dayCountB;
      }
      if (fa.fairnessDelta !== fb.fairnessDelta) {
        return fa.fairnessDelta - fb.fairnessDelta;
      }
      if (fa.plannedWeekPoints !== fb.plannedWeekPoints) {
        return fa.plannedWeekPoints - fb.plannedWeekPoints;
      }
      // Prefer the roommate with more free time (lighter class load) on that day
      const freeA = getFreeMinutes(a.member, dueDate, dayOfWeek);
      const freeB = getFreeMinutes(b.member, dueDate, dayOfWeek);
      if (freeA !== freeB) {
        return freeB - freeA;
      }
      if (fa.previous3WeeksCompleted !== fb.previous3WeeksCompleted) {
        return fa.previous3WeeksCompleted - fb.previous3WeeksCompleted;
      }
      return a.member.memberId.localeCompare(b.member.memberId);
    });

    const winner = availableCandidates[0];
    bookSlot(winner.member.memberId, dueDate, winner.slot);
    recordDailyAssignment(winner.member.memberId, dueDate);
    plannedPointsByMember[winner.member.memberId] += chore.effortPoints;

    assignments.push({
      choreId: chore.choreId,
      title: chore.title,
      dueDate,
      dayOfWeek,
      effortPoints: chore.effortPoints,
      estimatedMinutes: chore.estimatedMinutes,
      dueWindowStart: chore.dueWindowStart,
      dueWindowEnd: chore.dueWindowEnd,
      assignmentMode: chore.assignmentMode,
      assignedMemberId: winner.member.memberId,
      status: 'PROPOSED',
      suggestedAlternatives: [],
    });
  }

  const finalFairness = calculateRollingFairness(
    input.members,
    input.previousWeekStartDates,
    plannedPointsByMember,
    totalPlannedPoolPoints,
  );

  return {
    weekStartDate: input.weekStartDate,
    assignments,
    fairness: finalFairness,
    updatedRotationCursors,
    warnings,
  };
}
