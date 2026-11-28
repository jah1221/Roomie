import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { ConsoleEmailSender } from '../dist/lib/email.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';
import { InMemoryHouseholdRepository } from '../dist/repositories/household.repository.js';
import { InMemoryPlanRepository } from '../dist/repositories/plan.repository.js';
import { InMemoryScheduleRepository } from '../dist/repositories/schedule.repository.js';

async function startTestServer() {
  const env = loadEnv({ NODE_ENV: 'test' });
  const emailSender = new ConsoleEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    householdRepository: new InMemoryHouseholdRepository(),
    scheduleRepository: new InMemoryScheduleRepository(),
    planRepository: new InMemoryPlanRepository(),
    emailSender,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function signIn(email) {
    await fetch(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const code = emailSender.sent[emailSender.sent.length - 1].text.match(/\b(\d{6})\b/)[1];
    const res = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    });
    return res.json();
  }

  return {
    baseUrl,
    signIn,
    close: () => new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

test('end-to-end dorm workflow: generate plan -> reminders -> unanimous approval -> consent-based reassignment -> complete with optional photo proof -> fairness update', async () => {
  const srv = await startTestServer();
  try {
    const admin = await srv.signIn('landlord-m5@dorm.edu');
    const renter1 = await srv.signIn('maya@dorm.edu');
    const renter2 = await srv.signIn('liam@dorm.edu');

    // 1. Homeowner creates dorm (manager-only) with presets
    const created = await (
      await fetch(`${srv.baseUrl}/households`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${admin.accessToken}`,
        },
        body: JSON.stringify({
          name: 'Cedar Dorm 4A',
          presetKeys: ['take-out-trash', 'clean-shared-bathroom'],
        }),
      })
    ).json();
    const householdId = created.household.id;

    // 2. Renter 1 & Renter 2 join immediately via invite code
    const j1 = await (
      await fetch(`${srv.baseUrl}/households/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
        body: JSON.stringify({ inviteCode: created.invite.code }),
      })
    ).json();
    const j2 = await (
      await fetch(`${srv.baseUrl}/households/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter2.accessToken}` },
        body: JSON.stringify({ inviteCode: created.invite.code }),
      })
    ).json();

    // 3. Both renters submit class schedules
    await fetch(`${srv.baseUrl}/households/${householdId}/schedules/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
      body: JSON.stringify({
        blocks: [{ dayOfWeek: 1, startMinute: 540, endMinute: 660, blockType: 'BUSY', privateLabel: 'CS101' }],
      }),
    });
    await fetch(`${srv.baseUrl}/households/${householdId}/schedules/me`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter2.accessToken}` },
      body: JSON.stringify({
        blocks: [{ dayOfWeek: 2, startMinute: 540, endMinute: 660, blockType: 'BUSY', privateLabel: 'ENG102' }],
      }),
    });

    // 4. Generate weekly plan
    const genRes = await fetch(`${srv.baseUrl}/households/${householdId}/plans/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.accessToken}` },
      body: JSON.stringify({ weekStartDate: '2026-11-30' }),
    });
    assert.equal(genRes.status, 201);
    const generated = await genRes.json();
    assert.equal(generated.plan.status, 'PENDING_APPROVAL');
    assert.ok(generated.assignments.every((a) => a.assignedMemberId !== created.adminMember.id));

    // 5. Renter 1 approves -> still PENDING_APPROVAL; send reminder -> reminds only Renter 2
    const app1 = await (
      await fetch(`${srv.baseUrl}/households/${householdId}/plans/${generated.plan.id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${renter1.accessToken}` },
      })
    ).json();
    assert.equal(app1.allApproved, false);
    assert.equal(app1.plan.status, 'PENDING_APPROVAL');

    const rem = await (
      await fetch(`${srv.baseUrl}/households/${householdId}/plans/${generated.plan.id}/remind`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${admin.accessToken}` },
      })
    ).json();
    assert.deepEqual(rem.remindedUserIds, [renter2.user.id]);

    // 6. Renter 2 approves -> plan becomes ACTIVE
    const app2 = await (
      await fetch(`${srv.baseUrl}/households/${householdId}/plans/${generated.plan.id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${renter2.accessToken}` },
      })
    ).json();
    assert.equal(app2.allApproved, true);
    assert.equal(app2.plan.status, 'ACTIVE');

    // 7. Consent-based reassignment: Renter 2 requests reassignment to Renter 1
    const r2Assignment = generated.assignments.find((a) => a.assignedMemberId === j2.membership.id);
    assert.ok(r2Assignment);

    const crRes = await fetch(`${srv.baseUrl}/assignments/${r2Assignment.id}/change-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter2.accessToken}` },
      body: JSON.stringify({
        type: 'REASSIGN',
        targetMemberId: j1.membership.id,
        reason: 'Going home to family this weekend',
      }),
    });
    assert.equal(crRes.status, 201);
    const { changeRequest } = await crRes.json();

    // Non-target (Renter 2) CANNOT self-approve reassignment
    const selfApprove = await fetch(`${srv.baseUrl}/change-requests/${changeRequest.id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter2.accessToken}` },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(selfApprove.status, 403);

    // Target (Renter 1) approves -> assignment moves to Renter 1
    const targetApprove = await fetch(`${srv.baseUrl}/change-requests/${changeRequest.id}/respond`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
      body: JSON.stringify({ decision: 'APPROVED' }),
    });
    assert.equal(targetApprove.status, 200);
    const approvedChange = await targetApprove.json();
    assert.equal(approvedChange.assignment.assignedMemberId, j1.membership.id);

    // 8. Renter 1 uploads a proof photo and marks chore done with optional photo proof
    const uploadRes = await fetch(`${srv.baseUrl}/uploads/proof-photo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
      body: JSON.stringify({
        mimeType: 'image/png',
        base64Data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      }),
    });
    assert.equal(uploadRes.status, 201);
    const uploadedPhoto = await uploadRes.json();
    assert.match(uploadedPhoto.url, /\/uploads\/proof-.*\.png$/);

    const compRes = await fetch(`${srv.baseUrl}/assignments/${r2Assignment.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
      body: JSON.stringify({
        proofPhotoUrl: uploadedPhoto.url,
        note: 'All spotless!',
      }),
    });
    assert.equal(compRes.status, 200);
    const completed = await compRes.json();
    assert.equal(completed.assignment.status, 'COMPLETED');
    assert.equal(completed.completion.proofPhotoUrl, uploadedPhoto.url);

    // Duplicate completion is rejected
    const dupRes = await fetch(`${srv.baseUrl}/assignments/${r2Assignment.id}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${renter1.accessToken}` },
      body: JSON.stringify({}),
    });
    assert.equal(dupRes.status, 409);

    // 9. Fairness summary reflects Renter 1's completed points
    const fairnessRes = await fetch(
      `${srv.baseUrl}/households/${householdId}/fairness?weekStartDate=2026-11-30`,
      { headers: { Authorization: `Bearer ${admin.accessToken}` } },
    );
    assert.equal(fairnessRes.status, 200);
    const fairnessData = await fairnessRes.json();
    const r1Fairness = fairnessData.fairness.find((f) => f.memberId === j1.membership.id);
    assert.equal(r1Fairness.plannedWeekPoints, r2Assignment.effortPointsSnapshot);

    // 10. Homeowner can create a 2nd dorm unit and monitor both + photo evidences via /households/managed
    const secondDormRes = await fetch(`${srv.baseUrl}/households`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${admin.accessToken}` },
      body: JSON.stringify({ name: 'Cedar Dorm 4B', presetKeys: ['take-out-trash'] }),
    });
    assert.equal(secondDormRes.status, 201);

    const managedRes = await fetch(`${srv.baseUrl}/households/managed`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
    });
    assert.equal(managedRes.status, 200);
    const managed = await managedRes.json();
    assert.equal(managed.units.length, 2);
    assert.equal(managed.evidences.length, 1);
    assert.equal(managed.evidences[0].proofPhotoUrl, uploadedPhoto.url);
  } finally {
    await srv.close();
  }
});
