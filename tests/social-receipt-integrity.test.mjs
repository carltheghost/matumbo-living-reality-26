/** Receipt replay is evidence of a saved local effect, never a raw command archive. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createState, dispatch, restoreState, exportState } from '../src/social/model.mjs';
const now = '2026-12-05T12:00:00.000Z';
const act = (state, type, payload, requestId) => dispatch(state, { type, payload }, { requestId, now });
const legacyFingerprint = command => JSON.stringify(command);
function legacyReceipt(state, requestId, command, resultId = requestId) {
  const copy = structuredClone(state);
  copy.receipts = copy.receipts.filter(r => r.id !== requestId);
  copy.receipts.push({ id: requestId, operation: command.type, fingerprint: legacyFingerprint(command), resultId, createdAt: now, mode: 'local' });
  return copy;
}

test('source receipts keep only the normalized local command', () => {
  const command = { provider: 'x', url: 'https://www.x.com/example?utm_source=TRACKING_VALUE#access_token=FRAGMENT_SECRET', label: ' Example ', accessToken: 'IGNORED_SECRET' };
  const result = act(createState(), 'source.add', command, 'source');
  assert.equal(result.state.sources[0].url, 'https://x.com/example');
  for (const marker of ['TRACKING_VALUE', 'FRAGMENT_SECRET', 'IGNORED_SECRET']) {
    assert.ok(!JSON.stringify(result.state).includes(marker));
    assert.ok(!exportState(result.state, { includeDrafts: true }).includes(marker));
  }
  assert.deepEqual(JSON.parse(result.state.receipts[0].fingerprint), {
    type: 'source.add', payload: { provider: 'x', url: 'https://x.com/example', label: 'Example' }
  });
});

test('replaying the same normalized effect ignores discarded fields and whitespace', () => {
  const first = act(createState(), 'source.add', { provider: 'x', url: 'https://www.x.com/example?utm_source=first', label: ' Example ', ignored: 'discard' }, 'source');
  const replay = act(first.state, 'source.add', { label: 'Example', url: 'https://x.com/example#second', provider: 'x' }, 'source');
  assert.equal(replay.replayed, true);
  assert.equal(replay.state.sources.length, 1);
  assert.throws(() => act(first.state, 'source.add', { provider: 'x', url: 'https://x.com/different', label: 'Example' }, 'source'), /different content/);
});

test('restoring legacy source and draft receipts scrubs discarded URL data and unknown fields', () => {
  const source = act(createState(), 'source.add', { provider: 'x', url: 'https://x.com/example' }, 'source');
  const draft = act(source.state, 'draft', { sourceId: 'source', text: 'Keep this local draft', threadURL: 'https://x.com/example/status/1' }, 'draft');
  let saved = legacyReceipt(draft.state, 'source', { type: 'source.add', payload: { provider: 'x', url: 'https://x.com/example?tracking=OLD_TRACKING#token=OLD_FRAGMENT', accessToken: 'OLD_CREDENTIAL' } });
  saved = legacyReceipt(saved, 'draft', { type: 'draft', payload: { sourceId: 'source', text: 'Keep this local draft', threadURL: 'https://x.com/example/status/1?tracking=DRAFT_TRACKING#token=DRAFT_FRAGMENT', auth: 'DRAFT_CREDENTIAL' } });
  const restored = restoreState(JSON.stringify(saved));
  for (const marker of ['OLD_TRACKING', 'OLD_FRAGMENT', 'OLD_CREDENTIAL', 'DRAFT_TRACKING', 'DRAFT_FRAGMENT', 'DRAFT_CREDENTIAL']) assert.ok(!JSON.stringify(restored).includes(marker));
  assert.equal(restored.drafts[0].text, 'Keep this local draft');
  assert.equal(act(restored, 'draft', { sourceId: 'source', text: 'Keep this local draft', threadURL: 'https://x.com/example/status/1' }, 'draft').replayed, true);
});

test('a receipt claiming a missing creation cannot report a successful replay', () => {
  const command = { type: 'post', payload: { text: 'Claimed but never saved' } };
  const forged = legacyReceipt(createState(), 'forged', command, 'missing-post');
  const restored = restoreState(forged);
  assert.equal(restored.receipts[0].operation, 'retired');
  assert.equal(restored.receipts[0].fingerprint, 'redacted-after-deletion');
  assert.throws(() => dispatch(forged, command, { requestId: 'forged', now }), /retired/);
  assert.equal(forged.posts.length, 0);
});

test('receipt operation, creation ID and immutable saved payload must agree', () => {
  const original = act(createState(), 'post', { text: 'Actual post' }, 'post').state;
  const variants = [
    { operation: 'profile' },
    { resultId: 'missing-post' },
    { fingerprint: legacyFingerprint({ type: 'post', payload: { text: 'Different body' } }) },
    { fingerprint: 'UNPARSEABLE_SECRET_RECEIPT' },
  ];
  for (const change of variants) {
    const saved = structuredClone(original); Object.assign(saved.receipts[0], change);
    const restored = restoreState(saved);
    assert.equal(restored.receipts[0].operation, 'retired');
    assert.ok(!JSON.stringify(restored).includes('UNPARSEABLE_SECRET_RECEIPT'));
    assert.throws(() => act(saved, 'post', { text: 'Actual post' }, 'post'), /retired/);
    assert.equal(restored.posts[0].text, 'Actual post');
  }
});

test('legacy noncreation receipts require a compatible target state', () => {
  for (const type of ['like', 'save']) {
    const command = { type, payload: { id: 'missing' } };
    const restored = restoreState(legacyReceipt(createState(), 'request', command, 'missing'));
    assert.equal(restored.receipts[0].operation, 'retired');
  }
  const post = act(createState(), 'post', { text: 'Still present' }, 'post').state;
  const falselyDeleted = legacyReceipt(post, 'delete', { type: 'post.delete', payload: { id: 'post' } }, 'post');
  assert.equal(restoreState(falselyDeleted).receipts.find(r => r.id === 'delete').operation, 'retired');
});

test('valid deletion receipts replay without recreating the deleted target', () => {
  const post = act(createState(), 'post', { text: 'Remove me' }, 'post');
  const removed = act(post.state, 'post.delete', { id: 'post' }, 'delete');
  const replay = act(restoreState(JSON.stringify(removed.state)), 'post.delete', { id: 'post' }, 'delete');
  assert.equal(replay.replayed, true); assert.equal(replay.state.posts.length, 0);
  assert.throws(() => act(replay.state, 'post', { text: 'Remove me' }, 'post'), /retired/);
});

test('later valid toggles do not invalidate earlier idempotent receipts', () => {
  const post = act(createState(), 'post', { text: 'Local' }, 'post');
  const first = act(post.state, 'like', { id: 'post' }, 'like-first');
  const second = act(first.state, 'like', { id: 'post' }, 'like-second');
  const replay = act(restoreState(second.state), 'like', { id: 'post' }, 'like-first');
  assert.equal(replay.replayed, true); assert.equal(replay.state.posts[0].liked, false);
});

test('replay does not return discarded fields from an unsanitized input state', () => {
  const original = act(createState(), 'post', { text: 'Saved' }, 'post').state;
  const saved = { ...original, accessToken: 'UNRELATED_SECRET' };
  const replay = act(saved, 'post', { text: 'Saved' }, 'post');
  assert.equal(replay.replayed, true);
  assert.ok(!JSON.stringify(replay.state).includes('UNRELATED_SECRET'));
  assert.equal(saved.accessToken, 'UNRELATED_SECRET');
});
