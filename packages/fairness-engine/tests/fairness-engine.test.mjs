import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateRollingFairness,
  generateWeeklyPlan,
  resolveMemberFreeIntervalsForDate,
} from '../dist/index.js';

const PREV_WEEKS = ['2026-11-09', '2026-11-16', '2026-11-23'];
const TARGET_WEEK = '2026-11-30'; // Monday

function makeMember(overrides) {
  return {
    memberId: 'm1',
    displayName: 'Alice',
    participatesInChores: true,
    targetWeekActiveDays: 7,
    targetWeekShareWeight: 1,
    hasSubmittedAvailability: true,
    availabilityBlocks: [],
    exceptions: [],
    previousWeeks: PREV_WEEKS.map((w) => ({
      weekStartDate: w,
      activeDays: 7,
      shareWeight: 1,
      completedPoints: 0,
    })),
    ...overrides,
  };
}

test('manager-only Homeowner (Admin) is excluded from chores and fairness targets, while opt-in Admin is included', () => {
  const adminManager = makeMember({
    memberId: 'admin',
    displayName: 'Landlord',
    participatesInChores: false,
  });
  const alice = makeMember({ memberId: 'alice', displayName: 'Alice' });
  const bob = makeMember({ memberId: 'bob', displayName: 'Bob' });

  const chores = [
    {
      choreId: 'trash',
      title: 'Take Out Trash',
      effortPoints: 1,
      estimatedMinutes: 15,
      recurrenceType: 'DAILY',
      weekdays: [1, 2, 3, 4],
      dueWindowStart: 480,
      dueWindowEnd: 1320,
      assignmentMode: 'ADAPTIVE',
    },
  ];

  const plan = generateWeeklyPlan({
    weekStartDate: TARGET_WEEK,
    previousWeekStartDates: PREV_WEEKS,
    members: [adminManager, alice, bob],
    chores,
  });

  assert.equal(plan.assignments.length, 4);
  assert.ok(plan.assignments.every((a) => a.assignedMemberId !== 'admin'));
  const adminFairness = plan.fairness.find((f) => f.memberId === 'admin');
  assert.equal(adminFairness?.fourWeekTarget, 0);
  assert.equal(adminFairness?.plannedWeekPoints, 0);

  // Now toggle admin to participate
  const optInPlan = generateWeeklyPlan({
    weekStartDate: TARGET_WEEK,
    previousWeekStartDates: PREV_WEEKS,
    members: [{ ...adminManager, participatesInChores: true }, alice, bob],
    chores,
  });
  assert.ok(optInPlan.assignments.some((a) => a.assignedMemberId === 'admin'));
});

test('7:3 mid-week join proration and zero-backlog guarantee for new renter', () => {
  const alice = makeMember({
    memberId: 'alice',
    displayName: 'Alice',
    previousWeeks: [
      { weekStartDate: '2026-11-09', activeDays: 7, shareWeight: 1, completedPoints: 10 },
      { weekStartDate: '2026-11-16', activeDays: 7, shareWeight: 1, completedPoints: 10 },
      { weekStartDate: '2026-11-23', activeDays: 7, shareWeight: 1, completedPoints: 7 },
    ],
  });
  const bob = makeMember({
    memberId: 'bob',
    displayName: 'Bob',
    previousWeeks: [
      { weekStartDate: '2026-11-09', activeDays: 0, shareWeight: 1, completedPoints: 0 },
      { weekStartDate: '2026-11-16', activeDays: 0, shareWeight: 1, completedPoints: 0 },
      { weekStartDate: '2026-11-23', activeDays: 3, shareWeight: 1, completedPoints: 3 },
    ],
  });

  const fairness = calculateRollingFairness(
    [alice, bob],
    PREV_WEEKS,
    { alice: 5, bob: 5 },
    10,
  );

  const fAlice = fairness.find((f) => f.memberId === 'alice');
  const fBob = fairness.find((f) => f.memberId === 'bob');

  // Week 1: Alice 10/10, Bob 0; Week 2: Alice 10/10, Bob 0; Week 3: 7:3 of 10 -> Alice 7, Bob 3; Target week: 5 each
  assert.equal(fAlice?.fourWeekTarget, 32);
  assert.equal(fAlice?.fairnessDelta, 0);
  assert.equal(fBob?.fourWeekTarget, 8);
  assert.equal(fBob?.fairnessDelta, 0);
});

