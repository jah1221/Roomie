import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { ConsoleEmailSender } from '../dist/lib/email.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';
import { InMemoryHouseholdRepository } from '../dist/repositories/household.repository.js';

async function startTestServer() {
  const env = loadEnv({ NODE_ENV: 'test' });
  const emailSender = new ConsoleEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    householdRepository: new InMemoryHouseholdRepository(),
    emailSender,
  });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  async function signIn(email) {
    await fetch(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const latest = emailSender.sent[emailSender.sent.length - 1];
    const code = latest.text.match(/\b(\d{6})\b/)[1];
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

test('homeowner creates dorm with presets, tenant joins immediately with invite code (no approval needed), and departure notifies without admin approval', async () => {
  const srv = await startTestServer();
  try {
    const admin = await srv.signIn('landlord@dorm.edu');
    const renter1 = await srv.signIn('student1@dorm.edu');
    const renter2 = await srv.signIn('student2@dorm.edu');
    const outsider = await srv.signIn('outsider@dorm.edu');

    // 1. Homeowner creates household with presets (defaults to manager-only)
    const createRes = await fetch(`${srv.baseUrl}/households`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${admin.accessToken}`,
      },
      body: JSON.stringify({
        name: 'Pine Dorm 2F',
        presetKeys: ['take-out-trash', 'clean-shared-bathroom'],
      }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.adminMember.participatesInChores, false);
    assert.equal(created.chores.length, 2);
    const inviteCode = created.invite.code;
    const householdId = created.household.id;

    // Outsider without invite code cannot read private chores
    const forbiddenChores = await fetch(`${srv.baseUrl}/households/${householdId}/chores`, {
      headers: { Authorization: `Bearer ${outsider.accessToken}` },
    });
    assert.equal(forbiddenChores.status, 403);

    // 2. Renter 1 & Renter 2 join immediately with invite code -> ACTIVE right away
    const joinRes = await fetch(`${srv.baseUrl}/households/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${renter1.accessToken}`,
      },
      body: JSON.stringify({ inviteCode }),
    });
    assert.equal(joinRes.status, 201);
    const joined1 = await joinRes.json();
    assert.equal(joined1.membership.status, 'ACTIVE');

    // Renter 1 can read chores immediately
    const allowedChores = await fetch(`${srv.baseUrl}/households/${householdId}/chores`, {
      headers: { Authorization: `Bearer ${renter1.accessToken}` },
    });
    assert.equal(allowedChores.status, 200);

    const join2Res = await fetch(`${srv.baseUrl}/households/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${renter2.accessToken}`,
      },
      body: JSON.stringify({ inviteCode }),
    });
    assert.equal(join2Res.status, 201);

    // 3. Renter 2 leaves anytime without admin approval -> notifies Admin & Renter 1
    const leaveRes = await fetch(`${srv.baseUrl}/households/${householdId}/leave`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${renter2.accessToken}` },
    });
    assert.equal(leaveRes.status, 200);
    const leftData = await leaveRes.json();
    assert.equal(leftData.departedMember.status, 'LEFT');
    assert.equal(leftData.householdArchived, false);

    const adminNotifsRes = await fetch(`${srv.baseUrl}/notifications`, {
      headers: { Authorization: `Bearer ${admin.accessToken}` },
    });
    const { notifications: adminNotifs } = await adminNotifsRes.json();
    assert.ok(adminNotifs.some((n) => n.type === 'MEMBER_LEFT'));

    // 4. Admin leaves -> Renter 1 automatically succeeds as ADMIN
    const adminLeaveRes = await fetch(`${srv.baseUrl}/households/${householdId}/leave`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${admin.accessToken}` },
    });
    assert.equal(adminLeaveRes.status, 200);
    const adminLeft = await adminLeaveRes.json();
    assert.equal(adminLeft.newAdminMember.userId, renter1.user.id);
    assert.equal(adminLeft.newAdminMember.role, 'ADMIN');
  } finally {
    await srv.close();
  }
});

test('10-member active capacity limit is strictly enforced on instant invite join', async () => {
  const srv = await startTestServer();
  try {
    const admin = await srv.signIn('admin-cap@dorm.edu');
    const createRes = await fetch(`${srv.baseUrl}/households`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${admin.accessToken}`,
      },
      body: JSON.stringify({ name: 'Full Dorm' }),
    });
    const created = await createRes.json();
    const inviteCode = created.invite.code;

    // 9 renters join -> total 10 active members (including admin)
    for (let i = 1; i <= 9; i += 1) {
      const renter = await srv.signIn(`renter${i}@dorm.edu`);
      const jr = await fetch(`${srv.baseUrl}/households/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${renter.accessToken}`,
        },
        body: JSON.stringify({ inviteCode }),
      });
      assert.equal(jr.status, 201);
    }

    // 10th renter (11th total member) is rejected with 409 HOUSEHOLD_FULL
    const renter10 = await srv.signIn('renter10@dorm.edu');
    const fullRes = await fetch(`${srv.baseUrl}/households/join`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${renter10.accessToken}`,
      },
      body: JSON.stringify({ inviteCode }),
    });
    assert.equal(fullRes.status, 409);
    const fullErr = await fullRes.json();
    assert.equal(fullErr.error.code, 'HOUSEHOLD_FULL');
  } finally {
    await srv.close();
  }
});
