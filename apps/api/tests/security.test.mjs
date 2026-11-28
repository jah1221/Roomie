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

async function signInUser(baseUrl, emailSender, email, displayName) {
  const reqRes = await fetch(`${baseUrl}/auth/request-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  assert.equal(reqRes.status, 200);
  const code = emailSender.codes.get(email.toLowerCase());
  assert.ok(code, 'OTP code should be captured by test email sender');
  const verRes = await fetch(`${baseUrl}/auth/verify-otp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, code }),
  });
  assert.equal(verRes.status, 200);
  const verBody = await verRes.json();
  await fetch(`${baseUrl}/me`, {
    method: 'PATCH',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${verBody.accessToken}`,
    },
    body: JSON.stringify({ displayName }),
  });
  return verBody.accessToken;
}

test('production env rejects default dev JWT_SECRET and OTP_HMAC_SECRET', () => {
  assert.throws(
    () => loadEnv({ NODE_ENV: 'production' }),
    /JWT_SECRET must be set/,
  );
  assert.throws(
    () =>
      loadEnv({
        NODE_ENV: 'production',
        JWT_SECRET: 'a-strong-unique-production-jwt-secret-value',
      }),
    /OTP_HMAC_SECRET must be set/,
  );
  const ok = loadEnv({
    NODE_ENV: 'production',
    JWT_SECRET: 'a-strong-unique-production-jwt-secret-value',
    OTP_HMAC_SECRET: 'a-strong-unique-production-otp-hmac-secret',
  });
  assert.equal(ok.NODE_ENV, 'production');
});

test('proof-photo upload rejects spoofed non-image bytes and oversized (>5MB) files', async () => {
  const env = loadEnv({ NODE_ENV: 'test', EMAIL_PROVIDER: 'console' });
  const emailSender = createCapturingEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    emailSender,
  });
  const { server, baseUrl } = await startServer(app);
  try {
    const token = await signInUser(baseUrl, emailSender, 'uploader@dorm.edu', 'Uploader');

    // Spoofed HTML disguised as JPEG
    const spoofRes = await fetch(`${baseUrl}/uploads/proof-photo`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mimeType: 'image/jpeg',
        base64Data: Buffer.from('<script>alert("xss")</script>').toString('base64'),
      }),
    });
    assert.equal(spoofRes.status, 400);
    const spoofBody = await spoofRes.json();
    assert.equal(spoofBody.error.code, 'INVALID_IMAGE_FORMAT');

    // Oversized > 5MB buffer with PNG magic bytes
    const huge = Buffer.alloc(5 * 1024 * 1024 + 32, 0);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(huge, 0);
    const bigRes = await fetch(`${baseUrl}/uploads/proof-photo`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mimeType: 'image/png',
        base64Data: huge.toString('base64'),
      }),
    });
    assert.equal(bigRes.status, 413);
    const bigBody = await bigRes.json();
    assert.equal(bigBody.error.code, 'IMAGE_TOO_LARGE');

    // Valid 1x1 PNG passes
    const validPng =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    const okRes = await fetch(`${baseUrl}/uploads/proof-photo`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mimeType: 'image/png',
        base64Data: validPng,
      }),
    });
    assert.equal(okRes.status, 201);
    const okBody = await okRes.json();
    assert.match(okBody.url, /\/uploads\/proof-.*\.png$/);
  } finally {
    server.close();
  }
});

test('OTP request rate limiter returns 429 RATE_LIMITED after 5 attempts', async () => {
  const env = loadEnv({ NODE_ENV: 'test', EMAIL_PROVIDER: 'console' });
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    emailSender: createCapturingEmailSender(),
    enforceRateLimitsInTest: true,
  });
  const { server, baseUrl } = await startServer(app);
  try {
    for (let i = 0; i < 5; i += 1) {
      const res = await fetch(`${baseUrl}/auth/request-otp`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: `student${i}@dorm.edu` }),
      });
      assert.equal(res.status, 200);
    }

    const blocked = await fetch(`${baseUrl}/auth/request-otp`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'spammer@dorm.edu' }),
    });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get('retry-after'));
    const body = await blocked.json();
    assert.equal(body.error.code, 'RATE_LIMITED');
  } finally {
    server.close();
  }
});

test('CORS allowlist blocks unauthorized origins and cross-household access returns 403', async () => {
  const env = loadEnv({
    NODE_ENV: 'test',
    EMAIL_PROVIDER: 'console',
    CORS_ORIGINS: 'https://roomie.vercel.app',
  });
  const emailSender = createCapturingEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    emailSender,
  });
  const { server, baseUrl } = await startServer(app);
  try {
    // Disallowed Origin rejected
    const badCors = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://evil-site.example' },
    });
    assert.equal(badCors.status, 403);

    // Allowed Origin accepted
    const goodCors = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'https://roomie.vercel.app' },
    });
    assert.equal(goodCors.status, 200);
    assert.equal(goodCors.headers.get('access-control-allow-origin'), 'https://roomie.vercel.app');

    // Cross-household isolation check
    const ownerToken = await signInUser(baseUrl, emailSender, 'owner-sec@dorm.edu', 'Owner');
    const outsiderToken = await signInUser(baseUrl, emailSender, 'outsider-sec@dorm.edu', 'Outsider');

    const createRes = await fetch(`${baseUrl}/households`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${ownerToken}`,
      },
      body: JSON.stringify({
        name: 'Private Unit',
        adminParticipatesInChores: false,
      }),
    });
    assert.equal(createRes.status, 201);
    const { household } = await createRes.json();

    for (const endpoint of [
      `/households/${household.id}/change-requests`,
      `/households/${household.id}/plans/latest`,
      `/households/${household.id}/schedules/summary`,
    ]) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        headers: { authorization: `Bearer ${outsiderToken}` },
      });
      assert.equal(res.status, 403, `Expected 403 for outsider on ${endpoint}`);
    }
  } finally {
    server.close();
  }
});
