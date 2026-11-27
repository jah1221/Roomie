import type { EngineMember, TimeInterval } from './types.js';

const FULL_DAY: TimeInterval = { startMinute: 0, endMinute: 1440 };

/**
 * Merges overlapping or adjacent time intervals and sorts them ascending.
 */
export function normalizeIntervals(intervals: readonly TimeInterval[]): TimeInterval[] {
  const valid = intervals
    .filter((i) => i.endMinute > i.startMinute)
    .map((i) => ({
      startMinute: Math.max(0, Math.min(1440, i.startMinute)),
      endMinute: Math.max(0, Math.min(1440, i.endMinute)),
    }))
    .sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);

  const merged: TimeInterval[] = [];
  for (const current of valid) {
    const prev = merged[merged.length - 1];
    if (!prev || current.startMinute > prev.endMinute) {
      merged.push({ ...current });
    } else {
      prev.endMinute = Math.max(prev.endMinute, current.endMinute);
    }
  }
  return merged;
}

/**
 * Subtracts `blocked` intervals from `base` intervals.
 */
export function subtractIntervals(
  base: readonly TimeInterval[],
  blocked: readonly TimeInterval[],
): TimeInterval[] {
  const normBase = normalizeIntervals(base);
  const normBlocked = normalizeIntervals(blocked);
  if (normBlocked.length === 0) return normBase;

  const result: TimeInterval[] = [];
  for (const b of normBase) {
    let cursor = b.startMinute;
    for (const blk of normBlocked) {
      if (blk.endMinute <= cursor) continue;
      if (blk.startMinute >= b.endMinute) break;
      if (blk.startMinute > cursor) {
        result.push({ startMinute: cursor, endMinute: blk.startMinute });
      }
      cursor = Math.max(cursor, blk.endMinute);
    }
    if (cursor < b.endMinute) {
      result.push({ startMinute: cursor, endMinute: b.endMinute });
    }
  }
  return result;
}

/**
 * Intersects `a` intervals with a single window `[windowStart, windowEnd]`.
 */
export function intersectWithWindow(
  intervals: readonly TimeInterval[],
  windowStart: number,
  windowEnd: number,
): TimeInterval[] {
  const result: TimeInterval[] = [];
  for (const interval of intervals) {
    const start = Math.max(interval.startMinute, windowStart);
    const end = Math.min(interval.endMinute, windowEnd);
    if (end > start) {
      result.push({ startMinute: start, endMinute: end });
    }
  }
  return result;
}

/**
 * Resolves a member's free intervals on a specific date (`YYYY-MM-DD`, `dayOfWeek` 0..6).
 *
 * Rules:
 * - If `hasSubmittedAvailability` is false -> returns `null` (UNKNOWN, never implicitly available).
 * - Date-specific exceptions override regular weekly blocks:
 *   - `UNAVAILABLE` (e.g. Exam Week / Going Home) -> `[]` (0 free minutes).
 *   - `CUSTOM` -> uses `customFreeWindows` (or `[]` if omitted).
 * - Regular weekly blocks:
 *   - If the member specified `FREE` blocks for that day, use those `FREE` blocks minus any `BUSY` blocks.
 *   - Otherwise (typical class-schedule upload with `BUSY` blocks), start from the full day and subtract `BUSY` blocks.
 */
export function resolveMemberFreeIntervalsForDate(
  member: EngineMember,
  isoDate: string,
  dayOfWeek: number,
): TimeInterval[] | null {
  if (!member.hasSubmittedAvailability) {
    return null;
  }

  const matchingExceptions = member.exceptions.filter(
    (ex) => isoDate >= ex.startDate && isoDate <= ex.endDate,
  );

  if (matchingExceptions.length > 0) {
    if (matchingExceptions.some((ex) => ex.availabilityOverride === 'UNAVAILABLE')) {
      return [];
    }
    const customWindows = matchingExceptions.flatMap((ex) => ex.customFreeWindows ?? []);
    return normalizeIntervals(customWindows);
  }

  const dayBlocks = member.availabilityBlocks.filter((b) => b.dayOfWeek === dayOfWeek);
  const freeBlocks = dayBlocks.filter((b) => b.blockType === 'FREE');
  const busyBlocks = dayBlocks.filter((b) => b.blockType === 'BUSY');

  const base = freeBlocks.length > 0 ? normalizeIntervals(freeBlocks) : [FULL_DAY];
  return subtractIntervals(base, busyBlocks);
}

/**
 * Finds the first continuous slot of length `durationMinutes` inside `[windowStart, windowEnd]`
 * from the member's remaining free intervals. Returns the slot or `null` if none fits.
 */
export function findFittingSlot(
  freeIntervals: readonly TimeInterval[],
  windowStart: number,
  windowEnd: number,
  durationMinutes: number,
): TimeInterval | null {
  const windowed = intersectWithWindow(freeIntervals, windowStart, windowEnd);
  for (const interval of windowed) {
    if (interval.endMinute - interval.startMinute >= durationMinutes) {
      return {
        startMinute: interval.startMinute,
        endMinute: interval.startMinute + durationMinutes,
      };
    }
  }
  return null;
}

/**
 * Consumes a booked slot from a member's free intervals so subsequent chores on the same date
 * do not double-book the same continuous block.
 */
export function consumeSlot(
  freeIntervals: readonly TimeInterval[],
  bookedSlot: TimeInterval,
): TimeInterval[] {
  return subtractIntervals(freeIntervals, [bookedSlot]);
}
