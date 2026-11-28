import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';

function createCapturingEmailSender() {
  const codes = new Map();
  return {
    codes,
    async send(msg) {
      const match = msg.text.match(/\b(\d{6})\b/);
      if (match) codes.set(msg.to.toLowerCase(), match[1]);
    },
  };
}

async function startServer(app) {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return { server, baseUrl: `http://127.0.0.1:${port}` };
}

async function api(baseUrl, method, urlPath, token, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}

async function signInUser(baseUrl, emailSender, email, displayName) {
  const reqRes = await api(baseUrl, 'POST', '/auth/request-otp', null, { email });
  assert.equal(reqRes.status, 200);
  const code = emailSender.codes.get(email.toLowerCase());
  assert.ok(code);
  const verRes = await api(baseUrl, 'POST', '/auth/verify-otp', null, { email, code });
  assert.equal(verRes.status, 200);
  await api(baseUrl, 'PATCH', '/me', verRes.json.accessToken, { displayName });
  return verRes.json.accessToken;
}

test('homeowner can remove a tenant, block self/tenant removal, send in-app reminders, and mark-all-read works', async () => {
  const env = loadEnv({ NODE_ENV: 'test', EMAIL_PROVIDER: 'console' });
  const emailSender = createCapturingEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    emailSender,
  });
  const { server, baseUrl } = await startServer(app);

  try {
    const ownerToken = await signInUser(baseUrl, emailSender, 'owner-rem@dorm.edu', 'Homeowner');
    const t1Token = await signInUser(baseUrl, emailSender, 't1-rem@dorm.edu', 'Tenant One');
    const t2Token = await signInUser(baseUrl, emailSender, 't2-rem@dorm.edu', 'Tenant Two');

    const created = await api(baseUrl, 'POST', '/households', ownerToken, {
      name: 'Dorm Unit B2',
      adminParticipatesInChores: false,
      presetKeys: ['take-out-trash', 'kitchen-sink-counters'],
    });
    assert.equal(created.status, 201);
    const householdId = created.json.household.id;
    const ownerMemberId = created.json.adminMember.id;
    const inviteCode = created.json.invite.code;

    const j1 = await api(baseUrl, 'POST', '/households/join', t1Token, { inviteCode });
    const j2 = await api(baseUrl, 'POST', '/households/join', t2Token, { inviteCode });
    assert.equal(j1.status, 201);
    assert.equal(j2.status, 201);
    const t1MemberId = j1.json.membership.id;

    // Submit schedules so assignments are cleanly assigned to tenants
    await api(baseUrl, 'PUT', `/households/${householdId}/schedules/me`, t1Token, {
      blocks: [{ dayOfWeek: 1, startMinute: 540, endMinute: 600, source: 'MANUAL' }],
    });
    await api(baseUrl, 'PUT', `/households/${householdId}/schedules/me`, t2Token, {
      blocks: [{ dayOfWeek: 2, startMinute: 540, endMinute: 600, source: 'MANUAL' }],
    });

    // Generate + unanimously approve weekly plan so tenants have active chores
    const weekStartDate = new Date().toISOString().slice(0, 10);
    const gen = await api(baseUrl, 'POST', `/households/${householdId}/plans/generate`, ownerToken, {
      weekStartDate,
    });
    assert.equal(gen.status, 201);
    const planId = gen.json.plan.id;

    await api(baseUrl, 'POST', `/households/${householdId}/plans/${planId}/approve`, t1Token);
    const ap2 = await api(
      baseUrl,
      'POST',
      `/households/${householdId}/plans/${planId}/approve`,
      t2Token,
    );
    assert.equal(ap2.json.plan.status, 'ACTIVE');

    // Tenant cannot send chore reminders
    const tenantRemind = await api(
      baseUrl,
      'POST',
      `/households/${householdId}/reminders/send`,
      t1Token,
    );
    assert.equal(tenantRemind.status, 403);

    // Homeowner sends in-app chore reminders to tenants with pending chores
    const remind = await api(
      baseUrl,
      'POST',
      `/households/${householdId}/reminders/send`,
      ownerToken,
    );
    assert.equal(remind.status, 200);
    assert.ok(remind.json.notifiedCount >= 1);
    assert.equal(remind.json.reason, 'CHORE_REMINDER');

    // Tenant 1 sees CHORE_REMINDER in GET /notifications and marks all read
    const t1Notifs = await api(baseUrl, 'GET', '/notifications', t1Token);
    assert.equal(t1Notifs.status, 200);
    assert.ok(t1Notifs.json.notifications.some((n) => n.type === 'CHORE_REMINDER' && !n.readAt));

    const readAll = await api(baseUrl, 'POST', '/notifications/read-all', t1Token);
    assert.equal(readAll.status, 200);
    assert.ok(readAll.json.updatedCount >= 1);

    const t1NotifsAfter = await api(baseUrl, 'GET', '/notifications', t1Token);
    assert.equal(
      t1NotifsAfter.json.notifications.filter((n) => !n.readAt).length,
      0,
    );

    // Tenant cannot remove another member
    const tenantRemove = await api(
      baseUrl,
      'DELETE',
      `/households/${householdId}/members/${j2.json.membership.id}`,
      t1Token,
    );
    assert.equal(tenantRemove.status, 403);

    // Homeowner cannot remove self via DELETE /members/:memberId
    const selfRemove = await api(
      baseUrl,
      'DELETE',
      `/households/${householdId}/members/${ownerMemberId}`,
      ownerToken,
    );
    assert.equal(selfRemove.status, 400);

    // Homeowner removes Tenant 1
    const removed = await api(
      baseUrl,
      'DELETE',
      `/households/${householdId}/members/${t1MemberId}`,
      ownerToken,
    );
    assert.equal(removed.status, 200);
    assert.equal(removed.json.departedMember.status, 'LEFT');

    // Removed tenant receives MEMBER_REMOVED in-app notification
    const t1AfterRemove = await api(baseUrl, 'GET', '/notifications', t1Token);
    assert.ok(
      t1AfterRemove.json.notifications.some((n) => n.type === 'MEMBER_REMOVED' && !n.readAt),
    );
  } finally {
    server.close();
  }
});
