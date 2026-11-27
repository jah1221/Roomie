import assert from 'node:assert/strict';
import test from 'node:test';
import { createApp } from '../dist/app.js';
import { loadEnv } from '../dist/config/env.js';
import { ConsoleEmailSender } from '../dist/lib/email.js';
import { InMemoryAuthRepository } from '../dist/repositories/auth.repository.js';
import { InMemoryHouseholdRepository } from '../dist/repositories/household.repository.js';
import { InMemoryScheduleRepository } from '../dist/repositories/schedule.repository.js';

async function startTestServer() {
  const env = loadEnv({ NODE_ENV: 'test' });
  const emailSender = new ConsoleEmailSender();
  const app = createApp({
    env,
    authRepository: new InMemoryAuthRepository(),
    householdRepository: new InMemoryHouseholdRepository(),
    scheduleRepository: new InMemoryScheduleRepository(),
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

test('AI schedule extraction returns editable preview, student edits & confirms, and roommate summary strips class names and personal notes', async () => {
  const srv = await startTestServer();
  try {
    const admin = await srv.signIn('owner-sched@dorm.edu');
    const student = await srv.signIn('student-sched@dorm.edu');

    // Create household & admit student
    const created = await (
      await fetch(`${srv.baseUrl}/households`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${admin.accessToken}`,
        },
        body: JSON.stringify({ name: 'Oak Dorm' }),
      })
    ).json();
    const householdId = created.household.id;

    const joined = await (
      await fetch(`${srv.baseUrl}/households/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student.accessToken}`,
        },
        body: JSON.stringify({ inviteCode: created.invite.code }),
      })
    ).json();

    await fetch(
      `${srv.baseUrl}/households/${householdId}/requests/${joined.membership.id}/approve`,
      { method: 'POST', headers: { Authorization: `Bearer ${admin.accessToken}` } },
    );

    // 1. Student uploads schedule photo -> AI returns preview
    const extractRes = await fetch(`${srv.baseUrl}/households/${householdId}/schedules/ai-extract`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student.accessToken}`,
      },
      body: JSON.stringify({
        mimeType: 'image/png',
        base64Data: Buffer.from('fake-schedule-image-bytes').toString('base64'),
      }),
    });
    assert.equal(extractRes.status, 201);
    const extracted = await extractRes.json();
    assert.equal(extracted.status, 'PREVIEW_READY');
    assert.ok(extracted.preview.blocks.length >= 1);

    // 2. Student edits preview (corrects AI output) and confirms
    const editedBlocks = [
      {
        dayOfWeek: 1,
        startMinute: 540,
        endMinute: 690,
        blockType: 'BUSY',
        privateLabel: 'BIO 201 Secret Lab',
      },
    ];
    const confirmRes = await fetch(
      `${srv.baseUrl}/households/${householdId}/schedules/imports/${extracted.importId}/confirm`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${student.accessToken}`,
        },
        body: JSON.stringify({ blocks: editedBlocks }),
      },
    );
    assert.equal(confirmRes.status, 200);
    const confirmed = await confirmRes.json();
    assert.equal(confirmed.status, 'CONFIRMED');
    assert.equal(confirmed.blocks[0].source, 'AI_IMPORT');

    // 3. Student adds Exam Week / Going Home exception
    const exRes = await fetch(`${srv.baseUrl}/households/${householdId}/schedules/exceptions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student.accessToken}`,
      },
      body: JSON.stringify({
        startDate: '2026-12-14',
        endDate: '2026-12-18',
        reasonType: 'EXAM_WEEK',
        privateNote: 'Finals in Organic Chem',
        availabilityOverride: 'UNAVAILABLE',
      }),
    });
    assert.equal(exRes.status, 201);

    // 4. Owner sees their own private labels and notes
    const mySched = await (
      await fetch(`${srv.baseUrl}/households/${householdId}/schedules/me`, {
        headers: { Authorization: `Bearer ${student.accessToken}` },
      })
    ).json();
    assert.equal(mySched.blocks[0].privateLabel, 'BIO 201 Secret Lab');
    assert.equal(mySched.exceptions[0].privateNote, 'Finals in Organic Chem');

    // 5. Admin/roommate summary strips privateLabel, privateNote, and reasonType
    const summary = await (
      await fetch(`${srv.baseUrl}/households/${householdId}/schedules/summary`, {
        headers: { Authorization: `Bearer ${admin.accessToken}` },
      })
    ).json();
    const studentSummary = summary.members.find((m) => m.userId === student.user.id);
    assert.equal(studentSummary.hasSubmittedAvailability, true);
    assert.equal('privateLabel' in studentSummary.blocks[0], false);
    assert.equal('privateNote' in studentSummary.exceptions[0], false);
    assert.equal('reasonType' in studentSummary.exceptions[0], false);
  } finally {
    await srv.close();
  }
});
