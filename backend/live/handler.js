// Public API used by the browser extension (real news): GET /api/v1/health, GET /api/v1/sources, POST /api/v1/check.
// The demo pages use /api/* (backend/api.js) and the invented test library instead.
// No accounts. `client` is a random id made by the extension, used only for rate limits.
import { createHash } from 'node:crypto';
import { mget, setex, incr, kind } from '../store.js';
import * as AI from './ai.js';
import { runCheck, pickSources } from './check.js';
import { publicList, DEFAULT_SEL } from './sources.js';

export const VERSION = '0.2.0';
const CACHE_S = 30 * 60, PER_CLIENT_HOUR = +process.env.TL_CLIENT_HOURLY || 40, PER_IP_HOUR = +process.env.TL_IP_HOURLY || 120;
const DAILY_AI = +process.env.TL_DAILY_CAP || 300; // AI checks per day for everyone, shared with the demo pages; above it, keyword-only
export const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };

const ok = body => ({ status: 200, body });
const err = (status, error) => ({ status, body: { error } });
const hash = s => createHash('sha256').update(s).digest('hex').slice(0, 32);
const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const parse = b => { if (b && typeof b === 'object') return b; try { return JSON.parse(b || '{}'); } catch { return null; } };

export async function handleV1({ method, op, body, ip = '' }, deps = {}) {
  try {
    if (method === 'OPTIONS') return { status: 204, body: null };
    if (op === 'health' && method === 'GET') return ok({ ok: true, version: VERSION, ai: AI.aiEnabled(), ...AI.info(), store: kind });
    if (op === 'sources' && method === 'GET') return ok({ sources: publicList(), default: DEFAULT_SEL });
    if (op !== 'check') return err(404, 'Unknown endpoint');
    if (method !== 'POST') return err(405, 'Use POST');

    const b = parse(body);
    if (!b) return err(400, 'Body must be JSON');
    const text = typeof b.text === 'string' ? b.text.replace(/\s+/g, ' ').trim().slice(0, 1500) : '';
    if (text.length < 12) return err(400, 'Text too short to check');
    const client = typeof b.client === 'string' && /^[\w-]{8,64}$/.test(b.client) ? b.client : 'anon';
    const sel = pickSources(b.sources), thr = Math.min(0.95, Math.max(0.5, Number(b.threshold) || 0.8));
    const lang = typeof b.lang === 'string' ? b.lang.slice(0, 8) : '';

    const hour = Math.floor(Date.now() / 3600e3);
    const [c, i] = await Promise.all([incr('tl:rl:c:' + client + ':' + hour, 3600), ip ? incr('tl:rl:ip:' + hash(ip) + ':' + hour, 3600) : 0]);
    if (c > PER_CLIENT_HOUR || i > PER_IP_HOUR) return err(429, 'Too many checks this hour. Please try again later.');

    const ck = 'tl:chk:' + hash(norm(text) + '|' + sel.join(',') + '|' + thr);
    const [hit] = await mget([ck]);
    if (hit) { try { return ok({ ...JSON.parse(hit), cached: true }); } catch { /* recompute */ } }

    // Daily AI budget: past it, still answer, but by keywords only.
    let ai = deps.ai || AI;
    if (ai.aiEnabled()) {
      const day = new Date().toISOString().slice(0, 10);
      if (await incr('tl:ai:' + day, 2 * 86400) > DAILY_AI) ai = { ...ai, aiEnabled: () => false };
    }
    const res = await runCheck({ text, lang, sources: sel, threshold: thr }, { ...deps, ai });
    const out = { ...res, checked_at: Date.now() };
    if (!res.sources.some(s => s.state === 'down')) await setex(ck, JSON.stringify(out), CACHE_S);
    return ok({ ...out, cached: false });
  } catch (e) {
    console.error('[Truthlens v1]', e);
    return err(500, 'Check failed: ' + e.message);
  }
}
