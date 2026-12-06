// All server logic. Used by api/[op].js on Vercel and by backend/dev-server.js locally.
//   GET  /api/state?room=R&who=social|app&dev=phone|desktop&since=ms   → room snapshot + new events for that device
//   GET  /api/health    is the AI key set, which models, which store
//   POST /api/check     social or desktop page: a post to check (creates the record, answers at once)
//   POST /api/run       the same page, right after: runs the AI on that record and stores the result
//   POST /api/open      social page → app page: open a record's details
//   POST /api/settings  app page → server: settings of ONE device (dev); the other device keeps its own
//   POST /api/report    app page: "wrong match" report
//   POST /api/reset     either page: wipe the room
import { DEF_CFG, APPS, PATHS, SRCN, MEDIA, SIGNALS, allowedTrigger } from '../frontend/lib/logic.js';
import { compare, aiReady, articleById, MODELS } from './ai.js';
import { ARTICLES } from './news-library.js';
import * as db from './store.js';

const MAX_EVENTS = 60, MAX_RECS = 60, PRESENCE_S = 8, RUN_TIMEOUT = 90e3;
const DAILY_CAP = +process.env.TL_DAILY_CAP || 300; // AI checks per day for everyone (free tier protection)
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = x => JSON.parse(JSON.stringify(x));
const devOf = x => x === 'desktop' ? 'desktop' : 'phone';
const fresh = (epoch = uid('e')) => ({ epoch, cfg: clone(DEF_CFG), recs: {}, events: [], reports: 0 });
const keys = (room, dev = 'phone') => ({ room: 'tl:room:' + room, ver: 'tl:ver:' + room, app: 'tl:seen:' + room + ':app:' + dev, social: 'tl:seen:' + room + ':social:' + dev });
// Rooms saved before settings were split per device had one shared cfg: it becomes the phone's.
function upgrade(R) {
  if (!R.cfg.phone) { const old = R.cfg; R.cfg = clone(DEF_CFG); Object.assign(R.cfg.phone, old, { path: old.path || 'android' }); }
  for (const d of Object.keys(DEF_CFG)) R.cfg[d] = { ...clone(DEF_CFG[d]), ...R.cfg[d] };
  return R;
}

class HttpError extends Error { constructor(status, msg) { super(msg); this.status = status; } }
const bad = (msg, status = 400) => { throw new HttpError(status, msg); };

function roomName(x) {
  const r = String(x || 'main').toLowerCase();
  if (!/^[a-z0-9-]{1,32}$/.test(r)) bad('Room must be 1–32 letters, digits or dashes.');
  return r;
}

async function load(room, dev) {
  const k = keys(room, dev), [s, v, a, so] = await db.mget([k.room, k.ver, k.app, k.social]);
  return { R: upgrade(s ? JSON.parse(s) : fresh('e0')), ver: +(v || 0), online: { app: !!a, social: !!so } };
}

// Read-modify-write with compare-and-set, retried if another request wrote in between.
async function mutate(room, dev, fn) {
  const k = keys(room, dev);
  for (let i = 0; i < 5; i++) {
    const cur = await load(room, dev), now = Date.now(), out = fn(cur.R, now);
    cur.R.events = cur.R.events.slice(-MAX_EVENTS);
    const ids = Object.keys(cur.R.recs).sort((a, b) => cur.R.recs[b].at - cur.R.recs[a].at);
    for (const id of ids.slice(MAX_RECS)) delete cur.R.recs[id];
    if (await db.cas(k.room, k.ver, JSON.stringify(cur.R), cur.ver)) return { ...cur, out };
  }
  bad('Busy, please retry', 409);
}

const ev = (R, at, type, d) => R.events.push({ id: uid('v'), at, type, ...d });

