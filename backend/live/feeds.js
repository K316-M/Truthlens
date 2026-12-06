// Reads each outlet's RSS feeds and keeps a rolling 7-day archive of headlines in the store,
// so a claim can still be matched after it has dropped off the live feed.
import { mget, setex } from '../store.js';
import { parseFeed } from './rss.js';
import { byId } from './sources.js';

const UA = process.env.TL_USER_AGENT || 'Truthlens/0.1 (news comparison; RSS reader)';
const FRESH_MS = 10 * 60e3, KEEP_MS = 7 * 24 * 3600e3, MAX_ITEMS = 400, TIMEOUT_MS = 6000;
const key = id => 'tl:feed:' + id;

async function fetchText(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.5' }, signal: ctl.signal, redirect: 'follow' });
    const text = await r.text();
    // Some feeds answer with an error status but still send valid items, so judge by the content.
    if (!/<(item|entry)[\s>]/i.test(text)) throw new Error('HTTP ' + r.status + ', no items');
    return text;
  } finally { clearTimeout(t); }
}

// Merge new items into the archive: newest first, de-duplicated by link, older than 7 days dropped.
export function merge(old, fresh, now = Date.now()) {
  const seen = new Set(), out = [];
  for (const it of [...fresh.map(x => ({ ...x, seen: x.seen || now })), ...old]) {
    if (seen.has(it.link)) continue; seen.add(it.link);
    if (now - (it.published || it.seen) > KEEP_MS) continue;
    out.push(it);
  }
  return out.sort((a, b) => (b.published || b.seen) - (a.published || a.seen)).slice(0, MAX_ITEMS);
}

// Returns { [id]: { items, fetched, error } } for the requested sources, refreshing any that are stale.
export async function getFeeds(ids, { now = Date.now(), fetcher = fetchText } = {}) {
  const raw = await mget(ids.map(key));
  const arch = Object.fromEntries(ids.map((id, i) => { try { return [id, JSON.parse(raw[i]) || null]; } catch { return [id, null]; } }));
  await Promise.all(ids.map(async id => {
    const a = arch[id] || { items: [], fetched: 0 };
    if (now - a.fetched < FRESH_MS && a.items.length) { arch[id] = a; return; }
    const res = await Promise.allSettled(byId[id].feeds.map(u => fetcher(u).then(parseFeed)));
    const fresh = res.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .map(x => x.published > now + 15 * 60e3 ? { ...x, published: x.published - 8 * 3600e3 } : x); // MYT (UTC+8) written as UTC
    const failed = res.filter(r => r.status === 'rejected').map(r => r.reason?.message || 'failed');
    // If every feed failed, keep the old archive and retry in a minute rather than hammering the outlet.
    const next = fresh.length ? { items: merge(a.items, fresh, now), fetched: now } : { items: a.items, fetched: now - FRESH_MS + 60e3, error: failed.join('; ') };
    arch[id] = next;
    try { await setex(key(id), JSON.stringify(next), Math.ceil(KEEP_MS / 1000)); } catch { /* storage is a cache only */ }
  }));
  return arch;
}
