// Storage: Upstash Redis (REST API, no npm package) when its env vars exist, otherwise in-process memory.
// Vercel's Upstash for Redis integration sets KV_REST_API_URL / KV_REST_API_TOKEN;
// a database created directly on upstash.com gives UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const TTL = 7 * 24 * 3600; // a room is forgotten after 7 days without writes
export const kind = URL_ && TOKEN ? 'redis' : 'memory';

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error('Redis error: ' + (j.error || r.status));
  return j.result;
}

const mem = new Map(); // key -> { s: string, exp: ms }
const memGet = k => { const e = mem.get(k); if (!e) return null; if (e.exp < Date.now()) { mem.delete(k); return null; } return e.s; };
const memSet = (k, s, ttl) => mem.set(k, { s: String(s), exp: Date.now() + ttl * 1000 });

// Read several keys at once (raw strings or null).
export async function mget(keys) {
  return kind === 'redis' ? redis(['MGET', ...keys]) : keys.map(memGet);
}

export async function setex(key, s, ttl) {
  if (kind === 'redis') return redis(['SET', key, String(s), 'EX', String(ttl)]);
  memSet(key, s, ttl);
}

// Compare-and-set: write `s` to `key` only if `verKey` still equals `expected`; bumps the version.
// Stops two pages that POST at the same moment from overwriting each other's changes.
const CAS = "local v=tonumber(redis.call('GET',KEYS[2]) or '0') if v~=tonumber(ARGV[2]) then return 0 end " +
  "redis.call('SET',KEYS[1],ARGV[1],'EX',ARGV[3]) redis.call('SET',KEYS[2],tostring(v+1),'EX',ARGV[3]) return 1";

export async function cas(key, verKey, s, expected, ttl = TTL) {
  if (kind === 'redis') return (await redis(['EVAL', CAS, '2', key, verKey, s, String(expected), String(ttl)])) === 1;
  if (+(memGet(verKey) || 0) !== expected) return false;
  memSet(key, s, ttl); memSet(verKey, expected + 1, ttl);
  return true;
}

// Counter with expiry (rate limits). Returns the new value.
export async function incr(key, ttl) {
  if (kind === 'redis') { const v = await redis(['INCR', key]); if (v === 1) await redis(['EXPIRE', key, String(ttl)]); return v; }
  const v = +(memGet(key) || 0) + 1; const e = mem.get(key); mem.set(key, { s: String(v), exp: e && v > 1 ? e.exp : Date.now() + ttl * 1000 }); return v;
}