/* ---- from the AI's answer to the words the user sees: fixed rules, same vocabulary everywhere ---- */
const COPY = {
  none: 'No similar report found in your 3 sources. This does NOT mean the claim is false: it may be too new, too local, or simply unreported.',
  diff: t => 'The event is reported, but details differ' + (t ? ' (' + t + ')' : '') + ' and may still be updating. Each source is shown; TruthLens does not pick a winner.',
  ok: 'All 3 sources report the same core facts as this post.',
  low: 'Some matches are below your confidence threshold. We do not call this verified: open the articles and compare.',
  found: n => n + ' of your 3 sources report it; the others have nothing on it yet. Missing coverage does not make it false.',
};
export function judge(answer, sel, thr) {
  const sources = sel.map((si, i) => {
    const o = (answer.outlets || []).find(x => +x.outlet === i) || { state: 'none' };
    const conf = Math.max(0, Math.min(1, +o.confidence || 0)), art = articleById(o.article_id);
    const fromOutlet = !!art && art.src === si; // a match must point to a real article of THIS outlet
    const state = o.state === 'none' || !['same', 'different', 'related'].includes(o.state) ? 'none'
      : !fromOutlet || o.state === 'related' || conf < thr ? 'low' : o.state === 'different' ? 'diff' : 'ok';
    return { src: si, state, similarity: state === 'none' ? null : +conf.toFixed(2), says: state === 'none' ? '' : String(o.says || '').slice(0, 200),
      title: state !== 'none' && fromOutlet ? art.title : '', difference: state === 'diff' ? String(o.difference || '').slice(0, 120) : '' };
  });
  const n = s => sources.filter(x => x.state === s).length, dt = String(answer.difference_type || '').slice(0, 80);
  const base = { claim: String(answer.claim || '').slice(0, 300), sources };
  if (!answer.is_news) return { ...base, status: 'No news claim found', tone: 'warn', text: 'The AI did not find a news claim to compare in this post.', sources: sources.map(s => ({ ...s, state: 'none', similarity: null, says: '', title: '' })) };
  if (n('none') === 3) return { ...base, status: 'Not found in any of the 3 sources yet', tone: 'warn', text: COPY.none };
  if (n('diff')) return { ...base, status: 'Sources disagree on details', tone: 'warn', text: COPY.diff(dt), diff_type: dt };
  if (n('ok') === 3) return { ...base, status: 'Consistent across 3 sources', tone: 'good', text: COPY.ok };
  if (n('low')) return { ...base, status: 'Possible match — please review', tone: 'warn', text: COPY.low };
  return { ...base, status: 'Found in ' + n('ok') + ' of 3 sources', tone: 'warn', text: COPY.found(n('ok')) };
}
const failed = why => ({ status: 'Could not check right now', tone: 'warn', error: true, text: 'The AI check did not finish (' + why + '). Nothing was compared, so this says nothing about the post. Try again later.', sources: [] });

async function analyse(rec) {
  if (!aiReady()) return failed('no AI key is set on the server');
  const day = new Date().toISOString().slice(0, 10);
  if (await db.incr('tl:ai:' + day, 2 * 86400) > DAILY_CAP) return failed('the daily AI limit of this demo is reached');
  try {
    const { model, answer } = await compare({ text: rec.text, lang: rec.lang, sel: rec.sel });
    return { ...judge(answer, rec.sel, rec.thr / 100), model };
  } catch (e) { return failed(String(e.message || e).slice(0, 120)); }
}

// A result is announced only on the device that ran the check, using that device's settings.
function notify(R, at, rec) {
  const dev = devOf(rec.device), cfg = R.cfg[dev], v = rec.result, body = v.text.length > 140 ? v.text.slice(0, 140).replace(/\s+\S*$/, '') + '…' : v.text;
  const n = { title: '◈ ' + v.status, body };
  if (cfg.muted) ev(R, at, 'log', { dev, text: 'Notification muted: ' + n.title });
  else ev(R, at, 'notify', { dev, rec: rec.id, ...n });
}

// cfg = the asking device's settings; cfgs = both (the app shows results from both devices).
function view(cur, now, since, dev) {
  const { R, online } = cur;
  return {
    now, store: db.kind, ai: aiReady(), epoch: R.epoch, dev, cfg: R.cfg[dev], cfgs: R.cfg, recs: R.recs, online,
    events: R.events.filter(e => e.at > since && e.at <= now && (!e.dev || e.dev === dev)),
  };
}

