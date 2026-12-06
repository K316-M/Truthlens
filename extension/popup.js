import { getSettings, saveSettings, history, api, look, esc, ago, SITE_NAME } from './shared.js';

const $ = id => document.getElementById(id);
const s = await getSettings();

$('auto').checked = s.auto;
const sub = () => $('autosub').textContent = $('auto').checked ? 'News posts you stop on are checked after you have had time to read them.' : 'Off: only ◈ Check and “Check with Truthlens” (right-click) send posts.';
sub();
if (!s.consent) $('autosub').textContent = 'Not started: nothing is sent yet. Open Settings, read what is sent, then press Start.';
$('auto').onchange = async () => { await saveSettings({ auto: $('auto').checked }); sub(); };
const on = Object.entries(s.sites).filter(([, v]) => v).map(([k]) => SITE_NAME[k]);
$('sites').textContent = on.length ? on.join(' and ') + ' (change in Settings)' : 'No sites allowed — Truthlens reads nothing. Allow sites in Settings.';

const h = (await history()).slice(0, 5);
$('list').innerHTML = h.length ? h.map(e => { const l = look(e.result); return `<button class="li" data-id="${esc(e.id)}"><span class="si ${l.cls}" aria-hidden="true">${l.ic}</span><span class="tx"><span class="t1"><span>${esc(l.label)}</span><small>${esc(ago(e.at))}</small></span><span class="t2">${esc(e.text)}</span><span class="t3">${esc(SITE_NAME[e.site] || e.site)}${e.unread ? ' · new' : ''}</span></span></button>`; }).join('')
  : '<div class="empty">No checks yet. Open Facebook or Instagram and stay on a news post, or press ◈ Check on it.</div>';
$('list').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { chrome.runtime.sendMessage({ type: 'open', id: b.dataset.id }); window.close(); } };
$('all').onclick = () => { chrome.tabs.create({ url: chrome.runtime.getURL('result.html') }); window.close(); };
$('opts').onclick = () => { chrome.runtime.openOptionsPage(); window.close(); };

try { const j = await api(s, 'health'); $('conn').textContent = j.ai ? '● Connected' : '● Connected · keywords only'; }
catch { $('conn').textContent = '○ Server not reachable'; $('conn').title = s.backend; }
