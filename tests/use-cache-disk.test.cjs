const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createDiskCacheHandler } = require('../cache-handlers/disk.cjs');

const stream = text => new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(text)); c.close(); } });
const read = async entry => new Response(entry.value).text();
const entry = (text, fields = {}) => ({ value: stream(text), tags: [], stale: 60, timestamp: Date.now(), revalidate: 60, expire: 31536000, ...fields });

function setup(options = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'use-cache-'));
  const logs = [];
  const make = (extra = {}) => createDiskCacheHandler({ dir, sweepIntervalMs: 0, log: line => logs.push(line), ...options, ...extra });
  return { dir, logs, make, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('entries survive a restart and are served past revalidate (stale-while-revalidate)', async t => {
  const { make, cleanup } = setup();
  t.after(cleanup);
  const first = make();
  // Written two minutes ago: past the 60 s revalidate, well within expire.
  await first.set('k', Promise.resolve(entry('{"a":1}', { timestamp: Date.now() - 120_000 })));
  await first._close();
  const second = make(); // a new process: memory is empty, disk is not
  const hit = await second.get('k', []);
  assert.ok(hit, 'the built-in handler would have dropped this entry at revalidate');
  assert.equal(await read(hit), '{"a":1}');
  assert.equal(hit.revalidate, 60);
  // Every get() returns a fresh stream.
  assert.equal(await read(await second.get('k', [])), '{"a":1}');
  assert.equal(await second.get('missing', []), undefined);
});

test('updateTag expires tagged entries immediately, and the invalidation survives a restart', async t => {
  const { make, cleanup } = setup();
  t.after(cleanup);
  const handler = make();
  await handler.set('place', Promise.resolve(entry('old', { tags: ['content', 'content:places'], timestamp: Date.now() - 1000 })));
  await handler.set('tour', Promise.resolve(entry('tour', { tags: ['content', 'content:tours'], timestamp: Date.now() - 1000 })));
  await handler.updateTags(['content:places']);
  assert.equal(await handler.get('place', []), undefined);
  assert.equal(await read(await handler.get('tour', [])), 'tour');
  await handler._close();
  assert.equal(await make().get('place', []), undefined, 'a restart must not resurrect the edited entry');
  // A newer entry written after the invalidation is served.
  const after = make();
  await after.set('place', Promise.resolve(entry('new', { tags: ['content:places'], timestamp: Date.now() + 5 })));
  assert.equal(await read(await after.get('place', [])), 'new');
});

test('revalidateTag with a profile serves stale and soft tags (revalidatePath) are honored', async t => {
  const { make, cleanup } = setup();
  t.after(cleanup);
  const handler = make();
  await handler.set('a', Promise.resolve(entry('a', { tags: ['t'], timestamp: Date.now() - 1000 })));
  await handler.updateTags(['t'], { expire: 3600 });
  const stale = await handler.get('a', []);
  assert.equal(await read(stale), 'a');
  assert.equal(stale.revalidate, -1, 'served while Next regenerates it');
  await handler.set('b', Promise.resolve(entry('b', { timestamp: Date.now() - 1000 })));
  await handler.updateTags(['_N_T_/en/places/x']);
  assert.equal(await handler.get('b', ['_N_T_/en/places/x']), undefined);
  assert.ok(await handler.getExpiration(['_N_T_/en/places/x']) > 0);
  assert.equal(await handler.getExpiration(['never']), 0);
});

test('failed renders, dynamic entries and corrupt files are never served', async t => {
  const { dir, make, logs, cleanup } = setup();
  t.after(cleanup);
  const handler = make();
  const broken = new ReadableStream({ start(c) { c.enqueue(new Uint8Array([1])); c.error(new Error('render failed')); } });
  await handler.set('broken', Promise.resolve(entry('', { value: broken })));
  assert.equal(await handler.get('broken', []), undefined);
  await handler.set('dynamic', Promise.resolve(entry('x', { expire: 0 })));
  assert.equal(await handler.get('dynamic', []), undefined);
  await handler.set('ok', Promise.resolve(entry('ok')));
  // Corrupt every stored file: a fresh process must treat them as misses, not throw.
  for (const shard of fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory())) {
    for (const name of fs.readdirSync(path.join(dir, shard.name))) fs.writeFileSync(path.join(dir, shard.name, name), 'garbage');
  }
  assert.equal(await make().get('ok', []), undefined);
  assert.ok(logs.length >= 1 && logs.length <= 2, 'errors are logged once per process, not per request');
  assert.equal(fs.readdirSync(dir).filter(name => name.endsWith('.tmp')).length, 0);
});

test('a get() during set() waits for the write instead of missing', async t => {
  const { make, cleanup } = setup();
  t.after(cleanup);
  const handler = make();
  let resolve;
  const pending = new Promise(r => { resolve = r; });
  const setting = handler.set('k', pending);
  const getting = handler.get('k', []);
  resolve(entry('late'));
  await setting;
  assert.equal(await read(await getting), 'late');
});

test('sweep deletes expired entries and keeps the directory under its size cap', async t => {
  const { dir, make, cleanup } = setup({ maxBytes: 5000, memoryBytes: 0 });
  t.after(cleanup);
  const handler = make();
  await handler.set('expired', Promise.resolve(entry('x', { timestamp: Date.now() - 10_000, expire: 1 })));
  const big = 'y'.repeat(1500);
  for (let i = 0; i < 6; i++) await handler.set(`big${i}`, Promise.resolve(entry(big)));
  await handler._sweep();
  const files = fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory())
    .flatMap(d => fs.readdirSync(path.join(dir, d.name)).map(name => fs.statSync(path.join(dir, d.name, name)).size));
  assert.ok(files.reduce((a, b) => a + b, 0) <= 5000, 'over the cap after sweep');
  assert.equal(await make({ memoryBytes: 0 }).get('expired', []), undefined);
});
