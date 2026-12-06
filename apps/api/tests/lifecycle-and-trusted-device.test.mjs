import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { ConsoleEmailSender } from '../dist/lib/email.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';
import { InMemoryHouseholdRepository } from '../dist/repositories/household.repository.js';
import { InMemoryPlanRepository } from '../dist/repositories/plan.repository.js';
import { InMemoryScheduleRepository } from '../dist/repositories/schedule.repository.js';
import { PlanService } from '../dist/services/plan.service.js';

function extractOtpCode(emailSender) {
  const latest = emailSender.sent[emailSender.sent.length - 1];
  const match = latest?.text.match(/\b(\d{6})\b/);
  return match?.[1];
}

test('trusted-device login skips OTP on remembered device and rejects unknown devices', async () => {
  const env = loadEnv({ NODE_ENV: 'test' });
  const authRepository = new InMemoryAuthRepository();
  const emailSender = new ConsoleEmailSender();
  const app = createApp({ env, authRepository, emailSender });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. First login requires OTP and issues trustedDeviceToken when rememberDevice=true
    const reqRes = await fetch(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'returning@dorm.edu' }),
    });
    assert.equal(reqRes.status, 200);
    const reqJson = await reqRes.json();
    assert.equal(reqJson.expiresInSeconds, 180);

    const code = extractOtpCode(emailSender);
    const deviceId = 'dev-browser-a-123456';
    const verifyRes = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'returning@dorm.edu',
        code,
        rememberDevice: true,
        deviceId,
      }),
    });
    assert.equal(verifyRes.status, 200);
    const verified = await verifyRes.json();
    assert.ok(verified.trustedDeviceToken, 'Should return trustedDeviceToken');

    // 2. Logging out then signing back in on the SAME device skips OTP
    await fetch(`${baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: verified.refreshToken }),
    });

    const trustedRes = await fetch(`${baseUrl}/auth/trusted-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'returning@dorm.edu',
        deviceId,
        trustedDeviceToken: verified.trustedDeviceToken,
      }),
    });
    assert.equal(trustedRes.status, 200);
    const trustedJson = await trustedRes.json();
    assert.ok(trustedJson.accessToken);
    assert.equal(trustedJson.user.email, 'returning@dorm.edu');

    // 3. Another device (different deviceId) is rejected and must use OTP
    const otherDeviceRes = await fetch(`${baseUrl}/auth/trusted-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'returning@dorm.edu',
        deviceId: 'dev-other-phone-999999',
        trustedDeviceToken: verified.trustedDeviceToken,
      }),
    });
    assert.equal(otherDeviceRes.status, 401);
  } finally {
    await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

test('30-day monthly check-in notifies homeowner once and weekly rollover flags unfinished chores & auto-generates next week', async () => {
  const householdRepo = new InMemoryHouseholdRepository();
  const planRepo = new InMemoryPlanRepository();
  const scheduleRepo = new InMemoryScheduleRepository();
  const planService = new PlanService(planRepo, householdRepo, scheduleRepo);

  const created = await householdRepo.createHouseholdWithAdmin({
    userId: 'owner-1',
    name: 'Unit D1',
    description: null,
    icon: null,
    timezone: 'Asia/Manila',
    weekStartDay: 1,
    adminParticipatesInChores: false,
    initialInviteCode: 'UNITD1AA',
    initialChores: [
      {
        title: 'Take Out Trash & Recycling',
        description: 'Empty bins',
        presetKey: 'take-out-trash',
        effortPoints: 1,
        estimatedMinutes: 15,
        recurrenceType: 'DAILY',
        weekdays: [0, 2, 4],
        dueWindowStart: 480,
        dueWindowEnd: 1320,
        assignmentMode: 'ADAPTIVE',
      },
      {
        title: 'Clean Shared Bathroom',
        description: 'Scrub bathroom',
        presetKey: 'clean-shared-bathroom',
        effortPoints: 3,
        estimatedMinutes: 45,
        recurrenceType: 'WEEKLY',
        weekdays: [5],
        dueWindowStart: 480,
        dueWindowEnd: 1320,
        assignmentMode: 'ADAPTIVE',
      },
    ],
  });

  const hid = created.household.id;
  await householdRepo.createActiveMembershipAtomically(hid, 'tenant-1', 10);

  // 1. Monthly check-in does NOT fire on day 10
  const day10 = new Date(created.household.createdAt.getTime() + 10 * 24 * 60 * 60 * 1000);
  assert.equal(await planService.checkMonthlyInspectionDue(hid, day10), false);

  // 2. Fires once on day 31, and does NOT duplicate on day 32
  const day31 = new Date(created.household.createdAt.getTime() + 31 * 24 * 60 * 60 * 1000);
  assert.equal(await planService.checkMonthlyInspectionDue(hid, day31), true);
  assert.equal(await planService.checkMonthlyInspectionDue(hid, new Date(day31.getTime() + 86400000)), false);

  const ownerNotifs = await householdRepo.listNotifications('owner-1');
  const monthlyNotifs = ownerNotifs.filter((n) => n.type === 'MONTHLY_CHECKIN');
  assert.equal(monthlyNotifs.length, 1);

  // 3. Generate a weekly plan, leave chores unfinished, advance 8 days -> auto rollover
  const initialPlan = await planService.generatePlan('owner-1', hid, {
    weekStartDate: '2026-12-01',
  });
  assert.ok(initialPlan.assignments.length >= 2);

  const eightDaysLater = new Date(initialPlan.plan.createdAt.getTime() + 8 * 24 * 60 * 60 * 1000);
  const rollover = await planService.ensureWeeklyRollover(hid, eightDaysLater);
  assert.equal(rollover.rolledOver, true);
  assert.equal(rollover.missedCount, initialPlan.assignments.length);
  assert.ok(rollover.newPlanId && rollover.newPlanId !== initialPlan.plan.id);

  // Old plan is EXPIRED and its unfinished assignments are flagged OVERDUE
  const oldPlan = await planRepo.findPlanById(initialPlan.plan.id);
  assert.equal(oldPlan?.status, 'EXPIRED');
  const oldAssignments = await planRepo.listPlanAssignments(initialPlan.plan.id);
  assert.ok(oldAssignments.every((a) => a.status === 'OVERDUE'));

  // getLatestPlan returns the newly auto-generated plan + previousWeekMissed list
  const latest = await planService.getLatestPlan('tenant-1', hid);
  assert.equal(latest.plan?.id, rollover.newPlanId);
  assert.equal(latest.previousWeekMissed.length, initialPlan.assignments.length);
});

test('OTP-verified email change updates user email and rejects duplicates', async () => {
  const env = loadEnv({ NODE_ENV: 'test' });
  const authRepository = new InMemoryAuthRepository();
  const emailSender = new ConsoleEmailSender();
  const app = createApp({ env, authRepository, emailSender });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    // Sign in as user A
    await fetch(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'old.gmail@gmail.com' }),
    });
    const loginCode = extractOtpCode(emailSender);
    const verifyRes = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'old.gmail@gmail.com', code: loginCode }),
    });
    const { accessToken } = await verifyRes.json();

    // Same email rejected
    const sameRes = await fetch(`${baseUrl}/me/email/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ email: 'old.gmail@gmail.com' }),
    });
    assert.equal(sameRes.status, 400);

    // Request OTP for new email
    const changeReqRes = await fetch(`${baseUrl}/me/email/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ email: 'new.gmail@gmail.com' }),
    });
    assert.equal(changeReqRes.status, 200);
    const changeCode = extractOtpCode(emailSender);

    // Confirm email change
    const confirmRes = await fetch(`${baseUrl}/me/email/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ email: 'new.gmail@gmail.com', code: changeCode }),
    });
    assert.equal(confirmRes.status, 200);
    const { user } = await confirmRes.json();
    assert.equal(user.email, 'new.gmail@gmail.com');
  } finally {
    await new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  }
});

