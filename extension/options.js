import { getSettings, saveSettings, api, esc, DEFAULTS, SRC_COL } from './shared.js';

const $ = id => document.getElementById(id);
// Used only if the server cannot be reached; the server's list is the real one.
const FALLBACK = [['bernama', 'Bernama', 'National news agency · EN · BM'], ['fmt', 'Free Malaysia Today', 'Online news · EN · BM'], ['nst', 'New Straits Times', 'English daily · EN'], ['malaymail', 'Malay Mail', 'English daily · EN'], ['malaysiakini', 'Malaysiakini', 'Online news · EN'], ['bharian', 'Berita Harian', 'Malay-language daily · BM'], ['hmetro', 'Harian Metro', 'Malay-language daily · BM'], ['utusan', 'Utusan Malaysia', 'Malay-language daily · BM'], ['kosmo', 'Kosmo!', 'Malay-language daily · BM'], ['sinarharian', 'Sinar Harian', 'Malay-language daily · BM']].map(([id, name, sub]) => ({ id, name, sub }));

let S = await getSettings(), list = FALLBACK, health = null, msg = '', pending = null;
async function connect() {
  try { health = await api(S, 'health'); const j = await api(S, 'sources'); list = j.sources.map(s => ({ id: s.id, name: s.name, sub: s.kind + ' · ' + s.lang })); }
  catch (e) { health = { error: e.message }; }
}

const row = (main, sub, ctl, lead = '') => `<label class="li">${lead}<span class="tx"><span class="t1"><span>${main}</span></span>${sub ? `<span class="t3">${sub}</span>` : ''}</span>${ctl}</label>`;
const sw = (k, on, label) => `<input type="checkbox" class="sw" role="switch" data-k="${k}" ${on ? 'checked' : ''} aria-label="${label}">`;

function render() {
  const sel = pending || S.sources;
  let h = '';
  if (!S.consent) h += `<div class="group start"><div class="li" style="display:block"><b style="font-size:16px">Before Truthlens starts</b>
    <p class="t3" style="font-size:13.5px;color:var(--ink2)">Truthlens reads the posts on the sites you allow below. For a post that looks like news, it sends <b>the post’s text</b> to the Truthlens server, which asks <b>Google Gemini</b> to compare it with the headlines of your 3 outlets.${health?.note ? ' ' + esc(health.note) : ' On the Gemini API free tier, Google may use the text it receives to improve its products.'} Your name, account, the page address and pictures are never sent. Details are under Privacy below.</p>
    <p class="t3" style="font-size:13.5px;color:var(--ink2)">With automatic checks on, a news post you stop on is sent without a click. You can turn that off below and use ◈ Check only.</p>
    <button class="btn pri" id="start">Start Truthlens</button></div></div>`;
  h += `<div class="group"><div class="li"><span class="si mut" aria-hidden="true">◈</span><span class="tx"><b>How Truthlens works</b><span class="t3">When you stop on a Facebook or Instagram post that looks like news, Truthlens compares it with what your 3 chosen outlets report and tells you in a notification. It compares; it does not decide what is true. “Not found” never means “false”.</span></span></div></div>`;
  h += '<p class="sec">Websites Truthlens may read</p><div class="group">'
    + row('Facebook', S.sites.facebook ? 'Allowed · reads the text of news posts you stop on' : 'Not allowed · Truthlens never reads this site', sw('site:facebook', S.sites.facebook, 'Allow Facebook'), '<span class="sav" style="background:#1877f2">f</span>')
    + row('Instagram', S.sites.instagram ? 'Allowed · reads the text of news posts you stop on' : 'Not allowed · Truthlens never reads this site', sw('site:instagram', S.sites.instagram, 'Allow Instagram'), '<span class="sav" style="background:linear-gradient(45deg,#f9a03f,#d6246e,#7b2ff7)">ig</span>')
    + row('Truthlens test site', S.sites.demo ? 'Allowed · the plain test page of the demo (/desktop?tl=off)' : 'Not allowed', sw('site:demo', S.sites.demo, 'Allow the Truthlens test site'), '<span class="sav" style="background:#14213a">◈</span>')
    + '</div><p class="note">Any other page: select text, right-click, “Check with Truthlens”.</p>';
  h += '<p class="sec">On those sites</p><div class="group">'
    + row('Show ◈ Check on news posts', 'A small button on posts that Truthlens recognises as news.', sw('btn', S.btn, 'Show the Check button'))
    + row('Check when a post stays on screen', S.auto ? 'On: a news post is checked once you have had time to read it. Nothing is checked while you scroll.' : 'Off: nothing is checked by itself. Use ◈ Check.', sw('auto', S.auto, 'Automatic checks'))
    + `<div class="li range"><div class="t1"><span>Reading speed</span><b id="speedv">${S.speed} wpm</b></div><input type="range" data-k="speed" min="120" max="360" step="20" value="${S.speed}" aria-label="Reading speed"><span class="t3">Faster readers get checks sooner.</span></div></div>`;
  h += `<p class="sec">Your 3 trusted sources · ${sel.length} of 3 selected</p>` + (msg ? `<div class="alert" role="alert">${esc(msg)}</div>` : '') + '<div class="group">'
    + list.map(s => row(esc(s.name), esc(s.sub), `<input type="checkbox" data-src="${esc(s.id)}" ${sel.includes(s.id) ? 'checked' : ''} aria-label="${esc(s.name)}">`, `<span class="sav" style="background:${SRC_COL[s.id] || '#37474f'}">${esc(s.name[0])}</span>`)).join('')
    + '</div><p class="note">Pick exactly 3 — saved once 3 are ticked. Mixing languages and outlet types lowers the risk of one outlet’s bias. Truthlens reads only their public headlines and short summaries, and links to the full article. No Chinese-language outlet yet.</p>';
  h += `<p class="sec">Match confidence</p><div class="group"><div class="li range"><div class="t1"><span>Threshold</span><b id="thrv">${S.threshold.toFixed(2)}</b></div><input type="range" data-k="threshold" min="50" max="95" value="${Math.round(S.threshold * 100)}" aria-label="Match confidence threshold"><span class="t3">Below this a match is only “possible”, never “consistent”.</span></div></div>`;
  h += '<p class="sec">Notifications</p><div class="group">' + row('Show results as notifications', 'Off: results are still listed in the Truthlens menu.', sw('notify', S.notify, 'Notifications')) + '</div>';
  h += `<p class="sec">Privacy</p><div class="group"><div class="li"><span class="tx"><b>Sent to the Truthlens server (${esc(S.backend.replace(/^https?:\/\//, ''))}), only for news posts:</b><span class="t3">the post’s text (and text the site already describes in its images), a language guess, your 3 sources and threshold, and a random id used for rate limits.</span><b style="display:block;margin-top:8px">Never sent:</b><span class="t3">your name or account, the page address, pictures, other posts, your browsing history.</span><span class="t3" style="margin-top:8px">The server asks an AI model${health?.provider ? ' (' + esc(health.provider) + ')' : ''} to pull out the claim and compare it with the headlines.${health?.note ? ' ' + esc(health.note) : ''} The server keeps each result for 30 minutes so the same post is not checked twice; your list of results is stored only in this browser.</span></span></div>
    ${S.consent ? '<div class="li"><span class="tx"><span class="t1"><span>Stop sending posts</span></span><span class="t3">Truthlens stops until you press Start again.</span></span><button class="btn" id="stop">Stop</button></div>' : ''}
    <div class="li"><span class="tx"><span class="t1"><span>Results in this browser</span></span></span><button class="btn" id="clear">Clear results</button></div></div>`;
  const conn = !health ? 'Checking…' : health.error ? '✗ Not reachable: ' + esc(health.error) : '✓ Connected · ' + (health.ai ? 'AI comparison on' : 'keywords only (no AI key on the server)');
  h += `<p class="sec">Advanced</p><div class="group"><div class="li" style="display:block"><div class="t1"><span>Truthlens server</span><small>${conn}</small></div><div style="display:flex;gap:8px;margin-top:6px"><input type="url" id="backend" value="${esc(S.backend)}" aria-label="Server address"><button class="btn" id="test">Save & test</button><button class="btn" id="reset">Default</button></div></div></div>`;
  $('app').innerHTML = h;
}

