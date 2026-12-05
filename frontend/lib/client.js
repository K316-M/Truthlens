// Browser-side link to the backend. The pages never talk to each other directly:
// each one POSTs to api/* and polls GET api/state; the backend relays events between them.
import { API_BASE } from './config.js';

const q = new URLSearchParams(location.search);
export const room = (q.get('room') || 'main').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32) || 'main';
export const param = k => q.get(k);
export const pageUrl = (page, extra = {}) => page + '?' + new URLSearchParams({ room, ...extra });

let off = 0, since = 0, epoch = null, first = true, handlers = null, dev = 'phone'; // dev: which device's settings and notifications this page gets
const seen = new Set();
export const now = () => Date.now() + off; // server clock

function apply(j) {
  off = j.now - Date.now();
  if (epoch && j.epoch !== epoch) { location.reload(); return; } // room was reset elsewhere
  epoch = j.epoch;
  for (const e of j.events || []) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    if (!first) handlers.onEvent(e); // don't replay old notifications when a page first opens
  }
  first = false;
  since = j.now - 4000; // overlap a little; duplicates are dropped by id
  handlers.onState(j);
}

export async function post(op, body = {}) {
  const r = await fetch(API_BASE + 'api/' + op, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ room, dev, since, ...body }) });
  const j = await r.json().catch(() => ({ error: 'Bad response (' + r.status + ')' }));
  if (j.error) throw new Error(j.error);
  apply(j);
  return j.result;
}

export function connect(who, h, device = 'phone') {
  handlers = h; dev = device;
  const tick = async () => {
    try {
      const r = await fetch(API_BASE + 'api/state?' + new URLSearchParams({ room, who, dev, since }), { cache: 'no-store' });
      const j = await r.json();
      if (j.error) throw new Error(j.error);
      apply(j); h.onStatus && h.onStatus(null, j);
    } catch (e) { h.onStatus && h.onStatus(e); }
    setTimeout(tick, document.hidden ? 5000 : 1000);
  };
  tick();
}
