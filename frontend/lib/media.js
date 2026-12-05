// Shared look of post media, short videos ("reels") and stories, used by social.html (phone) and desktop.html.
// Everything is drawn with CSS, emoji and text: no real video, images, logos or footage.

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const STORY_S = 5;            // each story frame shows for 5 s, then moves on by itself
export const STORY_READ_S = 3.5;     // a news story is checked once it has been on screen this long
export const REEL_WATCH = .5;        // a news reel is checked after half of it has been watched

const CSS = `
.ng{container-type:inline-size;position:relative;overflow:hidden;color:#fff;display:flex!important;flex-direction:column;justify-content:flex-end;align-items:flex-start!important;padding:6% 7%;text-align:left}
.ng .ngi{position:absolute;right:-4%;top:-6%;font-size:min(46cqi,190px);opacity:.28;transform:rotate(-12deg);line-height:1;pointer-events:none}
.ngt{background:#e53935;color:#fff;font:800 clamp(10px,3.2cqi,14px)/1.2 system-ui,sans-serif;letter-spacing:1px;padding:3px 8px;border-radius:3px;margin-bottom:8px;position:relative}
.ngh{font:800 clamp(18px,8.4cqi,40px)/1.28 system-ui,sans-serif;text-shadow:0 2px 10px #0009;position:relative;max-width:92%}
.ngh mark{background:#ffd60a;color:#111;padding:0 .14em;border-radius:3px;text-shadow:none;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.ngw{position:absolute;left:4%;top:5%;display:flex;align-items:center;gap:6px;font:700 clamp(10px,2.6cqi,13px)/1 system-ui,sans-serif;background:#000000a0;padding:4px 11px 4px 4px;border-radius:20px}
.ngw i{font-style:normal;width:clamp(16px,4.4cqi,22px);height:clamp(16px,4.4cqi,22px);border-radius:50%;background:#fff;color:#111;display:grid;place-items:center;font-size:.85em}
.pic{background-color:#1c1e21}.ng.pic::before{content:'';position:absolute;inset:0;background:linear-gradient(to top,#000000e0 0%,#00000099 40%,#0000 72%)}
.svf.ng.pic::before{background:linear-gradient(to top,#000000b0,#0000004d 45%,#000000b0)}
.lmeta{background:#f0f2f5;padding:10px 16px;border-bottom:1px solid #e4e6eb;color:#050505;line-height:1.3}.lmeta small{display:block;color:#65676b;font-size:12px;text-transform:uppercase}.lmeta b{display:block;font-size:16px;margin:2px 0}.lmeta span{color:#65676b;font-size:13px}
/* simulated short video */
.vid{position:absolute;inset:0;overflow:hidden;color:#fff;background:#000;cursor:pointer;container-type:inline-size}
.vid .vbg{position:absolute;inset:-20%;background:var(--bg);animation:vpan 9s ease-in-out infinite alternate;animation-play-state:paused}
.vid .vico{position:absolute;left:50%;top:44%;font-size:min(34cqi,150px);transform:translate(-50%,-50%);animation:vbob 2.4s ease-in-out infinite;animation-play-state:paused;filter:drop-shadow(0 8px 20px #0007)}
.vid.playing .vbg,.vid.playing .vico{animation-play-state:running}
.vid .vocr{position:absolute;left:8%;right:8%;top:13%;text-align:center;font:900 clamp(16px,7.5cqi,34px)/1.12 system-ui,sans-serif;background:#ffeb3b;color:#111;padding:6px 10px;border-radius:6px;transform:rotate(-2deg);box-shadow:0 4px 14px #0006}
.vid .vsub{position:absolute;left:8%;right:8%;bottom:30%;text-align:center;font:700 clamp(13px,5cqi,22px)/1.3 system-ui,sans-serif}.vid .vsub span{background:#000b;padding:3px 8px;border-radius:5px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
.vid .vplay{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;background:#0007;display:grid;place-items:center;font-size:26px}.vid.playing .vplay{display:none}
.vid .vbar{position:absolute;left:0;right:0;bottom:0;height:3px;background:#ffffff40}.vid .vbar i{display:block;height:100%;width:0;background:#fff}
.vid .vsnd{position:absolute;right:12px;top:12px;font-size:14px;background:#0006;border-radius:50%;width:28px;height:28px;display:grid;place-items:center}
@keyframes vpan{to{transform:translate(8%,-6%) scale(1.08) rotate(2deg)}}@keyframes vbob{50%{transform:translate(-50%,-56%) scale(1.04)}}
/* story viewer */
.stv{position:absolute;inset:0;z-index:30;background:#000f;display:grid;place-items:center}
.svc{container-type:inline-size;position:relative;height:var(--svh,100%);aspect-ratio:9/16;max-width:100%;overflow:hidden;border-radius:var(--svr,0);background:#000;color:#fff;user-select:none;touch-action:none}
.svbars{position:absolute;left:8px;right:8px;top:8px;display:flex;gap:4px;z-index:3}.svbars i{flex:1;height:3px;border-radius:2px;background:#ffffff59;overflow:hidden}.svbars b{display:block;height:100%;width:0;background:#fff}
.svhd{position:absolute;left:12px;right:8px;top:20px;display:flex;align-items:center;gap:8px;z-index:3;font-size:13.5px;text-shadow:0 1px 3px #0008}.svhd .av{width:32px;height:32px;font-size:13px;flex:none;border-radius:50%;display:grid;place-items:center;font-weight:700;background:linear-gradient(135deg,#7b8cff,#e86ab5)}.svhd small{opacity:.8}.svhd .svx{margin-left:auto;background:none;border:0;color:#fff;font-size:20px;padding:4px 8px;cursor:pointer}
.svf{position:absolute;inset:0}.svf.ng{justify-content:center;padding:14%}.svf .svs{font:600 clamp(12px,4.4cqi,18px)/1.35 system-ui,sans-serif;margin-top:12px;position:relative;text-shadow:0 1px 6px #0009}
.svf.plain{display:grid;place-items:center;align-content:center;text-align:center}.svf.plain .pi{font-size:min(36cqi,150px)}.svf.plain .ph{font:700 clamp(16px,6cqi,26px)/1.2 system-ui,sans-serif;background:#fff;color:#111;padding:4px 12px;border-radius:8px;margin-top:10px}
.svtap{position:absolute;top:60px;bottom:70px;z-index:2;width:35%}.svtap.l{left:0}.svtap.r{right:0;width:65%}
.svchip{position:absolute;left:10px;right:10px;bottom:66px;z-index:4;background:#14243bf0;color:#fff;border-radius:12px;padding:9px 12px;font-size:12.5px;display:flex;gap:8px;align-items:center}.svchip button{margin-left:auto;background:#ffffff26;border:0;color:#fff;border-radius:8px;padding:4px 10px;cursor:pointer;font:inherit;white-space:nowrap}
.svft{position:absolute;left:10px;right:10px;bottom:14px;z-index:4;display:flex;gap:10px;align-items:center}.svft span{flex:1;border:1px solid #ffffffa0;border-radius:22px;padding:9px 14px;font-size:13px;color:#ffffffd0}.svft button{background:none;border:0;color:#fff;font-size:22px;cursor:pointer;padding:4px}
.svft .svck{font:700 13px system-ui,sans-serif;background:#2659c9;border-radius:16px;padding:7px 12px}
.svpause{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:3;font-size:13px;background:#0008;padding:6px 12px;border-radius:14px}
`;
let injected = false;
export function injectMediaCSS() { if (injected) return; injected = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); }