$('app').addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.k === 'speed') $('speedv').textContent = t.value + ' wpm';
  if (t.dataset.k === 'threshold') $('thrv').textContent = (t.value / 100).toFixed(2);
});
$('app').addEventListener('change', async e => {
  const t = e.target, k = t.dataset.k;
  msg = '';
  if (k?.startsWith('site:')) S = await saveSettings({ sites: { ...S.sites, [k.slice(5)]: t.checked } });
  else if (k === 'btn' || k === 'auto' || k === 'notify') S = await saveSettings({ [k]: t.checked });
  else if (k === 'speed') S = await saveSettings({ speed: +t.value });
  else if (k === 'threshold') S = await saveSettings({ threshold: t.value / 100 });
  else if (t.dataset.src) {
    const sel = (pending || S.sources).filter(x => x !== t.dataset.src); if (t.checked) sel.push(t.dataset.src);
    if (sel.length !== 3) { pending = sel; msg = sel.length > 3 ? 'That makes ' + sel.length + ' — untick one so exactly 3 remain.' : 'Pick ' + (3 - sel.length) + ' more — exactly 3 are needed. Nothing is saved until then.'; }
    else { pending = null; S = await saveSettings({ sources: sel }); }
  } else return;
  render();
});
$('app').addEventListener('click', async e => {
  if (e.target.id === 'stop') { S = await saveSettings({ consent: false }); render(); scrollTo(0, 0); return; }
  if (e.target.id === 'start') { S = await saveSettings({ consent: true }); render(); scrollTo(0, 0); return; }
  if (e.target.id === 'clear') { if (confirm('Remove all Truthlens results stored in this browser?')) { await chrome.storage.local.set({ hist: [] }); await chrome.runtime.sendMessage({ type: 'read' }); e.target.textContent = 'Cleared ✓'; } }
  if (e.target.id === 'test' || e.target.id === 'reset') {
    const v = e.target.id === 'reset' ? DEFAULTS.backend : $('backend').value.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s/]+/.test(v)) { health = { error: 'Enter an address starting with https://' }; return render(); }
    S = await saveSettings({ backend: v }); health = null; render(); await connect(); render();
  }
});

render();
await connect();
render();
