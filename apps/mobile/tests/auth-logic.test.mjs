import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEMO_CODE, DEMO_CODE_LIFETIME_MS, RESEND_DELAY_MS, initialDemoAuthState,
  demoAuthReducer, demoCodeError, previewAuthRequest, secondsUntil, validateDisplayName, validateEmail, humanAvatars, pastelColors,
} from '../src/features/auth/auth-logic.ts';

const now = 100_000;
const start = () => demoAuthReducer(initialDemoAuthState, { type: 'start', email: ' alex@example.com ', now });

test('email-only sign-in trims valid email and rejects invalid or oversized addresses', () => {
  assert.equal(validateEmail(' alex@example.com '), undefined);
  for (const email of ['', 'alex@', 'alex @example.com', 'x'.repeat(255) + '@example.com']) assert.ok(validateEmail(email));
  assert.equal(start().email, 'alex@example.com');
  assert.equal(demoAuthReducer(initialDemoAuthState, { type: 'start', email: 'bad', now }), initialDemoAuthState);
});

test('six-digit demo fixture distinguishes incomplete, invalid, expired and matching examples', () => {
  const expires = now + DEMO_CODE_LIFETIME_MS;
  assert.match(demoCodeError('123', expires, now), /six digits/);
  assert.match(demoCodeError('12a456', expires, now), /six digits/);
  assert.match(demoCodeError('000000', expires, now), /does not match/);
  assert.match(demoCodeError(DEMO_CODE, expires, expires), /expired/);
  assert.equal(demoCodeError(DEMO_CODE, expires, now), undefined);
});

test('resend enforces countdown boundaries and refreshes expired demo progress', () => {
  const state = start();
  assert.equal(secondsUntil(state.resendAt, now), 30);
  assert.equal(secondsUntil(state.resendAt, state.resendAt - 1), 1);
  assert.equal(secondsUntil(state.resendAt, state.resendAt + 1), 0);
  assert.equal(demoAuthReducer(state, { type: 'resend', now: state.resendAt - 1 }), state);
  const expired = demoAuthReducer(state, { type: 'expire' });
  const refreshed = demoAuthReducer(expired, { type: 'resend', now: state.resendAt });
  assert.equal(refreshed.expiresAt, state.resendAt + DEMO_CODE_LIFETIME_MS);
  assert.equal(refreshed.resendAt, state.resendAt + RESEND_DELAY_MS);
});

test('editing email invalidates demo verification, profile, and timing', () => {
  const verified = demoAuthReducer(start(), { type: 'verify', code: DEMO_CODE, now });
  const edited = demoAuthReducer(verified, { type: 'edit' });
  assert.deepEqual(edited, { ...initialDemoAuthState, email: 'alex@example.com' });
  assert.equal(demoAuthReducer(edited, { type: 'verify', code: DEMO_CODE, now }), edited);
});

test('profile requires verification and a valid name; avatar is optional', () => {
  for (const name of ['', ' ', 'A', 'a'.repeat(81)]) assert.ok(validateDisplayName(name));
  assert.equal(validateDisplayName(' Alex '), undefined);
  const unverified = start();
  assert.equal(demoAuthReducer(unverified, { type: 'finish', profile: { displayName: 'Alex' } }), unverified);
  assert.equal(demoAuthReducer(unverified, { type: 'verify', code: '000000', now }), unverified);
  const verified = demoAuthReducer(unverified, { type: 'verify', code: DEMO_CODE, now });
  assert.equal(demoAuthReducer(verified, { type: 'finish', profile: { displayName: '' } }), verified);
  const finished = demoAuthReducer(verified, { type: 'finish', profile: { displayName: ' Alex ' } });
  assert.equal(finished.stage, 'complete');
  assert.deepEqual(finished.profile, { displayName: 'Alex' });
  assert.equal('token' in finished, false);
  assert.deepEqual(demoAuthReducer(finished, { type: 'reset' }), initialDemoAuthState);
});

