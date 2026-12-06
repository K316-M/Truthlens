// Runs on facebook.com, instagram.com and the TruthLens demo site's plain test page (/desktop?tl=off).
// Everything here stays on this computer:
// it finds posts, decides on the device whether a post looks like news, and only then
// passes that post's text to the TruthLens service worker. Results come back as notifications,
// never inside the page.
(() => {
  if (window.__truthlens) return; window.__truthlens = true;
  const DEMO = /^(truthlens-vert-seven\.vercel\.app|localhost|127\.0\.0\.1)$/.test(location.hostname);
  // On the demo site, only the plain test page: elsewhere the demo's own built-in TruthLens is on, and a post would be checked twice.
  if (DEMO && new URLSearchParams(location.search).get('tl') !== 'off') return;
  const SITE = DEMO ? 'demo' : /(^|\.)instagram\.com$/.test(location.hostname) ? 'instagram' : 'facebook';
  const DEF = { sites: { facebook: true, instagram: true, demo: true }, auto: true, btn: true, speed: 240, consent: false };
  let S = DEF;
  const load = v => { S = { ...DEF, ...(v || {}), sites: { ...DEF.sites, ...(v?.sites || {}) } }; refresh(); };
  chrome.storage.sync.get('tl').then(r => load(r.tl));
  chrome.storage.onChanged.addListener((c, area) => { if (area === 'sync' && c.tl) load(c.tl.newValue); });
  const on = () => !!S.sites[SITE];

  /* ---------- on-device "is this news?" ---------- */
  const CUES = ('breaking|police|polis|government|kerajaan|minister|menteri|ministry|kementerian|announce|umum|according to|menurut|reported|laporan|' +
    'injured|cedera|killed|died|maut|meninggal|flood|banjir|fire|kebakaran|accident|kemalangan|rain|hujan|warning|amaran|alert|court|mahkamah|' +
    'arrested|ditahan|tax|cukai|subsid|petrol|ron95|diesel|toll|tol|election|pilihan raya|parliament|parlimen|school|sekolah|hospital|outbreak|wabak|' +
    'cases|kes|budget|belanjawan|ringgit|rm\\d|percent|peratus|%|starting|mulai|berkuat kuasa|effective|free for|percuma|rakyat|bank negara|opr|' +
    'jpj|pdrm|bomba|moh|kkm|jkm|met malaysia|metmalaysia|haze|jerebu|water cut|gangguan bekalan|earthquake|gempa|scam|penipuan|' +
    '政府|部长|警方|受伤|死亡|水灾|火灾|警报|法庭|被捕|税|津贴|汽油|过路费|选举|国会|学校|医院|病例|预算|令吉|宣布|据报|快讯|免费|全民|起实施|停水').split('|');
  const CUE_RE = new RegExp(CUES.map(c => /[a-z]/.test(c) ? '\\b' + c : c).join('|'), 'gi');
  const AD_RE = /^(sponsored|bersponsor|ditaja|赞助内容|赞助|广告)$/i;
  function looksLikeNews(text) {
    if (text.length < 40) return false;
    const hits = new Set((text.match(CUE_RE) || []).map(x => x.toLowerCase())).size;
    const nums = /\d/.test(text);
    return hits >= 2 || (hits >= 1 && nums && text.length >= 60);
  }
  function guessLang(t) {
    const cjk = (t.match(/[㐀-鿿]/g) || []).length;
    if (cjk > t.length * 0.15) return 'zh';
    const ms = (t.match(/\b(yang|dan|di|untuk|tidak|akan|ini|itu|dengan|kepada|dari|pada|telah|sudah|bagi)\b/gi) || []).length;
    const en = (t.match(/\b(the|and|for|with|this|that|will|from|have|has|are|was|were)\b/gi) || []).length;
    return ms > en ? 'ms' : 'en';
  }

  /* ---------- finding posts and their text (best effort: both sites change their markup often) ---------- */
  const POST_SEL = SITE === 'demo' ? 'article.post[data-id]' : SITE === 'instagram' ? 'article' : 'div[aria-posinset], div[role="article"][aria-labelledby], div[role="article"][aria-describedby]';
  function posts() {
    const all = [...document.querySelectorAll(POST_SEL)];
    // Comments are nested "articles"; keep only the outermost posts.
    return all.filter(el => !all.some(o => o !== el && o.contains(el)) && el.offsetHeight > 120);
  }
  function imageText(el) {
    // Both sites describe images automatically, e.g. "May be an image of text that says '…'".
    return [...el.querySelectorAll('img[alt]')].map(i => i.alt)
      .map(a => (a.match(/(?:text that says|teks yang berbunyi|文字内容为|文字)\s*[:：]?\s*['"“‘「]?(.+?)['"”’」]?$/i) || [])[1] || '')
      .filter(Boolean).join(' ');
  }
  function textOf(el) {
    // Demo site: post text, the text drawn on its headline picture, link preview, reel caption and on-screen text.
    if (SITE === 'demo') return [...el.querySelectorAll('.txt, .ngt, .ngh, .lmeta, .rcap, .vocr')].map(n => n.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' ').slice(0, 1500);
    const parts = [], seen = new Set();
    const nodes = SITE === 'instagram' ? el.querySelectorAll('h1, span[dir="auto"], div[dir="auto"]') : el.querySelectorAll('div[dir="auto"], span[dir="auto"]');
    for (const n of nodes) {
      const inner = n.closest('[role="article"]');
      if (inner && inner !== el && el.contains(inner)) continue; // a comment
      if (n.closest('a[role="link"] [dir="auto"]') && n.innerText.length < 40) continue; // names, link chips
      if ([...n.querySelectorAll('[dir="auto"]')].length) continue; // use the innermost text blocks only
      const t = n.innerText.replace(/\s+/g, ' ').trim();
      if (t.length < 12 || seen.has(t)) continue;
      seen.add(t); parts.push(t);
    }
    const it = imageText(el);
    return (parts.join(' ') + (it ? ' ' + it : '')).slice(0, 1500).trim();
  }
  function isAd(el) {
    if (SITE === 'demo') return /赞助内容/.test(el.querySelector('.hd')?.textContent || '');
    return [...el.querySelectorAll('a, span')].slice(0, 60).some(n => AD_RE.test((n.getAttribute('aria-label') || n.textContent || '').trim()));
  }

  /* ---------- per-post state, the ◈ Check button ---------- */
  const P = new WeakMap(); // el -> { text, news, dwell, sent, host }
  const state = el => {
    let s = P.get(el);
    if (s && performance.now() - s.at < 2000) return s; // re-read a post at most every 2 s
    const text = textOf(el);
    if (!s || (text.length > s.text.length + 20)) { // first time, or the post expanded ("See more")
      s = { ...(s || { dwell: 0, sent: false }), text, news: !isAd(el) && looksLikeNews(text) };
      P.set(el, s);
    }
    s.at = performance.now();
    return s;
  };
  const near = el => { const r = el.getBoundingClientRect(); return r.bottom > -innerHeight && r.top < 2 * innerHeight; };

  function button(el, s) {
    if (s.host) { s.host.hidden = !(on() && S.btn && s.news); return; }
    if (!(on() && S.btn && s.news)) return;
    const host = document.createElement('truthlens-check');
    host.style.cssText = 'position:absolute;top:10px;right:' + (SITE === 'instagram' ? '44px' : '96px') + ';z-index:3;';
    const root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>button{font:700 12.5px system-ui,sans-serif;background:#e8effc;color:#2659c9;border:1px solid #c5d5f3;border-radius:14px;padding:3px 10px;cursor:pointer}
button:hover{background:#2659c9;color:#fff}button[disabled]{opacity:.7;cursor:default}
button.done{background:#e3f4ec;color:#137a50;border-color:#a8dcc3}button.done:hover{background:#137a50;color:#fff}</style><button title="Compare this post with your 3 news sources">◈ Check</button>`;
    const b = root.querySelector('button');
    b.onclick = e => { e.preventDefault(); e.stopPropagation(); if (s.done) chrome.runtime.sendMessage({ type: 'open', id: s.done }); else send(el, s, 'button', b); };
    s.btn = b;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.append(host); s.host = host;
  }

  // Each sent post gets a token, so the service worker can tell this page when its result is in.
  const byToken = new Map();
  function markDone(s, id, label, error) {
    if (!s.btn) return;
    if (error) { s.done = null; s.btn.disabled = false; s.btn.className = ''; s.btn.textContent = '◈ Try again'; s.btn.title = 'The check did not finish: ' + error; return; }
    // "✓ Checked" says only that the check is done; what the sources say (which may be "Not found") is in the result.
    s.done = id; s.btn.disabled = false; s.btn.className = 'done'; s.btn.textContent = '✓ Checked';
    s.btn.title = 'TruthLens: ' + label + ' — click to see what your sources say';
  }
  chrome.runtime.onMessage.addListener(m => {
    if (m?.type !== 'result') return;
    const s = byToken.get(m.token);
    if (s) markDone(s, m.id, m.label, m.error);
  });

  async function send(el, s, trigger, b) {
    if (!on()) return;
    if (!S.consent) { // nothing leaves this computer until the user has read what is sent and pressed Start
      if (trigger !== 'auto') { toast('TruthLens is not started yet. Opening its settings: read what is sent, then press Start.'); chrome.runtime.sendMessage({ type: 'setup' }); }
      return;
    }
    s.text = textOf(el) || s.text; // pick up "See more" text
    if (s.text.length < 12) return toast('No text to check in this post.');
    s.sent = true;
    const token = crypto.randomUUID(); byToken.set(token, s);
    let r;
    try { r = await chrome.runtime.sendMessage({ type: 'check', text: s.text, lang: guessLang(s.text), site: SITE, trigger, token }); }
    catch { return toast('TruthLens was updated or restarted. Reload this page to keep checking.'); }
    if (r?.state === 'done') markDone(s, r.id, r.label);
    else if (s.btn) { s.btn.textContent = '◈ Checking…'; s.btn.disabled = true; }
    if (trigger !== 'auto') toast(r?.state === 'done' ? 'Checked earlier — the result is shown again as a notification.' : r?.state === 'queued' ? '◈ Queued. TruthLens checks one post at a time.' : '◈ Sent to TruthLens. The result will arrive as a notification.');
  }

  let toastHost, toastT;
  function toast(msg) {
    if (!toastHost) {
      toastHost = document.createElement('truthlens-note');
      toastHost.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;';
      const r = toastHost.attachShadow({ mode: 'open' });
      r.innerHTML = '<style>div{font:13px/1.4 system-ui,sans-serif;background:#14243bf2;color:#fff;padding:10px 14px;border-radius:12px;max-width:340px;box-shadow:0 6px 20px #0005}</style><div></div>';
      document.documentElement.append(toastHost);
    }
    toastHost.shadowRoot.querySelector('div').textContent = msg; toastHost.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(() => toastHost.hidden = true, 4500);
  }

  /* ---------- focus + dwell: one post at a time, only while you are reading ---------- */
  let lastScroll = 0, last = performance.now();
  addEventListener('scroll', () => { lastScroll = performance.now(); }, { passive: true, capture: true });
  function focused(list) {
    const H = innerHeight; let best = null, bu = 0;
    for (const el of list) {
      const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H) continue;
      const vis = Math.max(0, Math.min(r.bottom, H) - Math.max(r.top, 0)), u = vis / H, own = vis / r.height;
      if (!(u >= 0.55 || (own >= 0.9 && u >= 0.35))) continue;
      if (u > bu) { best = el; bu = u; }
    }
    return best;
  }
  const words = t => (t.match(/[㐀-鿿]/g) || []).length / 2 + (t.match(/[A-Za-z0-9À-ɏ]+/g) || []).length;
  const needS = t => Math.max(2, Math.min(15, words(t) / (S.speed || 240) * 60 * 0.3));

  let cur = null;
  function tick() {
    const now = performance.now(), dt = Math.min((now - last) / 1000, 0.5); last = now;
    if (!on()) return;
    const list = posts().filter(near);
    for (const el of list) button(el, state(el));
    const f = focused(list);
    if (f !== cur) { if (cur && P.get(cur)) P.get(cur).dwell = 0; cur = f; }
    if (!f || !S.auto || !S.consent || document.hidden || !document.hasFocus() || now - lastScroll < 450) return;
    const s = state(f);
    if (!s.news || s.sent) return;
    s.dwell += dt;
    if (s.dwell >= needS(s.text)) send(f, s, 'auto');
  }
  function refresh() { for (const el of posts()) { const s = P.get(el); if (s) button(el, s); } }
  setInterval(tick, 250);
})();
