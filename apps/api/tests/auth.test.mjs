import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { ConsoleEmailSender } from '../dist/lib/email.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';

async function startTestServer() {
  const env = loadEnv({ NODE_ENV: 'test' });
  const authRepository = new InMemoryAuthRepository();
  const emailSender = new ConsoleEmailSender();
  const app = createApp({ env, authRepository, emailSender });

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    emailSender,
    close: () => new Promise((resolve, reject) => server.close((e) => (e ? reject(e) : resolve()))),
  };
}

function extractOtpCode(emailSender) {
  const latest = emailSender.sent[emailSender.sent.length - 1];
  const match = latest?.text.match(/\b(\d{6})\b/);
  return match?.[1];
}

test('GET /health and GET /chore-presets respond with expected payloads', async () => {
  const srv = await startTestServer();
  try {
    const healthRes = await fetch(`${srv.baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    const presetsRes = await fetch(`${srv.baseUrl}/chore-presets`);
    assert.equal(presetsRes.status, 200);
    const { presets } = await presetsRes.json();
    assert.ok(Array.isArray(presets) && presets.length >= 6);
  } finally {
    await srv.close();
  }
});

test('full OTP auth lifecycle: request -> reject wrong code -> verify -> /me -> update profile -> refresh -> logout', async () => {
  const srv = await startTestServer();
  try {
    // 1. Request OTP
    const reqRes = await fetch(`${srv.baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'Student@Dorm.edu' }),
    });
    assert.equal(reqRes.status, 200);
    const code = extractOtpCode(srv.emailSender);
    assert.match(code ?? '', /^\d{6}$/);

    // 2. Wrong OTP fails
    const badRes = await fetch(`${srv.baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@dorm.edu', code: code === '000000' ? '111111' : '000000' }),
    });
    assert.equal(badRes.status, 400);

    // 3. Valid OTP succeeds
    const verifyRes = await fetch(`${srv.baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@dorm.edu', code }),
    });
    assert.equal(verifyRes.status, 200);
    const verified = await verifyRes.json();
    assert.ok(verified.accessToken);
    assert.ok(verified.refreshToken);
    assert.equal(verified.user.email, 'student@dorm.edu');
    assert.equal(verified.user.profileCompleted, false);

    // 4. Single-use OTP replay is rejected
    const replayRes = await fetch(`${srv.baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@dorm.edu', code }),
    });
    assert.equal(replayRes.status, 400);

    // 5. GET /me requires auth and returns user
    const unauthMe = await fetch(`${srv.baseUrl}/me`);
    assert.equal(unauthMe.status, 401);

    const meRes = await fetch(`${srv.baseUrl}/me`, {
      headers: { Authorization: `Bearer ${verified.accessToken}` },
    });
    assert.equal(meRes.status, 200);

    // 6. PATCH /me updates profile
    const patchRes = await fetch(`${srv.baseUrl}/me`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verified.accessToken}`,
      },
      body: JSON.stringify({
        displayName: 'Alex Rivera',
        avatarId: 'male-01',
        avatarBg: '#BCE8D4',
      }),
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.user.displayName, 'Alex Rivera');
    assert.equal(patched.user.profileCompleted, true);

    // 7. Refresh rotates refresh token and revokes old one
    const refreshRes = await fetch(`${srv.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: verified.refreshToken }),
    });
    assert.equal(refreshRes.status, 200);
    const refreshed = await refreshRes.json();
    assert.notEqual(refreshed.refreshToken, verified.refreshToken);

    // 8. Logout revokes active refresh token
    const logoutRes = await fetch(`${srv.baseUrl}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshed.refreshToken }),
    });
    assert.equal(logoutRes.status, 204);

    // 9. Using logged-out refresh token is rejected
    const afterLogoutRes = await fetch(`${srv.baseUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refreshed.refreshToken }),
    });
    assert.equal(afterLogoutRes.status, 401);
  } finally {
    await srv.close();
  }
});