test('avatar and background selection are restricted to the approved independent choices', () => {
  const verified = demoAuthReducer(start(), { type: 'verify', code: DEMO_CODE, now });
  const profile = { displayName: 'Alex', avatarId: 'female-03', backgroundColor: '#BCE8D4' };
  assert.deepEqual(demoAuthReducer(verified, { type: 'finish', profile }).profile, profile);
  assert.equal(demoAuthReducer(verified, { type: 'finish', profile: { ...profile, avatarId: 'unknown' } }), verified);
  assert.equal(demoAuthReducer(verified, { type: 'finish', profile: { ...profile, backgroundColor: '#000000' } }), verified);
});

test('the picker reserves twelve distinct human portrait slots and exactly six approved pastels', () => {
  assert.equal(new Set(humanAvatars.map((avatar) => avatar.id)).size, 12);
  assert.equal(humanAvatars.filter((avatar) => avatar.presentation === 'male').length, 6);
  assert.equal(humanAvatars.filter((avatar) => avatar.presentation === 'female').length, 6);
  assert.deepEqual(pastelColors.map((color) => color.value), ['#F4C542', '#BCE8D4', '#CDBAF5', '#FFD6C4', '#F6C7D8', '#B9D8F5']);
});

test('profile drafts survive email editing and verification without coupling avatar and background', () => {
  const verified = demoAuthReducer(start(), { type: 'verify', code: DEMO_CODE, now });
  const draft = demoAuthReducer(verified, { type: 'updateProfile', patch: { displayName: 'Alex', avatarId: 'male-02', backgroundColor: '#FFD6C4' } });
  const recolored = demoAuthReducer(draft, { type: 'updateProfile', patch: { backgroundColor: '#B9D8F5' } });
  assert.equal(recolored.profileDraft.avatarId, 'male-02');
  assert.equal(demoAuthReducer(recolored, { type: 'updateProfile', patch: { backgroundColor: '#123456' } }), recolored);
  const edited = demoAuthReducer(recolored, { type: 'edit' });
  const restarted = demoAuthReducer(edited, { type: 'start', email: 'alex2@example.com', now });
  const reverified = demoAuthReducer(restarted, { type: 'verify', code: DEMO_CODE, now });
  assert.deepEqual(reverified.profileDraft, recolored.profileDraft);
  assert.deepEqual(demoAuthReducer(reverified, { type: 'reset' }), initialDemoAuthState);
});

test('local photo drafts reject remote URLs and cannot select a portrait and photo together', () => {
  const verified = demoAuthReducer(start(), { type: 'verify', code: DEMO_CODE, now });
  for (const photoUri of ['file:///demo/avatar.jpg', 'content://photos/123', 'blob:http://localhost/123', 'data:image/png;base64,AA==']) {
    const selected = demoAuthReducer(verified, { type: 'updateProfile', patch: { photoUri, backgroundColor: '#F6C7D8' } });
    assert.equal(selected.profileDraft.photoUri, photoUri);
    const recolored = demoAuthReducer(selected, { type: 'updateProfile', patch: { backgroundColor: '#CDBAF5' } });
    assert.equal(recolored.profileDraft.photoUri, photoUri);
    assert.equal(demoAuthReducer(selected, { type: 'updateProfile', patch: { avatarId: 'male-01' } }), selected);
    const swapped = demoAuthReducer(selected, { type: 'updateProfile', patch: { avatarId: 'female-01', photoUri: undefined } });
    assert.equal(swapped.profileDraft.photoUri, undefined);
    assert.equal(swapped.profileDraft.avatarId, 'female-01');
  }
  assert.equal(demoAuthReducer(verified, { type: 'updateProfile', patch: { photoUri: 'https://example.com/photo.jpg' } }), verified);
  assert.equal(demoAuthReducer(start(), { type: 'updateProfile', patch: { displayName: 'Alex' } }).profileDraft, undefined);
});

test('demo adapter has explicit success and recoverable failure paths', async () => {
  assert.equal(await previewAuthRequest(new AbortController().signal), undefined);
  await assert.rejects(previewAuthRequest(new AbortController().signal, true), /demo connection error/);
});

test('leaving a form can cancel a pending or not-yet-started preview', async () => {
  const controller = new AbortController();
  const request = previewAuthRequest(controller.signal);
  controller.abort();
  await assert.rejects(request, /cancelled/);
  await assert.rejects(previewAuthRequest(controller.signal), /cancelled/);
});
