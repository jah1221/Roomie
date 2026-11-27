import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AiScheduleExtractionPreviewSchema,
  CompleteAssignmentSchema,
  CreateChoreSchema,
  CreateHouseholdSchema,
  CreateScheduleExceptionSchema,
  HOUSEHOLD_LIMITS,
  SHARED_CLEANING_PRESETS,
  getSharedCleaningPreset,
  toPublicAvailabilitySummary,
  toPublicExceptionSummary,
} from '../dist/index.js';

test('shared cleaning presets cover daily & weekly shared house cleaning and exclude personal laundry', () => {
  assert.ok(SHARED_CLEANING_PRESETS.length >= 6);
  const daily = SHARED_CLEANING_PRESETS.filter((p) => p.recurrenceType === 'DAILY');
  const weekly = SHARED_CLEANING_PRESETS.filter((p) => p.recurrenceType === 'WEEKLY');
  assert.ok(daily.length >= 2);
  assert.ok(weekly.length >= 2);
  for (const preset of SHARED_CLEANING_PRESETS) {
    assert.doesNotMatch(preset.title.toLowerCase(), /laundry/);
  }
  assert.equal(getSharedCleaningPreset('clean-shared-bathroom')?.effortPoints, 3);
});

test('household creation defaults admin to manager-only (participatesInChores = false)', () => {
  const parsed = CreateHouseholdSchema.parse({ name: 'Maple Dorm 3B' });
  assert.equal(parsed.adminParticipatesInChores, false);
  assert.equal(parsed.timezone, 'Asia/Manila');
  assert.equal(HOUSEHOLD_LIMITS.MAX_ACTIVE_MEMBERS, 10);
});

test('chore schema enforces valid due window and required fields for ONCE / FIXED chores', () => {
  const valid = CreateChoreSchema.parse({
    title: 'Take Out Trash',
    recurrenceType: 'DAILY',
    effortLevel: 'LIGHT',
  });
  assert.equal(valid.assignmentMode, 'ADAPTIVE');

  assert.throws(() =>
    CreateChoreSchema.parse({
      title: 'Bad Window',
      recurrenceType: 'DAILY',
      dueWindowStart: 1000,
      dueWindowEnd: 900,
    }),
  );

  assert.throws(() =>
    CreateChoreSchema.parse({
      title: 'Missing Fixed Member',
      recurrenceType: 'WEEKLY',
      assignmentMode: 'FIXED',
    }),
  );
});

test('privacy helpers strip class names and personal notes before sharing with roommates', () => {
  const publicBlocks = toPublicAvailabilitySummary([
    {
      dayOfWeek: 1,
      startMinute: 540,
      endMinute: 660,
      blockType: 'BUSY',
      privateLabel: 'CS 101 Data Structures',
    },
  ]);
  assert.equal('privateLabel' in publicBlocks[0], false);
  assert.deepEqual(publicBlocks[0], {
    dayOfWeek: 1,
    startMinute: 540,
    endMinute: 660,
    blockType: 'BUSY',
  });

  const publicExceptions = toPublicExceptionSummary([
    {
      startDate: '2026-12-07',
      endDate: '2026-12-11',
      reasonType: 'EXAM_WEEK',
      privateNote: 'Organic Chemistry finals',
      availabilityOverride: 'UNAVAILABLE',
    },
  ]);
  assert.equal('privateNote' in publicExceptions[0], false);
  assert.equal('reasonType' in publicExceptions[0], false);
});

test('AI extraction preview, Busy/Away exception, and optional photo proof schemas validate cleanly', () => {
  const preview = AiScheduleExtractionPreviewSchema.parse({
    blocks: [
      { dayOfWeek: 1, startMinute: 480, endMinute: 600, privateLabel: 'Math 101', confidence: 0.92 },
    ],
  });
  assert.equal(preview.blocks.length, 1);

  const exception = CreateScheduleExceptionSchema.parse({
    startDate: '2026-12-14',
    endDate: '2026-12-18',
    reasonType: 'GOING_HOME',
    privateNote: 'Visiting family for holidays',
  });
  assert.equal(exception.availabilityOverride, 'UNAVAILABLE');

  const withoutPhoto = CompleteAssignmentSchema.parse({});
  assert.equal(withoutPhoto.proofPhotoUrl, undefined);

  const withPhoto = CompleteAssignmentSchema.parse({
    proofPhotoUrl: 'https://storage.example.com/proofs/abc123.jpg',
    note: 'Mopped and took trash out',
  });
  assert.equal(withPhoto.proofPhotoUrl, 'https://storage.example.com/proofs/abc123.jpg');
});
