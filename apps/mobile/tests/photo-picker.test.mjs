import assert from 'node:assert/strict';
import test from 'node:test';
import { chooseLocalPhoto } from '../src/features/auth/photo-picker-logic.ts';

test('denied photo permissions never launch the picker and identify when Settings is needed', async () => {
  for (const canAskAgain of [true, false]) {
    let launched = false;
    const result = await chooseLocalPhoto({
      requestPermission: async () => ({ granted: false, canAskAgain }),
      launch: async () => { launched = true; return { canceled: true, assets: null }; },
    });
    assert.equal(launched, false);
    assert.equal(result.status, 'error');
    assert.equal(result.openSettings, !canAskAgain);
    assert.match(result.message, /unchanged/);
  }
});

test('granted or permissionless system pickers return only local image URIs', async () => {
  const launch = async () => ({ canceled: false, assets: [{ uri: 'file:///demo/photo.jpg', type: 'image' }] });
  assert.deepEqual(await chooseLocalPhoto({ launch }), { status: 'selected', uri: 'file:///demo/photo.jpg' });
  assert.deepEqual(await chooseLocalPhoto({ requestPermission: async () => ({ granted: true, canAskAgain: true }), launch }),
    { status: 'selected', uri: 'file:///demo/photo.jpg' });
});

test('cancelling or receiving invalid media never supplies a replacement URI', async () => {
  assert.deepEqual(await chooseLocalPhoto({ launch: async () => ({ canceled: true, assets: null }) }), { status: 'cancelled' });
  for (const assets of [null, [], [{ uri: 'https://example.com/photo.jpg', type: 'image' }], [{ uri: 'file:///movie.mp4', type: 'video' }]]) {
    const result = await chooseLocalPhoto({ launch: async () => ({ canceled: false, assets }) });
    assert.equal(result.status, 'error');
    assert.equal('uri' in result, false);
  }
});

test('native permission and picker exceptions produce recoverable errors', async () => {
  const denied = await chooseLocalPhoto({ launch: async () => { throw new Error('Permission denied'); } });
  assert.equal(denied.openSettings, true);
  const failure = await chooseLocalPhoto({ launch: async () => { throw new Error('Unavailable'); } });
  assert.equal(failure.status, 'error');
  assert.match(failure.message, /try again/);
});
