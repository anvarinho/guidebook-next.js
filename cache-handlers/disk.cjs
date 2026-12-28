// Disk-backed 'use cache' handler (next.config.js cacheHandlers.default).
//
// Why: the built-in handler is an in-memory LRU that drops entries once they pass `revalidate`
// (60 s for content). Every minute each content entry was refetched in the foreground, and the
// refetches from 127.0.0.1 hit the content API's 300 requests/minute limit (429 -> 500 pages).
// This handler keeps entries on disk until `expire`, so Next serves them and refreshes in the
// background (stale-while-revalidate), the way the pre-Cache-Components fetch cache behaved.
//
// - Entries: one file per key, `<dir>/<aa>/<sha256>.entry` = 4-byte header length, JSON
//   metadata, value bytes. Written to a temp file and renamed, so readers never see a part.
// - A small in-memory LRU fronts the disk for hot entries.
// - Tag invalidations (updateTag / revalidateTag / revalidatePath soft tags) are kept in
//   `<dir>/tags.json`, so an admin save still wins over a stored entry after a restart.
// - Eviction: an hourly sweep deletes entries past `expire` and keeps the directory under
//   GUIDEBOOK_USE_CACHE_MAX_BYTES (default 512 MiB), least recently used first.
// - Failures never become render errors: get() returns undefined, set() drops the entry.
//
// The directory comes from GUIDEBOOK_USE_CACHE_DIR (set by next.config.js to
// <distDir>/cache/use-cache), so each deploy starts with an empty cache.
'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { threadId } = require('node:worker_threads');
// Cache writes can run during static rendering, where crypto randomness is forbidden.
let writeSequence = 0;

const MEMORY_BYTES = 32 * 1024 * 1024;
const SWEEP_INTERVAL_MS = 60 * 60 * 1000;

const now = () => Math.round(performance.timeOrigin + performance.now());

function streamFromBuffer(buffer) {
  return new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength));
      controller.close();
    },
  });
}

async function bufferFromStream(stream) {
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) { chunks.push(chunk); size += chunk.byteLength; }
  return Buffer.concat(chunks.map(chunk => Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength)), size);
}

/** Small byte-bounded LRU (Map keeps insertion order; re-inserting marks as recent). */
class MemoryLru {
  constructor(maxBytes) { this.maxBytes = maxBytes; this.bytes = 0; this.map = new Map(); }
  get(key) {
    const item = this.map.get(key);
    if (item) { this.map.delete(key); this.map.set(key, item); }
    return item;
  }
  set(key, item) {
    this.delete(key);
    if (item.value.byteLength > this.maxBytes / 4) return; // large values stay on disk only
    this.map.set(key, item);
    this.bytes += item.value.byteLength;
    for (const [oldest, old] of this.map) {
      if (this.bytes <= this.maxBytes) break;
      this.map.delete(oldest);
      this.bytes -= old.value.byteLength;
    }
  }
  delete(key) {
    const item = this.map.get(key);
    if (item) { this.map.delete(key); this.bytes -= item.value.byteLength; }
  }
}