const ops = {
  async check(room, b) {
    const app = String(b.app || ''), why = String(b.trigger || '');
    if (!has(APPS, app)) bad('Unknown app.');
    if (!/^P[012]\b/.test(why)) bad('Unknown trigger.');
    const text = String(b.claim_text || '').trim().slice(0, 600), lang = String(b.language || '').slice(0, 8), ref = String(b.post_ref || '').slice(0, 40);
    if (!text) bad('Nothing to check: the post has no text.');
    const device = devOf(b.device);
    const media = has(MEDIA, b.media) ? b.media : 'post';
    const signals = (Array.isArray(b.signals) ? b.signals : []).filter(x => SIGNALS.includes(x)).slice(0, 5);
    return mutate(room, device, (R, now) => {
      // Each device uses its own settings. On a computer TruthLens works like a browser extension.
      const cfg = device === 'desktop' ? { ...R.cfg.desktop, path: 'ext' } : R.cfg.phone;
      if (!cfg.apps[app]) return { refused: 'TruthLens is not allowed to read ' + app + '-style' + (device === 'desktop' ? ' in this browser. Allow it in TruthLens → Settings → Websites.' : '. Allow it in TruthLens → Settings → App permissions.') };
      if (!allowedTrigger(cfg, app, why)) return { refused: 'Automatic checks are off (share-sheet mode). Use Share.' };
      if (why.startsWith('P2') && !cfg.auto) return { refused: 'Automatic checks are off in TruthLens → Settings.' };
      if (device === 'phone' && media !== 'post' && !cfg.vid && !why.startsWith('P0')) return { refused: 'Short videos and stories are only checked when you share them (TruthLens → Settings).' };
      if (device === 'desktop' && !cfg.btn && why === 'P1 · Check button') return { refused: 'The ◈ Check button is turned off in TruthLens → Settings.' };
      const dup = Object.values(R.recs).find(r => r.ref === ref);
      if (dup) return { rec: dup.id, already: true };
      const sel = cfg.sel.slice(); // a record keeps the 3 sources and the threshold it was checked with
      const id = uid('r'), sent = { claim_text: text, language: lang, media, read_from: signals, trigger: why, app, device, post_ref: ref, sources: sel.map(i => SRCN[i]) };
      R.recs[id] = { id, ref, app, device, media, lang, text, trigger: why, at: now, startAt: now, doneAt: null, sel, thr: cfg.thr, sent };
      ev(R, now, 'log', { text: 'Sent · ' + why });
      return { rec: id };
    });
  },

  // Runs the AI for one record. Called by the page that sent the check; safe to call twice.
  async run(room, b) {
    const id = String(b.rec || ''), dev = devOf(b.dev);
    const first = await mutate(room, dev, (R, now) => {
      const r = R.recs[id];
      if (!r) bad('No such record.', 404);
      if (r.doneAt) return { done: true };
      if (r.runAt && now - r.runAt < RUN_TIMEOUT) return { running: true };
      r.runAt = now;
      return { go: true, rec: clone(r) };
    });
    if (!first.out.go) return first;
    const result = await analyse(first.out.rec);
    return mutate(room, dev, (R, now) => {
      const r = R.recs[id];
      if (!r || r.doneAt) return { ok: true }; // room reset, or finished elsewhere
      r.result = result; r.doneAt = now;
      ev(R, now, 'log', { text: 'Completed · ' + result.status + (result.model ? ' · ' + result.model : '') });
      notify(R, now, r);
      return { ok: true };
    });
  },

  async open(room, b) {
    const id = String(b.rec || ''), dev = devOf(b.dev);
    return mutate(room, dev, (R, now) => {
      if (!R.recs[id]) bad('No such record.', 404);
      ev(R, now, 'open', { dev, rec: id });
      return { ok: true };
    });
  },

  async settings(room, b) {
    const c = b.cfg || {}, dev = devOf(b.dev);
    return mutate(room, dev, (R) => {
      const cfg = R.cfg[dev];
      if (c.apps) for (const a of Object.keys(APPS)) if (a in c.apps) cfg.apps[a] = c.apps[a] ? 1 : 0;
      if ('path' in c) { if (dev !== 'phone') bad('Only the phone has an access mode.'); if (!has(PATHS, c.path)) bad('Unknown path.'); cfg.path = c.path; }
      if ('vid' in c && dev !== 'phone') bad('Only the phone has this setting.');
      if ('btn' in c && dev !== 'desktop') bad('Only the computer has this setting.');
      for (const f of ['auto', 'muted', 'vid', 'btn']) if (f in c) cfg[f] = c[f] ? 1 : 0;
      if ('speed' in c) cfg.speed = Math.max(120, Math.min(360, +c.speed || 240));
      if ('thr' in c) cfg.thr = Math.max(50, Math.min(95, +c.thr || 80));
      if ('sel' in c) {
        const s = [...new Set((c.sel || []).map(Number))].filter(i => i >= 0 && i < SRCN.length);
        if (s.length !== 3) bad('Choose exactly 3 sources.');
        cfg.sel = s;
      }
      return { ok: true };
    });
  },

  async report(room, b) {
    const id = String(b.rec || '');
    return mutate(room, devOf(b.dev), (R, now) => {
      if (!R.recs[id]) bad('No such record.', 404);
      R.recs[id].reported = 1; R.reports++;
      ev(R, now, 'log', { text: 'Wrong-match report stored (not reviewed yet)' });
      return { ok: true };
    });
  },

  async reset(room) {
    return mutate(room, 'phone', (R) => { Object.assign(R, fresh()); return { ok: true }; });
  },
};

export async function handle({ method, op, query = {}, body = {} }) {
  try {
    if (op === 'health') return { status: 200, body: { ok: true, ai: aiReady(), models: MODELS, store: db.kind, library: ARTICLES.length } };
    if (typeof body === 'string') { try { body = JSON.parse(body || '{}'); } catch { bad('Body must be JSON.'); } }
    body = body || {};
    const room = roomName(method === 'GET' ? query.room : body.room), dev = devOf(method === 'GET' ? query.dev : body.dev);
    if (op === 'state') {
      if (method !== 'GET') bad('Use GET.', 405);
      const who = query.who === 'app' || query.who === 'social' ? query.who : null;
      if (who) await db.setex(keys(room, dev)[who], '1', PRESENCE_S);
      const cur = await load(room, dev);
      if (who) cur.online[who] = true;
      return { status: 200, body: view(cur, Date.now(), +query.since || 0, dev) };
    }
    if (!has(ops, op)) bad('Unknown endpoint.', 404);
    if (method !== 'POST') bad('Use POST.', 405);
    const cur = await ops[op](room, body);
    return { status: 200, body: { result: cur.out, ...view(cur, Date.now(), +body.since || 0, dev) } };
  } catch (e) {
    return { status: e.status || 500, body: { error: e.status ? e.message : 'Server error: ' + e.message } };
  }
}
