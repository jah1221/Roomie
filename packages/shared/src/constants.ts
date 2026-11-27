export const HOUSEHOLD_LIMITS = {
  MAX_ACTIVE_MEMBERS: 10,
  MIN_PARTICIPATING_MEMBERS_FOR_PLAN: 2,
  MAX_ACTIVE_HOUSEHOLDS_PER_ACCOUNT: 1,
  MAX_PENDING_JOIN_REQUESTS_PER_ACCOUNT: 1,
  FAIRNESS_ROLLING_WEEKS: 4,
  FAIRNESS_PREVIOUS_WEEKS: 3,
} as const;

export const EFFORT_POINTS = {
  LIGHT: 1,
  MEDIUM: 2,
  HEAVY: 3,
} as const;

export const DEFAULT_ESTIMATED_MINUTES = {
  LIGHT: 15,
  MEDIUM: 30,
  HEAVY: 60,
} as const;

export const DEFAULT_DUE_WINDOW = {
  START_MINUTE: 8 * 60, // 08:00
  END_MINUTE: 22 * 60, // 22:00
} as const;

export const PROFILE_PASTEL_BACKGROUNDS = [
  { id: 'sunshine', label: 'Sunshine Yellow', hex: '#F4C542' },
  { id: 'mint', label: 'Mint', hex: '#BCE8D4' },
  { id: 'lavender', label: 'Lavender', hex: '#CDBAF5' },
  { id: 'peach', label: 'Peach', hex: '#FFD6C4' },
  { id: 'pastel-pink', label: 'Pastel Pink', hex: '#F6C7D8' },
  { id: 'baby-blue', label: 'Baby Blue', hex: '#B9D8F5' },
] as const;

export type EffortLevel = keyof typeof EFFORT_POINTS;
export type ChoreRecurrenceType = 'DAILY' | 'WEEKLY' | 'ONCE';
export type ChoreAssignmentMode = 'ADAPTIVE' | 'ROTATING' | 'FIXED';

export interface SharedCleaningPreset {
  readonly key: string;
  readonly title: string;
  readonly description: string;
  readonly effortLevel: EffortLevel;
  readonly effortPoints: 1 | 2 | 3;
  readonly estimatedMinutes: number;
  readonly recurrenceType: 'DAILY' | 'WEEKLY';
  /** 0 = Sunday .. 6 = Saturday */
  readonly defaultWeekdays: readonly number[];
  readonly defaultAssignmentMode: ChoreAssignmentMode;
}

/**
 * Built-in Roomie shared house cleaning presets for dormitories & shared households.
 * Strictly shared common-area cleaning — excludes personal chores such as individual laundry.
 */
export const SHARED_CLEANING_PRESETS: readonly SharedCleaningPreset[] = [
  {
    key: 'take-out-trash',
    title: 'Take Out Trash & Recycling',
    description: 'Empty shared kitchen and common-area bins and replace liners.',
    effortLevel: 'LIGHT',
    effortPoints: EFFORT_POINTS.LIGHT,
    estimatedMinutes: 15,
    recurrenceType: 'DAILY',
    defaultWeekdays: [0, 1, 2, 3, 4, 5, 6],
    defaultAssignmentMode: 'ADAPTIVE',
  },
  {
    key: 'kitchen-sink-counters',
    title: 'Wash Kitchen Sink & Wipe Counters',
    description: 'Clear shared sink area, wipe stove/counters, and tidy dish rack.',
    effortLevel: 'LIGHT',
    effortPoints: EFFORT_POINTS.LIGHT,
    estimatedMinutes: 15,
    recurrenceType: 'DAILY',
    defaultWeekdays: [0, 1, 2, 3, 4, 5, 6],
    defaultAssignmentMode: 'ADAPTIVE',
  },
  {
    key: 'tidy-living-dining',
    title: 'Tidy Common Living & Dining Area',
    description: 'Straighten shared seating, wipe dining table, and clear clutter.',
    effortLevel: 'LIGHT',
    effortPoints: EFFORT_POINTS.LIGHT,
    estimatedMinutes: 15,
    recurrenceType: 'DAILY',
    defaultWeekdays: [0, 1, 2, 3, 4, 5, 6],
    defaultAssignmentMode: 'ADAPTIVE',
  },
  {
    key: 'sweep-mop-common',
    title: 'Sweep & Mop Common Floor',
    description: 'Sweep and mop shared living room, hallway, and kitchen floors.',
    effortLevel: 'MEDIUM',
    effortPoints: EFFORT_POINTS.MEDIUM,
    estimatedMinutes: 30,
    recurrenceType: 'WEEKLY',
    defaultWeekdays: [6], // Saturday
    defaultAssignmentMode: 'ADAPTIVE',
  },
  {
    key: 'clean-shared-bathroom',
    title: 'Clean Shared Bathroom',
    description: 'Scrub toilet, sink, mirror, shower floor, and restock shared supplies.',
    effortLevel: 'HEAVY',
    effortPoints: EFFORT_POINTS.HEAVY,
    estimatedMinutes: 60,
    recurrenceType: 'WEEKLY',
    defaultWeekdays: [0], // Sunday
    defaultAssignmentMode: 'ROTATING',
  },
  {
    key: 'deep-clean-kitchen',
    title: 'Deep Clean Kitchen & Shared Fridge',
    description: 'Clean microwave, stovetop, fridge shelves, and discard expired shared items.',
    effortLevel: 'HEAVY',
    effortPoints: EFFORT_POINTS.HEAVY,
    estimatedMinutes: 45,
    recurrenceType: 'WEEKLY',
    defaultWeekdays: [6], // Saturday
    defaultAssignmentMode: 'ROTATING',
  },
  {
    key: 'sweep-hallway-entry',
    title: 'Sweep Hallway & Entryway',
    description: 'Sweep shared entrance, organize shoe rack, and wipe door handles.',
    effortLevel: 'MEDIUM',
    effortPoints: EFFORT_POINTS.MEDIUM,
    estimatedMinutes: 25,
    recurrenceType: 'WEEKLY',
    defaultWeekdays: [3], // Wednesday
    defaultAssignmentMode: 'ADAPTIVE',
  },
] as const;

export function getSharedCleaningPreset(key: string): SharedCleaningPreset | undefined {
  return SHARED_CLEANING_PRESETS.find((preset) => preset.key === key);
}
