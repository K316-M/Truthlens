// The Truthlens app, shown in the Truthlens window of desktop.html: Alerts, Settings, and AI & data.
// mountApp(root, ...) draws it into root; the desktop page passes in every server snapshot.
import { SRC, MEDIA, LINKS, progress, resultOf } from './logic.js';

const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const clock = t => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/* ---- status vocabulary: icon + colour + words, never colour alone ---- */
function look(r, n) {
  const pr = progress(r, n);
  if (pr.state !== 'done') return { ic: '<span class="spin"></span>', cls: 'mut', label: 'Checking…', pr };
  const v = resultOf(r, n), s = v.status;
  const m = s.startsWith('Consistent') ? ['✓', 'ok', 'Consistent'] : s.startsWith('Sources') ? ['≠', 'bad', 'Details differ'] : s.startsWith('Not found') ? ['?', 'warn', 'Not found yet'] : s.startsWith('Could not') ? ['!', 'mut', 'Not checked'] : s.startsWith('No news') ? ['–', 'mut', 'No claim found'] : ['~', 'warn', 'Needs a look'];
  return { ic: m[0], cls: m[1], label: m[2], v, pr };
}
const KIND = { post: 'post', reel: '▶ short video', story: '◔ story' };
const where = r => (r.media && r.media !== 'post' ? KIND[r.media] + ' · ' : '') + esc(r.app) + '-style';
const sav = i => '<span class="sav" style="background:' + SRC[i].col + '" aria-hidden="true">' + SRC[i].av + '</span>';
const row = (main, sub, ctl, lead = '') => '<label class="li">' + lead + '<span class="tx"><span class="t1"><span>' + main + '</span></span>' + (sub ? '<span class="t3">' + sub + '</span>' : '') + '</span>' + ctl + '</label>';

const ABOUT = `<div class="view about"><h2>AI approach &amp; data sources</h2>
<p class="note" style="margin:0 4px 10px">Licences are our understanding — confirm current terms before relying on them.</p>
<h3>What AI does</h3><div class="group">
<div class="li"><span class="num">1</span><div><b>News or not?</b><p>Small multilingual classifier on the device (candidate: DistilBERT-multilingual, Apache-2.0). Cheap and private: most posts are filtered before any network call.</p><div class="lim">Limit: satire and opinion can be misclassified.</div></div></div>
<div class="li"><span class="num">2</span><div><b>Claim extraction</b><p>An LLM via API (Google Gemini, Google's API terms) turns a messy post into one checkable sentence, schema-constrained. Handles slang and EN/MS/ZH mixes.</p><div class="lim">Limit: can hallucinate; only the extracted claim is sent.</div></div></div>
<div class="li"><span class="num">3</span><div><b>Semantic retrieval</b><p>Multilingual embeddings (candidate: multilingual-e5-small, MIT) over partner headlines, so the same claim in other words or languages still matches.</p><div class="lim">Limit: similarity ≠ truth; the threshold needs labelled data.</div></div></div>
<div class="li"><span class="num">4</span><div><b>Short videos and stories</b><p>On the device: OCR reads text drawn on frames, speech-to-text (candidate: Whisper small, MIT) transcribes what is said, and the caption is added. Only the one-sentence claim leaves the device. Stories are checked after a few seconds on screen because they move on by themselves.</p><div class="lim">Limit: heavy on battery; music, slang and code-switching lower transcript quality. Simulated in this prototype.</div></div></div>
<div class="li"><span class="num">5</span><div><b>Detail comparison</b><p>LLM/NLI compares numbers, dates and places in the retrieved snippets — e.g. “2 injured” vs “12 injured”.</p><div class="lim">Limit: must cite source text; low confidence ⇒ “possible match”, never “verified”.</div></div></div></div>
<h3>What is sent for each check</h3><div class="group">
<div class="li"><div><b>Sent</b><p>The post's text (for videos and stories: one sentence made on the device), its language, the site, which parts were read (names only, e.g. “post text”), how the check started, your 3 chosen outlets, and an id for the post so it is not checked twice.</p></div></div>
<div class="li"><div><b>Never sent</b><p>Screenshots, photos, videos, camera or microphone, your username or profile, other posts, browsing history. Posts that are not news are not sent at all.</p></div></div></div>
<h3>Data sources</h3><div class="group">
<div class="li"><div><b>Partner news feeds</b><p>3 user-chosen outlets: headline, snippet, time, link via licensed API/RSS. No full articles. Assumption — no agreement signed yet. The outlet names shown are parodies.</p></div></div>
<div class="li"><div><b>Fact-check data</b><p>Google Fact Check Tools API (ClaimReview), subject to Google terms and quotas; Sebenarnya.my — link-out only unless permitted.</p></div></div>
<div class="li"><div><b>Official portals</b><p>Ministries, Bernama: link-out references for checking it yourself.</p></div></div>
<div class="li"><div><b>Evaluation set</b><p>Small labelled EN/MS/ZH claim set built by the team — not built yet.</p></div></div>
<div class="li"><div><b>This demo</b><p>The posts, pages, events and outlet names are invented. Photos are stock photos from Unsplash (Unsplash License). Checks are done in real time by the Truthlens back end with the Google Gemini API, which compares each post with a public test news library of invented articles (backend/news-library.js), not with live news. Full list of sources and photographers: <a href="https://github.com/K316-M/Truthlens#data-sources-and-credits" target="_blank" rel="noopener">Data sources and credits</a>.</p></div></div></div>
<h3>Key limitations</h3><div class="group"><div class="li"><div><p>Coverage gaps (new or local news ≠ false) · possible outlet bias · matching errors · seconds-to-minutes latency · video and stories need on-device OCR and speech-to-text (simulated here) · platform terms and browser permissions limit what an extension may read · legal review needed for publisher partnerships and wording.</p></div></div></div></div>`;

