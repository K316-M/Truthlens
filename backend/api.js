// All server logic. Used by api/[op].js on Vercel and by server.js locally.
//   GET  /api/state?room=R&who=social|app&dev=phone|desktop&since=ms   → room snapshot + new events for that device
//   POST /api/check     social page → server: a post to check
//   POST /api/open      social page → app page: open a record's details
//   POST /api/settings  app page → server: settings of ONE device (dev); the other device keeps its own
//   POST /api/advance   app page: simulate the next re-check of a claim
//   POST /api/report    app page: "wrong match" report
//   POST /api/reset     either page: wipe the room
import { C, DEF_CFG, APPS, PATHS, SRCN, MEDIA, SIGNALS, CHECK_MS, notifText, verdict, allowedTrigger, STEPS } from '../frontend/lib/logic.js';
import * as db from './store.js';

const MAX_EVENTS = 60, MAX_RECS = 60, PRESENCE_S = 8;
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const clone = x => JSON.parse(JSON.stringify(x));
const devOf = x => x === 'desktop' ? 'desktop' : 'phone';
const fresh = (epoch = uid('e')) => ({ epoch, cfg: clone(DEF_CFG), recs: {}, late: {}, steps: {}, cache: {}, busyUntil: 0, events: [], reports: 0 });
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
// A result is announced only on the device that ran the check, using that device's settings.
function notify(R, at, recId, k) {
  const r = R.recs[recId], dev = devOf(r && r.device), cfg = R.cfg[dev], n = notifText(k, cfg, R.late, r && r.sel);
  if (cfg.muted) ev(R, at, 'log', { dev, text: 'Notification muted: ' + n.title });
  else ev(R, at, 'notify', { dev, rec: recId, ...n });
}

// cfg = the asking device's settings; cfgs = both (the app shows results from both devices).
function view(cur, now, since, dev) {
  const { R, online } = cur;
  return {
    now, store: db.kind, epoch: R.epoch, dev, cfg: R.cfg[dev], cfgs: R.cfg, recs: R.recs, late: R.late, steps: R.steps, online,
    events: R.events.filter(e => e.at > since && e.at <= now && (!e.dev || e.dev === dev)), // future-dated events (check completes later) wait until due
  };
}

const ops = {
  async check(room, b) {
    const k = String(b.claim_key || ''), app = String(b.app || ''), why = String(b.trigger || '');
    if (!has(C, k)) bad('Unknown claim. Non-news posts are filtered on the device and never sent.');
    if (!has(APPS, app)) bad('Unknown app.');
    if (!/^P[012]\b/.test(why)) bad('Unknown trigger.');
    const text = String(b.claim_text || '').slice(0, 500), lang = String(b.language || '').slice(0, 8), ref = String(b.post_ref || '').slice(0, 40);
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
      const sel = cfg.sel.slice(), ck = k + '|' + sel.join(','); // a record keeps the 3 sources it was checked against; cache is per claim + sources
      const id = uid('r'), sent = { claim_text: text, language: lang, media, read_from: signals, trigger: why, app, device, post_ref: ref, sources: sel.map(i => SRCN[i]) };
      const rec = { id, ref, claim: k, app, device, media, lang, text, trigger: why, at: now, sel, sent };
      const pending = Object.values(R.recs).find(r => r.claim === k && r.doneAt > now && !r.cached && String(r.sel) === String(sel));
      if (pending) { // same claim already being checked: join that job
        Object.assign(rec, { startAt: pending.startAt, doneAt: pending.doneAt, joined: true });
        ev(R, now, 'log', { text: 'Same claim already in the queue — joined that check' });
      } else if (R.cache[ck] && R.cache[ck] <= now) { // semantic-cache stand-in
        Object.assign(rec, { startAt: now, doneAt: now, cached: true });
        ev(R, now, 'log', { text: 'Cache hit (' + lang + ') — same claim checked before' });
      } else {
        const fast = why.startsWith('P0'), start = Math.max(now, R.busyUntil);
        Object.assign(rec, { startAt: start, doneAt: start + CHECK_MS * (fast ? .5 : 1) });
        R.busyUntil = rec.doneAt; R.cache[ck] = rec.doneAt;
        ev(R, now, 'log', { text: (start > now ? 'Queued (one check at a time) · ' : 'Running · ') + why });
        ev(R, rec.doneAt, 'log', { text: 'Completed · ' + verdict(k, cfg, R.late, sel).status });
      }
      R.recs[id] = rec;
      notify(R, rec.doneAt, id, k);
      return { rec: id };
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

  async advance(room, b) {
    const k = String(b.claim || '');
    if (!has(C, k) || !C[k].later) bad('This claim has no re-check schedule.');
    return mutate(room, devOf(b.dev), (R, now) => {
      const recs = Object.values(R.recs).filter(r => r.claim === k && r.doneAt <= now).sort((a, b) => b.at - a.at);
      if (!recs.length) bad('Finish the first check before simulating re-checks.');
      const st = R.steps[k] || 0;
      if (R.late[k]) return { ok: true };
      if (st < 2) { R.steps[k] = st + 1; ev(R, now, 'log', { text: 'Re-check ' + STEPS[st] + ': no change → no notification sent' }); }
      else { R.late[k] = 1; R.steps[k] = 3; ev(R, now, 'log', { text: 'Re-check ' + STEPS[2] + ': final result' }); for (const d of new Set(recs.map(r => devOf(r.device)))) notify(R, now, recs.find(r => devOf(r.device) === d).id, k); } // tell each device that checked it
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
    if (!ops[op]) bad('Unknown endpoint.', 404);
    if (method !== 'POST') bad('Use POST.', 405);
    const cur = await ops[op](room, body);
    return { status: 200, body: { result: cur.out, ...view(cur, Date.now(), +body.since || 0, dev) } };
  } catch (e) {
    return { status: e.status || 500, body: { error: e.status ? e.message : 'Server error: ' + e.message } };
  }
}
