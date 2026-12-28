// The in-memory store behind "use cache" in production (next.config.ts).
//
// Next's own store keeps each entry as a live stream. That stream holds on to the
// whole request that made it (about 125 KB) but is counted as its few bytes of data,
// so the size limit never applied: bots asking for thousands of addresses that don't
// exist ("/config.js", "/.env") filled the memory and the site crashed every few
// hours (Dec 2026). This one copies the data to plain bytes, keeps nothing else, and
// counts what an entry really costs.
//
// The rules for expiry and tags are those of Next's own store
// (next/dist/server/lib/cache-handlers/default.js, 16.3): compare on a Next upgrade.

const MAX_BYTES = 16 * 1024 * 1024;
// Key, tags, times and Map slot: so tiny entries ("no such class") count too
const ENTRY_OVERHEAD = 1024;

const store = new Map(); // oldest use first
const pendingSets = new Map();
const tagTimes = new Map(); // tag → { stale?, expired? }
let totalBytes = 0;

const now = () => performance.timeOrigin + performance.now();

const drop = (key) => {
  const item = store.get(key);
  if (!item) return;
  store.delete(key);
  totalBytes -= item.size;
};

const isExpired = (tags, timestamp) =>
  tags.some((tag) => {
    const at = tagTimes.get(tag)?.expired;
    return typeof at === "number" && at <= now() && at > timestamp;
  });
const isStale = (tags, timestamp) => tags.some((tag) => (tagTimes.get(tag)?.stale ?? 0) > timestamp);

const readAll = async (stream) => {
  const chunks = [];
  let length = 0;
  const reader = stream.getReader();
  for (let next = await reader.read(); !next.done; next = await reader.read()) {
    chunks.push(next.value);
    length += next.value.byteLength;
  }
  // A new array of exactly this size: never a view into a larger shared buffer
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
};

const streamOf = (bytes) =>
  new ReadableStream({
    start(controller) {
      // A copy: a reader may take over the memory of what it is given
      if (bytes.byteLength > 0) controller.enqueue(bytes.slice());
      controller.close();
    },
  });

module.exports = {
  async get(key) {
    await pendingSets.get(key);
    const item = store.get(key);
    if (!item) return undefined;
    const { bytes, tags, stale, timestamp, expire, revalidate } = item;
    if (now() > timestamp + revalidate * 1000 || isExpired(tags, timestamp)) {
      drop(key);
      return undefined;
    }
    // Most recently used goes last
    store.delete(key);
    store.set(key, item);
    // -1 = serve this copy and rebuild it in the background (an admin changed something)
    return { value: streamOf(bytes), tags, stale, timestamp, expire, revalidate: isStale(tags, timestamp) ? -1 : revalidate };
  },

  async set(key, pendingEntry) {
    let done = () => {};
    const pending = new Promise((resolve) => {
      done = resolve;
    });
    pendingSets.set(key, pending);
    try {
      const { value, tags, stale, timestamp, expire, revalidate } = await pendingEntry;
      if (expire === 0) return; // never served from the cache
      const bytes = await readAll(value);
      const size = bytes.byteLength + key.length * 2 + ENTRY_OVERHEAD;
      drop(key);
      if (size > MAX_BYTES) return;
      store.set(key, { bytes, size, tags: [...tags], stale, timestamp, expire, revalidate });
      totalBytes += size;
      for (const oldest of store.keys()) {
        if (totalBytes <= MAX_BYTES) break;
        drop(oldest);
      }
    } catch {
      // The data failed while it was being made: nothing to keep
    } finally {
      done();
      if (pendingSets.get(key) === pending) pendingSets.delete(key);
    }
  },

  async refreshTags() {},

  async getExpiration(tags) {
    return Math.max(0, ...tags.map((tag) => tagTimes.get(tag)?.expired ?? 0));
  },

  async updateTags(tags, durations) {
    const at = Math.round(now());
    for (const tag of tags) {
      const times = { ...tagTimes.get(tag) };
      if (durations) {
        times.stale = at;
        if (durations.expire !== undefined) times.expired = at + durations.expire * 1000;
      } else {
        times.expired = at;
      }
      tagTimes.set(tag, times);
    }
  },
};
