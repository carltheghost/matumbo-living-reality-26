/** Real UI handlers and model with a small DOM/storage/lock fixture.
 * This exercises local write ownership, not browser layout or rendering.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import * as model from '../src/social/model.mjs';

const source = await readFile(new URL('../src/social/ui.mjs', import.meta.url), 'utf8');
const initialHtml = await readFile(new URL('../social.html', import.meta.url), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
function fixture(initial = null) {
  const elements = new Map(), events = new Map(), records = new Map();
  if (initial) records.set(model.STORAGE_KEY, JSON.stringify(initial));
  let failWrite = false, release;
  const gate = new Promise(resolve => { release = resolve; });
  const locks = { calls: 0, request(name, callback) {
    assert.equal(name, model.STORAGE_KEY);
    this.calls++;
    return gate.then(callback);
  } };
  class Element {
    constructor(id) {
      this.id = id; this.value = ''; this.textContent = ''; this.dataset = {};
      this.hidden = false; this.open = false; this.disabled = false;
      this.fields = {}; this.attributes = new Map(); this.controls = [];
      const classes = new Set();
      this.classList = { add: v => classes.add(v), remove: v => classes.delete(v),
        toggle(v, force) { const on = force ?? !classes.has(v); on ? classes.add(v) : classes.delete(v); return on; } };
    }
    set innerHTML(value) {
      this.html = value;
      for (const match of value.matchAll(/\bid="([^"]+)"/g)) get(match[1]);
    }
    get innerHTML() { return this.html || ''; }
    setAttribute(k, v) { this.attributes.set(k, String(v)); }
    getAttribute(k) { return this.attributes.get(k) ?? null; }
    removeAttribute(k) { this.attributes.delete(k); }
    querySelectorAll() { return this.controls; }
    addEventListener(name, handler) { this[name] = handler; }
    replaceChildren() { this.innerHTML = ''; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    focus() {}
    scrollIntoView() {}
  }
  function get(id) {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  }
  for (const match of initialHtml.matchAll(/\bid="([^"]+)"/g)) get(match[1]);
  get('compose-form').controls = [get('post-text'), new Element('submit-button')];
  const storage = {
    getItem: key => records.get(key) ?? null,
    setItem(key, value) { if (failWrite) throw Error('Quota exceeded'); records.set(key, value); },
    removeItem: key => records.delete(key),
  };
  class FormDataFixture {
    constructor(form) { this.values = new Map(Object.entries(form.fields)); }
    get(k) { return this.values.get(k) ?? null; }
    has(k) { return this.values.has(k); }
    [Symbol.iterator]() { return this.values[Symbol.iterator](); }
  }
  const context = vm.createContext({
    ...model, createWorld: () => ({ open() {}, enter() {}, rotate() {}, reset() {}, destroy() {} }),
    document: { getElementById: get, querySelectorAll: () => [], body: new Element('body'),
      addEventListener: (name, handler) => events.set('document:' + name, handler) },
    window: { addEventListener: (name, handler) => events.set(name, handler) },
    localStorage: storage, navigator: { locks }, crypto: webcrypto,
    FormData: FormDataFixture, setTimeout: () => 0, clearTimeout() {}, confirm: () => true,
    URL, Blob, console, fetch: () => { throw Error('Unexpected provider request'); },
  });
  // Keep the actual UI source and event registration. Only its ESM imports and
  // visual canvas dependency are supplied by this non-browser fixture.
  vm.runInContext(source.replace(/^import .*;\s*$/gm, '') +
    '\nthis.fixtureApi={threadDialog,draftDialog,sourceDialog,getState:()=>state};', context);
  return { get, locks, storage, events, release,
    failWrites(value) { failWrite = value; },
    submit(id) { const form = get(id); return form.onsubmit({ target: form, preventDefault() {} }); },
    state: () => JSON.parse(records.get(model.STORAGE_KEY)), api: context.fixtureApi };
}
const act = (state, type, payload, id) => model.dispatch(state, { type, payload },
  { requestId: id, now: '2026-12-05T12:00:00.000Z' }).state;

test('a double submit while the storage lock waits writes one local post', async () => {
  const f = fixture(); f.get('post-text').value = 'Keep one copy';
  f.submit('compose-form'); f.submit('compose-form'); f.release(); await flush();
  assert.equal(f.state().posts.length, 1);
  assert.equal(f.state().posts[0].text, 'Keep one copy');
  assert.equal(f.locks.calls, 1);
  assert.equal(f.get('post-text').value, '');
});

test('the pending reply retains its exact parent without a duplicate', async () => {
  const state = act(model.createState(), 'post', { text: 'Parent' }, 'parent');
  const f = fixture(state); f.api.threadDialog('parent'); f.get('reply-form').fields = { text: 'Reply' };
  f.submit('reply-form'); f.submit('reply-form'); f.release(); await flush();
  const replies = f.state().posts.filter(p => p.replyTo === 'parent');
  assert.equal(replies.length, 1); assert.equal(replies[0].text, 'Reply');
});

test('a pending external draft is saved once and remains unsent', async () => {
  const state = act(model.createState(), 'source.add', { provider: 'x', url: 'https://x.com/example' }, 'source');
  const f = fixture(state); f.api.draftDialog('source'); f.get('draft-form').fields = { text: 'Unsent', threadURL: '' };
  f.submit('draft-form'); f.submit('draft-form'); f.release(); await flush();
  assert.equal(f.state().drafts.length, 1);
  assert.equal(f.state().drafts[0].sourceId, 'source');
  assert.equal(f.state().drafts[0].status, 'unsent');
});

test('removing the stored workspace before an event cannot resurrect old posts', async () => {
  const old = act(model.createState(), 'post', { text: 'Deleted elsewhere' }, 'old');
  const f = fixture(old); f.storage.removeItem(model.STORAGE_KEY);
  f.get('post-text').value = 'Fresh workspace'; f.submit('compose-form'); f.release(); await flush();
  assert.equal(f.state().posts.length, 1);
  assert.equal(f.state().posts[0].text, 'Fresh workspace');
  assert.ok(!JSON.stringify(f.state()).includes('Deleted elsewhere'));
});

test('another tab\'s latest stored state is read before a local write', async () => {
  const f = fixture(act(model.createState(), 'post', { text: 'Stale' }, 'stale'));
  f.storage.setItem(model.STORAGE_KEY, JSON.stringify(act(model.createState(), 'post', { text: 'Other tab' }, 'other')));
  f.get('post-text').value = 'This tab'; f.submit('compose-form'); f.release(); await flush();
  assert.deepEqual(f.state().posts.map(p => p.text), ['This tab', 'Other tab']);
});

test('storage clear events refresh the local screen without writing it back', () => {
  const f = fixture(act(model.createState(), 'post', { text: 'Old screen' }, 'old'));
  f.storage.removeItem(model.STORAGE_KEY);
  f.events.get('storage')({ key: null, newValue: null, storageArea: f.storage });
  assert.equal(f.api.getState().posts.length, 0);
  assert.equal(f.storage.getItem(model.STORAGE_KEY), null);
});

test('a failed write keeps the draft and allows an explicit retry', async () => {
  const f = fixture(); f.failWrites(true); f.get('post-text').value = 'Keep this on failure';
  f.submit('compose-form'); f.release(); await flush();
  assert.equal(f.storage.getItem(model.STORAGE_KEY), null);
  assert.equal(f.get('post-text').value, 'Keep this on failure');
  assert.match(f.get('toast').textContent, /Quota exceeded/);
  assert.equal(f.get('post-text').disabled, false);
  f.failWrites(false); f.submit('compose-form'); await flush();
  assert.equal(f.state().posts.length, 1);
});

test('different forms retain independent pending work under the shared storage lock', async () => {
  const state = act(model.createState(), 'source.add', { provider: 'x', url: 'https://x.com/example' }, 'source');
  const f = fixture(state); f.api.draftDialog('source'); f.get('draft-form').fields = { text: 'External draft' };
  f.get('post-text').value = 'Native post'; f.submit('compose-form'); f.submit('draft-form');
  f.release(); await flush();
  assert.equal(f.state().posts.length, 1); assert.equal(f.state().drafts.length, 1);
  assert.equal(f.locks.calls, 2);
});
