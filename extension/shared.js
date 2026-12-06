// Shared by the service worker, popup, options and result pages (ES module).

// Where the Truthlens API runs. Change it in Settings → Advanced, or here before packaging.
export const DEFAULT_BACKEND = 'https://truthlens-vert-seven.vercel.app';

export const DEFAULTS = {
  sites: { facebook: true, instagram: true, demo: true },
  consent: false,    // nothing is sent until the user has read what is sent and pressed Start (settings page)
  auto: true,        // check a news post once you have had time to read it
  btn: true,         // show ◈ Check on posts recognised as news
  speed: 240,        // reading speed, words per minute
  sources: ['bernama', 'fmt', 'bharian'],
  threshold: 0.8,
  notify: true,
  backend: DEFAULT_BACKEND,
};

export async function getSettings() {
  const { tl } = await chrome.storage.sync.get('tl');
  return { ...DEFAULTS, ...(tl || {}), sites: { ...DEFAULTS.sites, ...(tl?.sites || {}) } };
}
export async function saveSettings(patch) {
  const s = { ...(await getSettings()), ...patch };
  await chrome.storage.sync.set({ tl: s });
  return s;
}

// A random id for rate limits only. Not linked to any account.
export async function clientId() {
  let { cid } = await chrome.storage.local.get('cid');
  if (!cid) { cid = 'x' + crypto.randomUUID().replace(/-/g, ''); await chrome.storage.local.set({ cid }); }
  return cid;
}

export async function history() { return (await chrome.storage.local.get('hist')).hist || []; }

export const api = async (s, path, body) => {
  const r = await fetch(s.backend.replace(/\/+$/, '') + '/api/v1/' + path, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return j;
};

// Status vocabulary: icon + colour + words, never colour alone. Never "true" or "false".
export function look(res) {
  if (!res) return { ic: '…', cls: 'mut', label: 'Checking…' };
  if (res.error) return { ic: '!', cls: 'mut', label: 'Could not check' };
  const s = res.status || '';
  if (res.not_news) return { ic: '–', cls: 'mut', label: 'No news claim' };
  if (s.startsWith('Consistent')) return { ic: '✓', cls: 'ok', label: 'Consistent' };
  if (s.startsWith('Sources disagree')) return { ic: '≠', cls: 'bad', label: 'Details differ' };
  if (s.startsWith('Not found')) return { ic: '?', cls: 'warn', label: 'Not found yet' };
  if (s.startsWith('Sources unavailable')) return { ic: '!', cls: 'mut', label: 'Sources unavailable' };
  return { ic: '~', cls: 'warn', label: 'Needs a look' };
}
export const STATE = { ok: ['ok', '✓ Reports it'], diff: ['bad', '≠ Reports differently'], low: ['warn', '? Possible match'], none: ['mut', '✗ No report found'], down: ['mut', '! Feed unavailable'] };
export const SITE_NAME = { facebook: 'Facebook', instagram: 'Instagram', demo: 'Truthlens test site', selection: 'Selected text' };
// "bernama.com" from an article link, for "Open article on …".
export const domain = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const ago = t => { const m = Math.round((Date.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : new Date(t).toLocaleDateString(); };
export const SRC_COL = { bernama: '#00695c', fmt: '#1565c0', nst: '#37474f', malaymail: '#6a1b9a', malaysiakini: '#ef6c00', bharian: '#2e7d32', hmetro: '#c62828', utusan: '#4e342e', kosmo: '#ad1457', sinarharian: '#283593' };