test('multi-photo chore completion accepts up to 3 photos and rejects 4', async () => {
  const householdRepo = new InMemoryHouseholdRepository();
  const planRepo = new InMemoryPlanRepository();
  const scheduleRepo = new InMemoryScheduleRepository();
  const planService = new PlanService(planRepo, householdRepo, scheduleRepo);

  const created = await householdRepo.createHouseholdWithAdmin({
    userId: 'owner-multi',
    name: 'Unit Multi',
    description: null,
    icon: null,
    timezone: 'Asia/Manila',
    weekStartDay: 1,
    adminParticipatesInChores: false,
    initialInviteCode: 'MULTI123',
    initialChores: [
      {
        title: 'Clean Shared Bathroom',
        description: 'Scrub bathroom',
        presetKey: 'clean-shared-bathroom',
        effortPoints: 3,
        estimatedMinutes: 45,
        recurrenceType: 'WEEKLY',
        weekdays: [5],
        dueWindowStart: 480,
        dueWindowEnd: 1320,
        assignmentMode: 'ADAPTIVE',
      },
    ],
  });

  const hid = created.household.id;
  const member1 = await householdRepo.createActiveMembershipAtomically(hid, 'tenant-multi', 10);
  const member2 = await householdRepo.createActiveMembershipAtomically(hid, 'tenant-multi-2', 10);
  const freeWeek = [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startMinute: 480,
    endMinute: 1320,
    blockType: 'FREE',
    privateLabel: 'Free',
    source: 'MANUAL',
  }));
  await scheduleRepo.replaceMemberBlocks('tenant-multi', hid, freeWeek);
  await scheduleRepo.replaceMemberBlocks('tenant-multi-2', hid, freeWeek);
  const generated = await planService.generatePlan('owner-multi', hid, {
    weekStartDate: '2026-12-06',
  });
  await planService.approvePlan('tenant-multi', hid, generated.plan.id, { decision: 'APPROVED' });
  await planService.approvePlan('tenant-multi-2', hid, generated.plan.id, { decision: 'APPROVED' });
  const firstAsg = generated.assignments[0];
  const assignmentId = firstAsg.id;
  const assigneeUserId =
    firstAsg.assignedMemberId === member1.id ? 'tenant-multi' : member2.userId;

  // 4 photos rejected by Zod max(3)
  await assert.rejects(() =>
    planService.completeAssignment(assigneeUserId, assignmentId, {
      proofPhotoUrls: [
        'https://example.com/1.jpg',
        'https://example.com/2.jpg',
        'https://example.com/3.jpg',
        'https://example.com/4.jpg',
      ],
    }),
  );

  // 3 photos succeed and round-trip cleanly in latest plan & owner overview
  await planService.completeAssignment(assigneeUserId, assignmentId, {
    proofPhotoUrls: [
      'https://example.com/1.jpg',
      'https://example.com/2.jpg',
      'https://example.com/3.jpg',
    ],
  });

  const latest = await planService.getLatestPlan('tenant-multi', hid);
  assert.deepEqual(latest.assignments[0].proofPhotoUrls, [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
  ]);
  const overview = await planService.getManagedHouseholdsOverview('owner-multi');
  assert.deepEqual(overview.evidences[0].proofPhotoUrls, [
    'https://example.com/1.jpg',
    'https://example.com/2.jpg',
    'https://example.com/3.jpg',
  ]);
});
