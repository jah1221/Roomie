import type { EngineMember, MemberFairnessSummary } from './types.js';

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes the 4-week rolling fairness summary for all members:
 *   Window W = previous 3 household weeks (completed effort) + target planning week (planned effort).
 *
 * Guarantees:
 * - Manager-only admins (`participatesInChores === false`) receive 0 target and 0 delta.
 * - New members (`activeDays === 0` in prior weeks) inherit 0 prior target and 0 backlog.
 * - Agreement version changes across weeks are respected per week via each week's `shareWeight`.
 */
export function calculateRollingFairness(
  members: readonly EngineMember[],
  previousWeekStartDates: readonly string[],
  plannedPointsByMember: Readonly<Record<string, number>>,
  totalPlannedPoolPoints: number,
): MemberFairnessSummary[] {
  const participating = members.filter((m) => m.participatesInChores);

  // Precompute per-week totals for previous 3 weeks
  const prevWeekTotals = new Map<
    string,
    { totalCompleted: number; totalWeight: number }
  >();

  for (const weekDate of previousWeekStartDates) {
    let totalCompleted = 0;
    let totalWeight = 0;
    for (const member of participating) {
      const hist = member.previousWeeks.find((w) => w.weekStartDate === weekDate);
      if (hist) {
        totalCompleted += hist.completedPoints;
        totalWeight += Math.max(0, hist.activeDays) * Math.max(0, hist.shareWeight);
      }
    }
    prevWeekTotals.set(weekDate, { totalCompleted, totalWeight });
  }

  // Target planning week total effective weight
  const targetWeekTotalWeight = participating.reduce(
    (sum, m) =>
      sum + Math.max(0, m.targetWeekActiveDays) * Math.max(0, m.targetWeekShareWeight),
    0,
  );

  return members.map((member) => {
    const plannedWeekPoints = plannedPointsByMember[member.memberId] ?? 0;
    const outstandingPoints = member.outstandingPoints ?? 0;

    if (!member.participatesInChores) {
      return {
        memberId: member.memberId,
        displayName: member.displayName,
        participatesInChores: false,
        previous3WeeksCompleted: 0,
        plannedWeekPoints,
        outstandingPoints,
        fourWeekTarget: 0,
        fourWeekActualPlusPlanned: plannedWeekPoints,
        fairnessDelta: 0,
      };
    }

    let previous3WeeksCompleted = 0;
    let fourWeekTarget = 0;

    for (const weekDate of previousWeekStartDates) {
      const totals = prevWeekTotals.get(weekDate);
      const hist = member.previousWeeks.find((w) => w.weekStartDate === weekDate);
      if (hist) {
        previous3WeeksCompleted += hist.completedPoints;
        const memberWeight = Math.max(0, hist.activeDays) * Math.max(0, hist.shareWeight);
        if (totals && totals.totalWeight > 0 && memberWeight > 0) {
          fourWeekTarget += totals.totalCompleted * (memberWeight / totals.totalWeight);
        }
      }
    }

    const targetWeight =
      Math.max(0, member.targetWeekActiveDays) * Math.max(0, member.targetWeekShareWeight);
    if (targetWeekTotalWeight > 0 && targetWeight > 0) {
      fourWeekTarget += totalPlannedPoolPoints * (targetWeight / targetWeekTotalWeight);
    }

    const fourWeekActualPlusPlanned = previous3WeeksCompleted + plannedWeekPoints;
    const roundedTarget = round2(fourWeekTarget);
    const fairnessDelta = round2(fourWeekActualPlusPlanned - roundedTarget);

    return {
      memberId: member.memberId,
      displayName: member.displayName,
      participatesInChores: true,
      previous3WeeksCompleted: round2(previous3WeeksCompleted),
      plannedWeekPoints: round2(plannedWeekPoints),
      outstandingPoints: round2(outstandingPoints),
      fourWeekTarget: roundedTarget,
      fourWeekActualPlusPlanned: round2(fourWeekActualPlusPlanned),
      fairnessDelta,
    };
  });
}