// Headline text: *word* is drawn highlighted, as viral news cards do.
const hl = s => esc(s).replace(/\*([^*]+)\*/g, '<mark>$1</mark>');
// The page's name stamped on its own picture (top left), as pages do with images they post.
const badge = p => `<span class="ngw"><i>${esc(p.name[0])}</i>${esc(p.name)}</span>`;

// Post media: a "news graphic" (headline over a photo or a coloured card, as viral pages post), a photo, or an emoji stand-in.
export function mediaInner(p) {
  if (!p.head) return { cls: p.img ? ' pic' : '', html: p.img ? '' : p.ico };
  return { cls: ' ng' + (p.img ? ' pic' : ''), html: `${p.img ? '' : `<span class="ngi">${p.ico}</span>`}${badge(p)}${p.head.tag ? `<span class="ngt">${esc(p.head.tag)}</span>` : ''}<b class="ngh">${hl(p.head.h)}</b>` };
}
// FB-style link preview under the picture (fictional .example domains only).
export const linkMeta = p => p.link ? `<div class="lmeta"><small>${esc(p.link.dom)}</small><b>${esc(p.link.t)}</b><span>${esc(p.link.d || '')}</span></div>` : '';

// Simulated short video: animated background, on-screen text, timed subtitles, progress bar.
export const vidHTML = r => `<div class="vid" style="--bg:${r.bg}"><div class="vbg"></div>${r.img ? '' : `<div class="vico">${r.ico}</div>`}${r.ocr ? `<div class="vocr">${esc(r.ocr)}</div>` : ''}<div class="vsub"><span></span></div><div class="vplay">▶</div><span class="vsnd" aria-hidden="true">🔊</span><div class="vbar"><i></i></div></div>`;
export function vidTick(el, r, t, playing) {
  const v = el.querySelector('.vid'); if (!v) return;
  v.classList.toggle('playing', !!playing);
  const i = Math.min(r.subs.length - 1, Math.floor(t / r.dur * r.subs.length)), s = v.querySelector('.vsub span');
  if (s.dataset.i !== String(i)) { s.dataset.i = i; s.textContent = r.subs[i]; }
  v.querySelector('.vbar i').style.width = (t / r.dur * 100) + '%';
}