// root: an empty element. post(op, body): the server link from client.js. now(): server clock. room: the room name.
export function mountApp(root, { post, now, room, log = () => {} }) {
  root.innerHTML = '<nav class="tabs"><button data-t="alerts"><i>🔔</i>Alerts</button><button data-t="settings"><i>⚙</i>Settings</button><button data-t="about"><i>ⓘ</i>AI &amp; data</button></nav><div class="abody"></div>';
  const body = root.querySelector('.abody'), tabs = root.querySelector('.tabs');
  let D = null, sig = '';
  const ui = { tab: 'alerts', detail: null, msg: '', flash: null, filter: 'all', sel: null };
  const shown = () => root.offsetParent !== null; // the window is open
  const wide = () => root.clientWidth >= 640;
  const thrOf = r => (r.thr || D.cfg.thr) / 100; // the threshold the check was run with
  async function send(op, b) { try { return await post(op, b); } catch (e) { ui.msg = e.message; sig = ''; render(); log('Error: ' + e.message); } }

  /* ---- alerts (inbox) ---- */
  function listHTML() {
    const recs = Object.values(D.recs).sort((a, b) => b.at - a.at), n = now();
    if (!recs.length) return '<div class="view"><div class="empty"><div class="si mut">◈</div><b>No checks yet</b><br><small>Scroll the site in the browser and stay on a news post, watch a Reel, or open a story.</small></div></div>';
    const L = recs.map(r => [r, look(r, n)]), isAttn = l => l.cls === 'warn' || l.cls === 'bad';
    const list = L.filter(([, l]) => ui.filter === 'all' || (ui.filter === 'attn' ? isAttn(l) : l.cls === 'ok'));
    const chip = (k, t, c) => '<button data-filter="' + k + '" class="' + (ui.filter === k ? 'on' : '') + '" aria-pressed="' + (ui.filter === k) + '">' + t + ' · ' + c + '</button>';
    return '<div class="view"><div class="chips">' + chip('all', 'All', L.length) + chip('attn', 'Needs a look', L.filter(([, l]) => isAttn(l)).length) + chip('ok', 'Consistent', L.filter(([, l]) => l.cls === 'ok').length) + '</div>'
      + (list.length ? '<div class="group">' + list.map(([r, l]) => '<button class="li' + (ui.flash === r.id ? ' flash' : '') + (ui.detail === r.id ? ' sel' : '') + '" data-id="' + r.id + '"><span class="si ' + l.cls + '" aria-hidden="true">' + l.ic + '</span><span class="tx"><span class="t1"><span>' + l.label + '</span><small>' + clock(r.at) + '</small></span><span class="t2">' + esc(r.text) + '</span><span class="t3">' + where(r) + (r.cached ? ' · answered from cache' : '') + '</span></span></button>').join('') + '</div>'
        : '<p class="note">Nothing in this filter.</p>') + '</div>';
  }

  /* ---- detail: conclusion first, then evidence ---- */
  // One row per chosen source, from the AI's answer stored with the record (v = null while checking).
  function srcRows(r, v) {
    return (r.sel || D.cfg.sel).map(si => {
      const name = SRC[si].name, line = (t3, pill) => '<div class="li src">' + sav(si) + '<span class="tx"><span class="t1"><span>' + esc(name) + '</span></span><span class="t3">' + t3 + '</span></span>' + pill + '</div>';
      if (!v) return line('Checking…', '<span class="spin"></span>');
      if (v.error) return line('Not compared', '<span class="pill mut">– Not checked</span>');
      const s = (v.sources || []).find(x => x.src === si) || { state: 'none' };
      const p = { ok: ['ok', '✓ Reports it'], none: ['mut', '✗ No report'], diff: ['bad', '≠ Reports differently'], low: ['warn', '? Low confidence'] }[s.state] || ['mut', '✗ No report'];
      const t3 = s.state === 'none' ? 'No article about this found' : (s.says ? 'Says: ' + esc(s.says) + ' · ' : '') + 'AI confidence ' + (+s.similarity).toFixed(2) + (s.title && s.title !== s.says ? '<br>Article: “' + esc(s.title) + '”' : '');
      return line(t3, '<span class="pill ' + p[0] + '">' + p[1] + '</span>');
    }).join('');
  }
  function detailHTML(r) {
    const l = look(r, now()), done = l.pr.state === 'done', v = done ? l.v : null;
    let h = '<div class="view">' + (wide() ? '' : '<button class="back" data-back>‹ Alerts</button>');
    h += '<div class="hero ' + l.cls + (ui.flash === r.id ? ' flash' : '') + '"><span class="si big ' + l.cls + '" aria-hidden="true">' + l.ic + '</span><div><p class="h1">' + (done ? esc(l.v.status) : 'Checking your 3 sources…') + '</p><p>'
      + (done ? esc(l.v.text) : 'The AI is reading the post and comparing it with what your 3 sources report.') + '</p>'
      + '<div class="meta">' + where(r) + ' · ' + clock(r.at) + ' · ' + (done ? 'comparison, not a verdict' : 'started by ' + esc(r.trigger.replace(/^P\d · /, '').toLowerCase())) + '</div></div></div>';
    const kind = MEDIA[r.media] || 'post', reads = (r.sent && r.sent.read_from) || [];
    h += '<p class="sec">' + (kind === 'post' ? 'The post' : 'The claim in this ' + kind) + '</p><div class="quote">“' + esc(r.text) + '”<div class="t3">Language: ' + esc(r.lang) + ' · seen on ' + where(r) + '</div>'
      + (reads.length ? '<div class="reads" title="Read on the device; only the extracted claim was sent">' + reads.map(x => '<span>' + esc(x) + '</span>').join('') + '</div>' : '') + '</div>';
    if (kind !== 'post') h += '<p class="note">' + (r.media === 'reel' ? 'Truthlens turned what is said and written in the video into one sentence on the device. The video itself was not sent.' : 'Stories disappear after a few seconds, so Truthlens read the text on screen and sent you the result as a notification.') + '</p>';
    if (v && v.claim) h += '<p class="note">Claim the AI compared: “' + esc(v.claim) + '”</p>';
    h += '<p class="sec">What your 3 sources say</p><div class="group">' + srcRows(r, v) + '</div>';
    if (v && v.diff_type) h += '<p class="note">Difference: ' + esc(v.diff_type) + '. Each source is shown — Truthlens does not pick a winner.</p>';
    if (v && !v.error) h += '<p class="note">Compared with the demo’s test news library (invented articles), not with live news.</p>';
    // Re-checking later is a planned feature: described here, not simulated.
    if (done && l.v.status.startsWith('Not found')) h += '<p class="sec">Re-check later · planned</p><p class="note">In the full version, Truthlens will check this claim again later (for example after 30 minutes, 2 hours and the next morning) and notify you only if one of your sources reports it.</p>';
    if (done && /^(Not found|Could not)/.test(l.v.status)) h += '<p class="sec">Check it yourself</p><div class="group links">' + LINKS.map(x => '<a href="' + x[1] + '" target="_blank" rel="noopener noreferrer">' + x[0] + '<span>↗</span></a>').join('') + '</div>';
    h += '<div class="foot">' + (r.reported ? '<button class="tbtn" disabled>Reported ✓</button>' : '<button class="tbtn" data-rep="' + r.id + '">Report wrong match</button>') + '<small>Threshold ' + thrOf(r).toFixed(2) + (v && v.model ? ' · ' + esc(v.model) : '') + '</small></div>';
    return h + '</div>';
  }

  /* ---- settings ---- */
  function settingsHTML() {
    const c = D.cfg, sel = ui.sel || c.sel, sw = (k, on, label) => '<input type="checkbox" class="sw" role="switch" data-k="' + k + '" ' + (on ? 'checked' : '') + ' aria-label="' + label + '">';
    let h = '<div class="view">' + (ui.msg ? '<div class="alert" role="alert">' + esc(ui.msg) + '</div>' : '');
    h += '<p class="sec" style="margin-top:4px">Websites in this browser</p><div class="group">' + row('Facebook-style website', c.apps.Facebook ? 'Allowed · reads the text of news posts you stop on' : 'Not allowed · Truthlens never reads this site',
      '<input type="checkbox" class="sw" role="switch" data-app="Facebook" ' + (c.apps.Facebook ? 'checked' : '') + ' aria-label="Allow Facebook-style">', '<span class="appic" style="background:#1877f2">👥</span>')
      + '</div><p class="note">Turning it off removes ◈ Check there and stops automatic checks.</p>';
    h += '<p class="sec">Browser extension</p><div class="group">' + row('Show ◈ Check on news posts', 'A small button on posts, Reels and stories that Truthlens recognises as news.', sw('btn', c.btn, 'Show the Check button')) + '</div>';
    h += '<p class="sec">Automatic checks</p><div class="group">' + row('Check when a post stays on screen', c.auto ? 'On: a news post, reel or story is checked once you have had time to read or watch it. Nothing is checked while you scroll.' : 'Off: nothing is checked by itself. Use ◈ Check or Share.', sw('auto', c.auto, 'Automatic checks'))
      + '<div class="range li" style="display:block"><div class="t1"><span>Reading speed</span><b data-out="speed">' + c.speed + ' wpm</b></div><input type="range" data-k="speed" min="120" max="360" step="20" value="' + c.speed + '" aria-label="Reading speed"><span class="t3">Faster readers get checks sooner.</span></div></div>';
    h += '<p class="sec">Your 3 trusted sources · ' + sel.length + ' of 3 selected</p><div class="group">' + SRC.map((s, i) => row(esc(s.name), esc(s.kind) + ' · ' + esc(s.lang), '<input type="checkbox" class="chk" data-src="' + i + '" ' + (sel.includes(i) ? 'checked' : '') + ' aria-label="' + esc(s.name) + '">', sav(i))).join('') + '</div><p class="note">Pick exactly 3 — saved once 3 are ticked. Mixing languages and outlet types lowers the risk of one outlet’s bias. New checks use the new choice; earlier results keep the sources they were checked against.<br>Outlet names are <b>parodies</b>: fictional, not affiliated with any real outlet.</p>';
    h += '<p class="sec">Match confidence</p><div class="group"><div class="range li" style="display:block"><div class="t1"><span>Threshold</span><b data-out="thr">' + (c.thr / 100).toFixed(2) + '</b></div><input type="range" data-k="thr" min="50" max="95" value="' + c.thr + '" aria-label="Match confidence threshold"><span class="t3">Below this a match is only “possible”, never “verified”.</span></div></div>';
    h += '<p class="sec">Notifications</p><div class="group">' + row('Desktop notifications', 'Shown at the bottom right with a sound. Off: results still appear in Alerts.', sw('notif', !c.muted, 'Desktop notifications')) + '</div>';
    h += '<p class="sec">Room</p><div class="group"><div class="li"><span class="tx"><span class="t1"><span>Room ' + esc(room) + '</span></span><span class="t3">Everyone who opens this room sees the same checks and settings.</span></span><button class="btn" data-reset>Reset</button></div></div>';
    return h + '</div>';
  }

  /* ---- render: only when something visible changed, keeping scroll positions ---- */
  function render(force) {
    if (!D) { body.innerHTML = '<div class="view"><div class="empty"><span class="spin"></span><br>Connecting…</div></div>'; return; }
    if (!force && !shown()) return;
    const t = ui.tab;
    tabs.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.t === t));
    if (ui.detail && !D.recs[ui.detail]) ui.detail = null;
    const n = now(), recs = Object.values(D.recs);
    const s = JSON.stringify([t, ui.detail, ui.msg, ui.flash, ui.filter, ui.sel, wide(), D.cfg, recs.map(r => [r.id, progress(r, n).state, r.reported])]);
    if (!force && s === sig) return;
    const a = document.activeElement;
    if (!force && body.contains(a) && a.type === 'range') return; // don't yank a slider mid-drag
    sig = s;
    const keep = [...body.querySelectorAll('.two>div')].map(x => x.scrollTop), top = body.scrollTop;
    let h;
    if (t === 'about') h = ABOUT;
    else if (t === 'settings') h = settingsHTML();
    else if (wide()) h = '<div class="two"><div class="l">' + listHTML() + '</div><div class="r">' + (ui.detail ? detailHTML(D.recs[ui.detail]) : '<div class="view"><div class="empty"><div class="si mut">◈</div>Select a check to see what your sources say.</div></div>') + '</div></div>';
    else h = ui.detail ? detailHTML(D.recs[ui.detail]) : listHTML();
    body.innerHTML = h;
    body.querySelectorAll('.two>div').forEach((x, i) => x.scrollTop = keep[i] || 0); body.scrollTop = top;
  }
  function toTop() { const r = body.querySelector('.two>.r'); (r || body).scrollTop = 0; }
  function open(id) {
    ui.detail = id; ui.tab = 'alerts'; ui.flash = id; render(true); toTop();
    setTimeout(() => { if (ui.flash === id) ui.flash = null; }, 1700);
  }
  function tab(t) { ui.tab = t; if (!wide()) ui.detail = null; ui.msg = ''; ui.sel = null; render(true); body.scrollTop = 0; }
  setInterval(() => render(), 250); // progress animation between polls
  addEventListener('resize', () => render(true));

  /* ---- actions → POST ---- */
  body.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.back !== undefined) { ui.detail = null; render(true); }
    else if (t.dataset.filter) { ui.filter = t.dataset.filter; render(true); }
    else if (t.dataset.rep) { t.disabled = true; await send('report', { rec: t.dataset.rep }); }
    else if (t.dataset.reset !== undefined) { if (confirm('Wipe all checks and settings in room “' + room + '”?')) { await send('reset'); location.reload(); } }
    else if (t.dataset.id) { const fresh = ui.detail !== t.dataset.id; ui.detail = t.dataset.id; render(true); if (fresh) toTop(); }
  };
  tabs.onclick = e => { const t = e.target.closest('button')?.dataset.t; if (t) tab(t); };
  body.oninput = e => { const t = e.target, k = t.dataset.k; if (k === 'speed' || k === 'thr') body.querySelector('[data-out=' + k + ']').textContent = k === 'thr' ? (t.value / 100).toFixed(2) : t.value + ' wpm'; };
  body.onchange = async e => {
    const t = e.target, k = t.dataset.k; let cfg;
    ui.msg = '';
    if (t.dataset.app) cfg = { apps: { [t.dataset.app]: t.checked } };
    else if (k === 'auto' || k === 'btn') cfg = { [k]: t.checked };
    else if (k === 'notif') cfg = { muted: !t.checked };
    else if (k === 'speed' || k === 'thr') cfg = { [k]: +t.value };
    else if (t.dataset.src !== undefined) {
      // Hold an incomplete selection on this page; save only when exactly 3 are ticked.
      const i = +t.dataset.src, sel = (ui.sel || D.cfg.sel).filter(x => x !== i); if (t.checked) sel.push(i);
      if (sel.length !== 3) { ui.sel = sel; ui.msg = sel.length > 3 ? 'That makes ' + sel.length + ' — untick one so exactly 3 remain.' : 'Pick ' + (3 - sel.length) + ' more — exactly 3 are needed. Nothing is saved until then.'; render(true); return; }
      ui.sel = null; cfg = { sel };
    } else return;
    if (t.type === 'range') t.blur();
    await send('settings', { cfg });
    render(true);
  };
  render();
  return { update(j) { D = j; render(); }, open, tab, render };
}