test('4-week rolling window spanning Agreement v1 (1:1) and Agreement v2 (2:1 reduction) preserves past rules', () => {
  const alice = makeMember({
    memberId: 'alice',
    displayName: 'Alice',
    targetWeekShareWeight: 1.0,
    previousWeeks: [
      { weekStartDate: '2026-11-09', activeDays: 7, shareWeight: 1.0, completedPoints: 7 },
      { weekStartDate: '2026-11-16', activeDays: 7, shareWeight: 1.0, completedPoints: 7 },
      { weekStartDate: '2026-11-23', activeDays: 7, shareWeight: 1.0, completedPoints: 8 },
    ],
  });
  const bob = makeMember({
    memberId: 'bob',
    displayName: 'Bob',
    targetWeekShareWeight: 0.5,
    previousWeeks: [
      { weekStartDate: '2026-11-09', activeDays: 7, shareWeight: 1.0, completedPoints: 5 },
      { weekStartDate: '2026-11-16', activeDays: 7, shareWeight: 1.0, completedPoints: 5 },
      { weekStartDate: '2026-11-23', activeDays: 7, shareWeight: 0.5, completedPoints: 4 },
    ],
  });

  const fairness = calculateRollingFairness(
    [alice, bob],
    PREV_WEEKS,
    { alice: 6, bob: 6 },
    12,
  );
  const fAlice = fairness.find((f) => f.memberId === 'alice');
  const fBob = fairness.find((f) => f.memberId === 'bob');

  // Alice target = 6 + 6 + 8 + 8 = 28; actual+planned = 22 + 6 = 28 -> delta 0
  // Bob target = 6 + 6 + 4 + 4 = 20; actual+planned = 14 + 6 = 20 -> delta 0
  assert.equal(fAlice?.fourWeekTarget, 28);
  assert.equal(fAlice?.fairnessDelta, 0);
  assert.equal(fBob?.fourWeekTarget, 20);
  assert.equal(fBob?.fairnessDelta, 0);
});

test('Busy/Away exceptions (Exam Week / Going Home) route chores to available roommate or surface honest conflict', () => {
  const alice = makeMember({
    memberId: 'alice',
    displayName: 'Alice',
    exceptions: [
      {
        startDate: '2026-11-30',
        endDate: '2026-12-04',
        reasonType: 'EXAM_WEEK',
        availabilityOverride: 'UNAVAILABLE',
      },
    ],
  });
  const bob = makeMember({
    memberId: 'bob',
    displayName: 'Bob',
    exceptions: [
      {
        startDate: '2026-12-05',
        endDate: '2026-12-06',
        reasonType: 'GOING_HOME',
        availabilityOverride: 'UNAVAILABLE',
      },
    ],
  });

  const chores = [
    {
      choreId: 'mon-trash',
      title: 'Monday Trash',
      effortPoints: 1,
      estimatedMinutes: 15,
      recurrenceType: 'WEEKLY',
      weekdays: [1], // Monday 2026-11-30 (Alice has Exam Week)
      dueWindowStart: 480,
      dueWindowEnd: 1320,
      assignmentMode: 'ADAPTIVE',
    },
    {
      choreId: 'sat-bath',
      title: 'Saturday Bathroom',
      effortPoints: 3,
      estimatedMinutes: 60,
      recurrenceType: 'WEEKLY',
      weekdays: [6], // Saturday 2026-12-05 (Bob Going Home)
      dueWindowStart: 480,
      dueWindowEnd: 1320,
      assignmentMode: 'ADAPTIVE',
    },
  ];

  const plan = generateWeeklyPlan({
    weekStartDate: TARGET_WEEK,
    previousWeekStartDates: PREV_WEEKS,
    members: [alice, bob],
    chores,
  });

  const mon = plan.assignments.find((a) => a.choreId === 'mon-trash');
  const sat = plan.assignments.find((a) => a.choreId === 'sat-bath');
  assert.equal(mon?.assignedMemberId, 'bob');
  assert.equal(sat?.assignedMemberId, 'alice');
});