// Full-screen story viewer inside `host` (the phone screen or the browser window). Stories move on by themselves.
// h.onTick(story, shownSeconds) runs every 100 ms while playing; h.hold() → true pauses it; h.onShare(story); h.onOpen(recId); h.onClose().
export function storyViewer(host, list, start, h = {}) {
  injectMediaCSS();
  const el = document.createElement('div'); el.className = 'stv'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Story');
  el.innerHTML = `<div class="svc"><div class="svbars">${list.map(() => '<i><b></b></i>').join('')}</div><div class="svhd"><span class="av"></span><span><b class="svn"></b> <small class="svt"></small></span><button class="svx" aria-label="Close story">✕</button></div><div class="svf"></div><div class="svtap l" aria-hidden="true"></div><div class="svtap r" aria-hidden="true"></div><div class="svpause" hidden>Paused</div><div class="svchip" hidden></div><div class="svft"><span>${esc(h.reply || '发消息…')}</span>${h.onCheck ? '<button data-act="check" class="svck">◈ Check</button>' : ''}<button data-act="share" aria-label="Share">✈</button></div></div>`;
  host.append(el);
  let i = start, t = 0, paused = false, last = performance.now(), closed = false;
  const $ = s => el.querySelector(s);
  function show() {
    const s = list[i]; t = 0;
    $('.av').textContent = s.name[0]; $('.svn').textContent = s.user; $('.svt').textContent = s.time || '';
    const f = $('.svf');
    const pic = s.img ? ' pic' : '';
    if (s.head && s.claim) { f.className = 'svf ng' + pic; f.style.background = s.bg; f.innerHTML = `${pic ? '' : `<span class="ngi">${s.ico}</span>`}${s.tag ? `<span class="ngt">${esc(s.tag)}</span>` : ''}<b class="ngh">${hl(s.head)}</b>${s.sub ? `<span class="svs">${esc(s.sub)}</span>` : ''}`; }
    else { f.className = 'svf plain' + pic; f.style.background = s.bg; f.innerHTML = `${pic ? '' : `<span class="pi">${s.ico}</span>`}<span class="ph">${esc(s.head || '')}</span>`; }
    el.querySelectorAll('.svbars b').forEach((b, k) => b.style.width = k < i ? '100%' : '0');
    $('.svchip').hidden = true;
    if (h.onCheck) $('.svck').hidden = !s.claim; // ◈ Check only on stories recognised as news
    h.onShow && h.onShow(s);
  }
  const go = d => { if (i + d < 0) { t = 0; return; } if (i + d >= list.length) return close(); i += d; show(); };
  const timer = setInterval(() => {
    const n = performance.now(), dt = Math.min((n - last) / 1000, .3); last = n;
    if (paused || document.hidden || (h.hold && h.hold())) return;
    t += dt; el.querySelectorAll('.svbars b')[i].style.width = Math.min(100, t / STORY_S * 100) + '%';
    h.onTick && h.onTick(list[i], t);
    if (t >= STORY_S) go(1);
  }, 100);
  // Tap left/right to move, hold to pause (like the real apps).
  let downAt = 0;
  const setPause = v => { paused = v; $('.svpause').hidden = !v; };
  el.querySelectorAll('.svtap').forEach(z => {
    z.onpointerdown = () => { downAt = performance.now(); setTimeout(() => { if (downAt) setPause(true); }, 220); };
    z.onpointerup = () => { const held = performance.now() - downAt; downAt = 0; setPause(false); if (held < 220) go(z.classList.contains('l') ? -1 : 1); };
    z.onpointerleave = () => { downAt = 0; if (paused) setPause(false); };
  });
  $('.svx').onclick = () => close();
  $('[data-act=share]').onclick = () => h.onShare && h.onShare(list[i]);
  if (h.onCheck) $('[data-act=check]').onclick = () => h.onCheck(list[i]);
  el.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b && h.onOpen) h.onOpen(b.dataset.open); });
  function close() { if (closed) return; closed = true; clearInterval(timer); el.remove(); h.onClose && h.onClose(); }
  show();
  return {
    close, story: () => list[i],
    chip(html) { const c = $('.svchip'); if (!html) { c.hidden = true; return; } if (c.innerHTML !== html) c.innerHTML = html; c.hidden = false; },
  };
}

