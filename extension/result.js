// Results: the list, or one result with the conclusion first and the evidence after it.
import { history, look, esc, ago, STATE, SITE_NAME, SRC_COL, domain } from './shared.js';

const $ = id => document.getElementById(id);
const LINKS = [['Sebenarnya.my (government fact-check portal)', 'https://sebenarnya.my/'], ['Bernama', 'https://www.bernama.com/'], ['Google Fact Check Explorer', 'https://toolbox.google.com/factcheck/explorer']];
const day = t => t ? new Date(t).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
$('optlink').onclick = e => { e.preventDefault(); chrome.runtime.openOptionsPage(); };

function listHTML(h) {
  if (!h.length) return '<div class="empty"><b>No checks yet</b><br>Open Facebook or Instagram and stay on a news post, or press ◈ Check on it.</div>';
  return '<p class="sec">Results in this browser · ' + h.length + '</p><div class="group">' + h.map(e => {
    const l = look(e.result);
    return `<a class="li" href="?id=${encodeURIComponent(e.id)}"><span class="si ${l.cls}" aria-hidden="true">${l.ic}</span><span class="tx"><span class="t1"><span>${esc(l.label)}</span><small>${esc(ago(e.at))}</small></span><span class="t2">${esc(e.text)}</span><span class="t3">${esc(SITE_NAME[e.site] || e.site)}${e.result?.cached ? ' · answered from cache' : ''}</span></span></a>`;
  }).join('') + '</div>';
}

function detailHTML(e) {
  const r = e.result || {}, l = look(r);
  let h = '<p><a href="result.html">‹ All results</a></p>';
  h += `<div class="hero ${l.cls}"><span class="si big ${l.cls}" aria-hidden="true">${l.ic}</span><div><p class="h1">${esc(r.error ? 'Could not check this post' : r.status)}</p><p style="margin:0">${esc(r.error ? r.error + ' Check the server address in Settings, then press ◈ Check again.' : r.text)}</p>
    <div class="meta">${esc(SITE_NAME[e.site] || e.site)} · ${esc(day(e.at))} · ${r.mode === 'ai' ? 'compared by AI' : r.mode === 'keyword' ? 'keyword match only' : ''} · comparison, not a verdict</div></div></div>`;
  h += `<p class="sec">The post</p><div class="quote">“${esc(e.text)}”</div>`;
  if (r.claim && r.mode === 'ai' && r.claim !== e.text) h += `<p class="sec">The claim Truthlens compared</p><div class="quote">${esc(r.claim)}${r.claim_en && r.claim_en !== r.claim ? '<div class="t3">' + esc(r.claim_en) + '</div>' : ''}</div>`;
  if (r.sources?.length) {
    h += '<p class="sec">What your 3 sources say</p><div class="group">' + r.sources.map(s => {
      const p = STATE[s.state] || STATE.none;
      const said = s.says ? 'Says: ' + esc(s.says) : '';
      const link = /^https?:\/\//i.test(s.link || '') ? s.link : null; // never javascript: or other schemes
      const head = s.title ? (link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a>` : esc(s.title)) + `${s.published ? ' · ' + esc(day(s.published)) : ''}` : s.state === 'down' ? 'Its feed could not be read just now.' : 'No similar headline in its recent news.';
      const open = link ? `<a class="btn open" href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open the article on ${esc(domain(link))} ↗</a>` : '';
      const extra = s.difference ? '<span class="t3"><b>Differs:</b> ' + esc(s.difference) + '</span>' : '';
      const conf = s.confidence != null ? '<span class="t3">Match confidence ' + s.confidence.toFixed(2) + '</span>' : s.keyword_score != null ? '<span class="t3">Keyword overlap ' + s.keyword_score.toFixed(2) + ' (details not compared)</span>' : '';
      return `<div class="li"><span class="sav" style="background:${SRC_COL[s.id] || '#37474f'}" aria-hidden="true">${esc(s.name[0])}</span><span class="tx"><span class="t1"><span>${esc(s.name)}</span></span>${said ? '<span class="t3">' + said + '</span>' : ''}<span class="t3">${head}</span>${extra}${conf}${open}</span><span class="pill ${p[0]}">${p[1]}</span></div>`;
    }).join('') + '</div>';
    if (r.status?.startsWith('Sources disagree')) h += '<p class="note">Each source is shown — Truthlens does not pick a winner. Early reports often change; check again later.</p>';
  }
  if (r.notes?.length) h += '<p class="note">' + r.notes.map(esc).join('<br>') + '</p>';
  if (r.error || /^(Not found|Possible|Found in|Sources unavailable)/.test(r.status || '')) h += '<p class="sec">Check it yourself</p><div class="group">' + LINKS.map(x => `<a class="li" href="${x[1]}" target="_blank" rel="noopener noreferrer"><span class="tx">${esc(x[0])}</span><span>↗</span></a>`).join('') + '</div>';
  h += `<p class="sec">Privacy</p><div class="group"><div class="li" style="display:block"><details><summary>What was sent to the Truthlens server</summary><p class="t3">Only the request below (plus a random id for rate limits). Not sent: your name or account, the page address, pictures.</p><pre>${esc(JSON.stringify(e.sent || {}, null, 1))}</pre></details></div></div>`;
  return h;
}

async function render() {
  const h = await history(), id = new URLSearchParams(location.search).get('id'), e = id && h.find(x => x.id === id);
  $('app').innerHTML = e ? detailHTML(e) : listHTML(h);
  if (e?.unread) { e.unread = false; await chrome.storage.local.set({ hist: h }); chrome.runtime.sendMessage({ type: 'read-one' }).catch(() => {}); }
  document.title = 'Truthlens · ' + (e ? look(e.result).label : 'Results');
}
chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.hist) render(); });
render();