test('continuous slot packing prevents double-booking a member with a tight class gap', () => {
  // Alice only has 45 free minutes inside the 09:00-12:00 window (classes 09:00-11:15)
  const alice = makeMember({
    memberId: 'alice',
    displayName: 'Alice',
    availabilityBlocks: [
      { dayOfWeek: 1, startMinute: 0, endMinute: 675, blockType: 'BUSY' }, // busy until 11:15
      { dayOfWeek: 1, startMinute: 720, endMinute: 1440, blockType: 'BUSY' }, // busy from 12:00
    ],
  });
  // Bob is completely busy Monday
  const bob = makeMember({
    memberId: 'bob',
    displayName: 'Bob',
    availabilityBlocks: [
      { dayOfWeek: 1, startMinute: 0, endMinute: 1440, blockType: 'BUSY' },
    ],
  });

  const chores = [
    {
      choreId: 'c1',
      title: 'Sweep Floor',
      effortPoints: 2,
      estimatedMinutes: 30,
      recurrenceType: 'WEEKLY',
      weekdays: [1],
      dueWindowStart: 540, // 09:00
      dueWindowEnd: 720, // 12:00
      assignmentMode: 'ADAPTIVE',
    },
    {
      choreId: 'c2',
      title: 'Mop Kitchen',
      effortPoints: 2,
      estimatedMinutes: 30,
      recurrenceType: 'WEEKLY',
      weekdays: [1],
      dueWindowStart: 540,
      dueWindowEnd: 720,
      assignmentMode: 'ADAPTIVE',
    },
  ];

  const plan = generateWeeklyPlan({
    weekStartDate: TARGET_WEEK,
    previousWeekStartDates: PREV_WEEKS,
    members: [alice, bob],
    chores,
  });

  const proposed = plan.assignments.filter((a) => a.status === 'PROPOSED');
  const unresolved = plan.assignments.filter((a) => a.status === 'UNRESOLVED');
  assert.equal(proposed.length, 1);
  assert.equal(proposed[0].assignedMemberId, 'alice');
  assert.equal(unresolved.length, 1);
  assert.equal(unresolved[0].conflictCode, 'NO_AVAILABLE_MEMBER');
});

test('missing availability is UNKNOWN (never implicitly available) and rotating chores never silently skip turns', () => {
  const alice = makeMember({
    memberId: 'alice',
    displayName: 'Alice',
    hasSubmittedAvailability: false,
  });
  const bob = makeMember({
    memberId: 'bob',
    displayName: 'Bob',
    hasSubmittedAvailability: true,
  });

  assert.equal(resolveMemberFreeIntervalsForDate(alice, '2026-11-30', 1), null);

  const plan = generateWeeklyPlan({
    weekStartDate: TARGET_WEEK,
    previousWeekStartDates: PREV_WEEKS,
    members: [alice, bob],
    chores: [
      {
        choreId: 'bathroom',
        title: 'Clean Shared Bathroom',
        effortPoints: 3,
        estimatedMinutes: 60,
        recurrenceType: 'WEEKLY',
        weekdays: [1],
        dueWindowStart: 480,
        dueWindowEnd: 1320,
        assignmentMode: 'ROTATING',
        rotationOrder: ['alice', 'bob'],
        nextRotationIndex: 0,
      },
    ],
  });

  assert.equal(plan.assignments[0].status, 'UNRESOLVED');
  assert.equal(plan.assignments[0].conflictCode, 'UNKNOWN_AVAILABILITY');
  assert.equal(plan.updatedRotationCursors.bathroom, 0); // Cursor held, not silently skipped
  assert.ok(
    plan.assignments[0].suggestedAlternatives.some(
      (alt) => alt.type === 'ASSIGN_OTHER_MEMBER' && alt.memberId === 'bob',
    ),
  );
});