// ---- Notifications: sound + swipe to dismiss ----
// A short two-note chime made with Web Audio (no sound file). Browsers only allow sound after the page
// has been clicked, tapped or typed in once, so the audio is unlocked on the first such action.
let ac = null;
const unlock = () => { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch {} };
addEventListener('pointerdown', unlock, { capture: true }); addEventListener('keydown', unlock, { capture: true });
export function chime() {
  if (!ac || ac.state !== 'running') return;
  const t0 = ac.currentTime + .01;
  for (const [f, d] of [[880, 0], [1318.5, .13]]) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + d); g.gain.linearRampToValueAtTime(.16, t0 + d + .015); g.gain.exponentialRampToValueAtTime(.0001, t0 + d + .7);
    o.connect(g).connect(ac.destination); o.start(t0 + d); o.stop(t0 + d + .75);
  }
}
// Drag a notification sideways (or up) to dismiss it. A plain tap still opens it.
export function swipeable(el, onDismiss) {
  let id = null, x0 = 0, y0 = 0, dx = 0, dy = 0, moved = false;
  const reset = () => { el.style.transform = ''; el.style.opacity = ''; };
  el.style.touchAction = 'none';
  el.addEventListener('pointerdown', e => { if (e.button > 0 || e.target.closest('button')) return; id = e.pointerId; x0 = e.clientX; y0 = e.clientY; dx = dy = 0; moved = false; el.style.transition = 'none'; try { el.setPointerCapture(id); } catch {} });
  el.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return;
    dx = e.clientX - x0; dy = Math.min(0, e.clientY - y0); if (Math.abs(dx) > 6 || dy < -6) moved = true;
    el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; el.style.opacity = Math.max(.15, 1 - (Math.abs(dx) - dy) / 260);
  });
  const end = e => {
    if (e.pointerId !== id) return; id = null; el.style.transition = 'transform .2s,opacity .2s';
    if (Math.abs(dx) > 70 || dy < -36) {
      el.style.transform = Math.abs(dx) > 70 ? 'translateX(' + Math.sign(dx) * 460 + 'px)' : 'translateY(-160px)'; el.style.opacity = '0';
      setTimeout(() => { onDismiss(); reset(); el.style.transition = ''; }, 200);
    } else reset();
  };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  el.addEventListener('click', e => { if (moved) { moved = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true); // a swipe is not a tap
}
