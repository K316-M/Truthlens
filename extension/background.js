// Service worker: one check at a time, results stored locally and delivered as notifications.
import { getSettings, clientId, history, api, look, SITE_NAME } from './shared.js';

const MAX_HIST = 100, REUSE_MS = 30 * 60e3;
const queue = [];
let busy = false;

const norm = s => s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
async function keyOf(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(norm(text)));
  return [...new Uint8Array(d)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}

async function saveEntry(e) {
  const h = (await history()).filter(x => x.id !== e.id);
  h.unshift(e);
  await chrome.storage.local.set({ hist: h.slice(0, MAX_HIST) });
}
async function badge() {
  const n = (await history()).filter(e => e.unread).length;
  await chrome.action.setBadgeBackgroundColor({ color: '#2659c9' });
  await chrome.action.setBadgeText({ text: n ? String(Math.min(n, 99)) : '' });
}

// text, lang, site, trigger ('auto' | 'button' | 'selection'). Returns what happened, for the page's small note.
async function enqueue(job) {
  const key = await keyOf(job.text);
  const recent = (await history()).find(e => e.key === key && Date.now() - e.at < REUSE_MS && !e.result?.error);
  if (recent) {
    if (job.trigger !== 'auto') notify(recent, true);
    return { state: 'done', id: recent.id, label: look(recent.result).label };
  }
  if (queue.some(j => j.key === key) || busy?.key === key) return { state: 'queued' };
  const state = busy ? 'queued' : 'sent';
  queue.push({ ...job, key });
  run();
  return { state };
}

async function run() {
  if (busy) return;
  while (queue.length) {
    const job = busy = queue.shift();
    const s = await getSettings();
    const entry = { id: crypto.randomUUID(), key: job.key, at: Date.now(), site: job.site, trigger: job.trigger, text: job.text.slice(0, 1500), lang: job.lang, unread: true };
    entry.sent = { text: entry.text, lang: job.lang || '', sources: s.sources, threshold: s.threshold };
    try {
      entry.result = await api(s, 'check', { ...entry.sent, client: await clientId() });
    } catch (e) {
      entry.result = { error: e.message };
    }
    // Automatic checks that turn out not to be news are kept quiet.
    if (entry.result.not_news && job.trigger === 'auto') entry.unread = false;
    await saveEntry(entry);
    await badge();
    if (entry.unread) notify(entry);
    // Tell the page the result is in, so its ◈ Check button turns into "✓ Checked".
    if (job.tab != null) chrome.tabs.sendMessage(job.tab, { type: 'result', token: job.token, id: entry.id, label: look(entry.result).label, error: entry.result.error || '' }).catch(() => {});
  }
  busy = false;
}

async function notify(e, again = false) {
  const s = await getSettings();
  if (!s.notify) return;
  const r = e.result || {}, l = look(r);
  const title = '◈ ' + (r.error ? 'Truthlens could not check this post' : r.status);
  let body = r.error ? r.error + (/fetch|network/i.test(r.error) ? ' — is the Truthlens server reachable? See Settings.' : '') : r.text || '';
  if (body.length > 150) body = body.slice(0, 150).replace(/\s+\S*$/, '') + '…';
  chrome.notifications.create(e.id + (again ? ':' + Date.now() : ''), {
    type: 'basic', iconUrl: 'icons/128.png', title, message: body,
    contextMessage: (SITE_NAME[e.site] || e.site) + ' · ' + l.label + (again ? ' · checked earlier' : ''), priority: 0,
  });
}

async function openResult(id) {
  const h = await history(), e = h.find(x => x.id === id);
  if (e && e.unread) { e.unread = false; await chrome.storage.local.set({ hist: h }); await badge(); }
  await chrome.tabs.create({ url: chrome.runtime.getURL('result.html' + (id ? '?id=' + encodeURIComponent(id) : '')) });
}

chrome.notifications.onClicked.addListener(nid => { chrome.notifications.clear(nid); openResult(nid.split(':')[0]); });

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  if (m?.type === 'check' && typeof m.text === 'string' && m.text.trim().length >= 12) {
    (async () => {
      if (!(await getSettings()).consent) { chrome.runtime.openOptionsPage(); return { state: 'setup' }; } // nothing is sent before Start
      return enqueue({ text: m.text.trim(), lang: m.lang, site: m.site, trigger: m.trigger === 'auto' ? 'auto' : 'button', tab: sender.tab?.id, token: typeof m.token === 'string' ? m.token : '' });
    })().then(reply, e => reply({ state: 'error', error: e.message }));
    return true;
  }
  if (m?.type === 'setup') { chrome.runtime.openOptionsPage(); return false; }
  if (m?.type === 'open') { openResult(m.id); return false; }
  if (m?.type === 'read-one') { badge(); return false; }
  if (m?.type === 'read') { (async () => { const h = await history(); h.forEach(e => e.unread = false); await chrome.storage.local.set({ hist: h }); await badge(); reply(true); })(); return true; }
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  chrome.contextMenus.create({ id: 'tl-check', title: 'Check with Truthlens', contexts: ['selection'] });
  if (reason === 'install') chrome.runtime.openOptionsPage();
});
chrome.contextMenus.onClicked.addListener(info => {
  const t = (info.selectionText || '').trim();
  if (info.menuItemId !== 'tl-check') return;
  if (t.length >= 12) getSettings().then(s => s.consent ? enqueue({ text: t, lang: '', site: 'selection', trigger: 'selection' }) : chrome.runtime.openOptionsPage());
  if (t.length < 12) return chrome.notifications.create({ type: 'basic', iconUrl: 'icons/128.png', title: '◈ Select a little more text', message: 'Select the sentence with the news claim, then choose “Check with Truthlens”.' });
});
chrome.runtime.onStartup.addListener(badge);