function createDiskCacheHandler({
  dir = process.env.GUIDEBOOK_USE_CACHE_DIR || path.join(process.cwd(), '.next-build', 'cache', 'use-cache'),
  maxBytes = Number(process.env.GUIDEBOOK_USE_CACHE_MAX_BYTES) || 512 * 1024 * 1024,
  memoryBytes = MEMORY_BYTES,
  sweepIntervalMs = SWEEP_INTERVAL_MS,
  log = (...args) => console.error(...args),
} = {}) {
  const memory = new MemoryLru(memoryBytes);
  const counters = { reads:0, hits:0, stale:0 };
  // Only publish numeric process totals, never cache keys or cached data.
  const report = process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build'
    ? setInterval(() => {
      if (counters.reads) void writeAtomic(path.join(dir,'stats.json'), Buffer.from(JSON.stringify({...counters, at:Date.now()}))).catch(()=>{});
    },60000) : null;
  report?.unref();
  const pendingSets = new Map();
  const tagsFile = path.join(dir, 'tags.json');
  /** tag -> { stale?: ms, expired?: ms } */
  const tags = new Map();
  let warned = false;
  const warn = (message, error) => {
    if (warned) return; // one line per process is enough to notice; avoid log floods
    warned = true;
    log(JSON.stringify({ event: 'use_cache_disk_error', message, error: String(error?.code ?? error) }));
  };

  try {
    fs.mkdirSync(dir, { recursive: true });
    const stored = JSON.parse(fs.readFileSync(tagsFile, 'utf8'));
    for (const [tag, state] of Object.entries(stored)) tags.set(tag, state);
  } catch (error) {
    if (error?.code !== 'ENOENT') warn('tags manifest unreadable; starting empty', error);
  }

  const fileFor = key => {
    const hash = createHash('sha256').update(key).digest('hex');
    return path.join(dir, hash.slice(0, 2), `${hash}.entry`);
  };

  async function writeAtomic(file, data) {
    await fsp.mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${process.pid}.${threadId}.${++writeSequence}.tmp`;
    try {
      await fsp.writeFile(temp, data);
      await fsp.rename(temp, file);
    } catch (error) {
      await fsp.rm(temp, { force: true }).catch(() => {});
      throw error;
    }
  }

  let tagsWrite = Promise.resolve();
  function persistTags() {
    const data = JSON.stringify(Object.fromEntries(tags));
    tagsWrite = tagsWrite.then(() => writeAtomic(tagsFile, data)).catch(error => warn('tags manifest write failed', error));
    return tagsWrite;
  }

  const tagExpired = (list, timestamp, at = now()) => list.some(tag => {
    const expired = tags.get(tag)?.expired;
    return typeof expired === 'number' && expired <= at && expired > timestamp;
  });
  const tagStale = (list, timestamp) => list.some(tag => (tags.get(tag)?.stale ?? 0) > timestamp);

  async function readEntry(key) {
    const cached = memory.get(key);
    if (cached) return cached;
    let data;
    try { data = await fsp.readFile(fileFor(key)); } catch (error) {
      if (error?.code !== 'ENOENT') warn('entry read failed', error);
      return undefined;
    }
    try {
      const headerLength = data.readUInt32BE(0);
      const meta = JSON.parse(data.subarray(4, 4 + headerLength).toString('utf8'));
      if (meta.key !== key) return undefined; // hash collision guard
      const item = { meta, value: data.subarray(4 + headerLength) };
      memory.set(key, item);
      return item;
    } catch (error) {
      warn('entry unreadable; treated as a miss', error);
      return undefined;
    }
  }

  async function sweep() {
    let files = [];
    try {
      for (const shard of await fsp.readdir(dir, { withFileTypes: true })) {
        if (!shard.isDirectory()) continue;
        const shardDir = path.join(dir, shard.name);
        for (const name of await fsp.readdir(shardDir)) {
          const file = path.join(shardDir, name);
          const stat = await fsp.stat(file).catch(() => null);
          if (!stat) continue;
          // Leftover temp files from a crash, older than an hour.
          if (name.endsWith('.tmp')) { if (Date.now() - stat.mtimeMs > 3600_000) await fsp.rm(file, { force: true }); continue; }
          files.push({ file, size: stat.size, used: Math.max(stat.atimeMs, stat.mtimeMs) });
        }
      }
      // Expired entries: read only the header (cheap) to learn timestamp + expire.
      const kept = [];
      for (const item of files) {
        let expired = false;
        try {
          const handle = await fsp.open(item.file, 'r');
          try {
            const head = Buffer.alloc(4);
            await handle.read(head, 0, 4, 0);
            const header = Buffer.alloc(head.readUInt32BE(0));
            await handle.read(header, 0, header.length, 4);
            const meta = JSON.parse(header.toString('utf8'));
            expired = meta.timestamp + meta.expire * 1000 < Date.now();
          } finally { await handle.close(); }
        } catch { expired = true; } // unreadable files are garbage
        if (expired) await fsp.rm(item.file, { force: true });
        else kept.push(item);
      }
      let total = kept.reduce((sum, item) => sum + item.size, 0);
      if (total > maxBytes) {
        kept.sort((a, b) => a.used - b.used);
        for (const item of kept) {
          if (total <= maxBytes * 0.9) break;
          await fsp.rm(item.file, { force: true });
          total -= item.size;
        }
      }
    } catch (error) {
      if (error?.code !== 'ENOENT') warn('sweep failed', error);
    }
  }
  const timer = sweepIntervalMs > 0 ? setInterval(() => { void sweep(); }, sweepIntervalMs) : null;
  timer?.unref?.();

  return {
    async get(cacheKey, softTags = []) {
      counters.reads++;
      try {
        const pending = pendingSets.get(cacheKey);
        if (pending) await pending;
        const item = await readEntry(cacheKey);
        if (!item) return undefined;
        const { meta } = item;
        // Next compares `expire` itself; returning past-revalidate entries is the point:
        // Next serves them and regenerates in the background.
        if (tagExpired(meta.tags, meta.timestamp) || tagExpired(softTags, meta.timestamp)) return undefined;
        const stale = tagStale(meta.tags, meta.timestamp) || tagStale(softTags, meta.timestamp);
        counters.hits++;
        if(stale || meta.timestamp + meta.revalidate * 1000 <= Date.now()) counters.stale++;
        const { key: _key, ...entry } = meta;
        return { ...entry, revalidate: stale ? -1 : entry.revalidate, value: streamFromBuffer(item.value) };
      } catch (error) {
        warn('get failed; treated as a miss', error);
        return undefined;
      }
    },

    async set(cacheKey, pendingEntry) {
      let done = () => {};
      pendingSets.set(cacheKey, new Promise(resolve => { done = resolve; }));
      try {
        const entry = await pendingEntry;
        // expire 0 means dynamic: never served from cache, so not worth a write.
        if (entry.expire === 0) return;
        const value = await bufferFromStream(entry.value); // throws if the render errored
        const { value: _value, ...rest } = entry;
        const meta = { ...rest, key: cacheKey };
        const header = Buffer.from(JSON.stringify(meta), 'utf8');
        const length = Buffer.alloc(4);
        length.writeUInt32BE(header.length, 0);
        memory.set(cacheKey, { meta, value });
        await writeAtomic(fileFor(cacheKey), Buffer.concat([length, header, value]));
      } catch (error) {
        memory.delete(cacheKey);
        warn('set failed; entry dropped', error);
      } finally {
        pendingSets.delete(cacheKey);
        done();
      }
    },

    async refreshTags() {
      // Single process: tag state is already local (and persisted on update).
    },

    async getExpiration(tagList) {
      return Math.max(0, ...tagList.map(tag => tags.get(tag)?.expired ?? 0));
    },

    async updateTags(tagList, durations) {
      const at = now();
      for (const tag of tagList) {
        const state = { ...tags.get(tag) };
        if (durations) {
          state.stale = at;
          if (durations.expire !== undefined) state.expired = at + durations.expire * 1000;
        } else {
          state.expired = at;
        }
        tags.set(tag, state);
      }
      await persistTags();
    },

    // Test hooks.
    _sweep: sweep,
    _close() { if (report) clearInterval(report); if (timer) clearInterval(timer); return tagsWrite; },
  };
}

// Created on first use, so requiring this file (tests, tooling) has no side effects.
let instance;
const handler = {};
for (const method of ['get', 'set', 'refreshTags', 'getExpiration', 'updateTags']) {
  handler[method] = (...args) => (instance ??= createDiskCacheHandler())[method](...args);
}
module.exports = handler;
module.exports.createDiskCacheHandler = createDiskCacheHandler;
