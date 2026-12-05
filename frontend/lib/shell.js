// Simulated phone "OS" shared by social.html and app.html: status bar, home indicator, home screen.
// Everything that used to sit outside the phone frame (room, connection, links, reset) lives on the home screen.
import { room, post, pageUrl } from './client.js';

const CSS = `
html,body{height:100%}
body{margin:0;min-height:100dvh;display:grid;place-items:center;overflow:hidden;background:radial-gradient(circle at 50% 25%,#2b3447,#0a0d13 70%);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.dev{--h:min(94dvh,860px);height:var(--h);width:min(calc(var(--h)*.47),100vw);border:10px solid #05070b;border-radius:46px;overflow:hidden;position:relative;display:flex;flex-direction:column;box-shadow:0 0 0 2px #2c3342,0 30px 80px #000b}
.sb{flex:none;height:32px;padding:4px 24px 0;display:flex;align-items:center;justify-content:space-between;font-size:12.5px;font-weight:600;background:var(--sbbg,#000);color:var(--sbtx,#fff);position:relative;z-index:45}
.dev.at-home .sb{background:transparent;color:#fff}
.devwrap{position:relative}
.keys{position:absolute;right:-7px;top:20%;z-index:60;display:flex;flex-direction:column;gap:12px}
.keys button{width:16px;height:72px;border:0;border-radius:0 6px 6px 0;padding:0;writing-mode:vertical-rl;font:700 9px/1 system-ui,sans-serif;letter-spacing:1.5px;color:#fff;cursor:pointer;opacity:.5;transition:opacity .15s,box-shadow .15s}
.keys button:hover{opacity:.8}.keys button.on{opacity:1;box-shadow:0 0 10px var(--kc)}.keys button:focus-visible{outline:2px solid #5b9dff;outline-offset:2px}
/* Real phone / small window: screen fills the viewport, keeping a 10px strip on each side; the right strip holds the keys. */
@media (max-width:520px),(max-height:620px) and (max-width:900px){.dev{width:100vw;height:100dvh;border-width:0 10px;border-color:#2a303c;border-radius:0;box-shadow:none}.sb{display:none}.home{padding-top:28px!important}
 .keys{right:0;top:22%}.keys button{width:10px;border-radius:3px 0 0 3px;font-size:7px;letter-spacing:1px}}
.tl-fail{position:fixed;inset:auto 12px 12px;z-index:99;background:#b3261e;color:#fff;padding:10px 14px;border-radius:10px;font:13px/1.4 system-ui,sans-serif}
.hbar{position:absolute;left:0;right:0;bottom:0;height:24px;z-index:46;display:grid;place-items:center;cursor:pointer;background:none!important;border:0!important;padding:0!important;border-radius:0!important}
.hbar::after{content:'';width:124px;height:5px;border-radius:3px;background:var(--hbc,#fffd)}.dev.at-home .hbar::after{background:#fffd}
.hbar:focus-visible{outline:3px solid #5b9dff!important}
.home{position:absolute;inset:0;z-index:40;background:linear-gradient(165deg,#41609f,#1d2747 55%,#0e1528);color:#fff;padding:52px 22px 44px;overflow:auto}
.home .hc{font-size:58px;font-weight:300;text-align:center;line-height:1.1}.home .hd8{text-align:center;opacity:.85;margin-bottom:26px}
.home .ics{display:grid;grid-template-columns:repeat(4,1fr);gap:18px 8px;margin-bottom:26px}
.home .ics button{background:none!important;border:0!important;color:#fff!important;padding:0!important;font-size:11.5px;display:flex;flex-direction:column;align-items:center;gap:5px;cursor:pointer}
.home .ics i{font-style:normal;width:58px;height:58px;border-radius:15px;display:grid;place-items:center;font-size:28px;box-shadow:0 3px 10px #0005}
.home .ics button.cur i{outline:2px solid #fff;outline-offset:2px}
.home .wg{background:#ffffff26;backdrop-filter:blur(14px);border-radius:20px;padding:14px 16px;font-size:12.5px;line-height:1.45}
.home .wg b{font-size:13.5px}.home .wg small{display:block;opacity:.8;word-break:break-all;margin-top:3px}
.home .wg label{display:flex;gap:6px;align-items:center;margin:8px 0}
.home .wg button{background:#ffffff2e!important;color:#fff!important;border:0!important;border-radius:10px!important;padding:6px 12px!important;cursor:pointer;font:inherit}
.home .wg a{color:#cfe0ff}.home .pg{margin-top:8px}.home .rj{margin-top:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.home .rin{width:7.5em;font:inherit;padding:5px 8px;border-radius:9px;border:0;background:#ffffffe6;color:#14213a}.home .st.bad{color:#ffb4ab}
`;

export function shell({ dev, page, onOpen }) {
  const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
  const sb = document.createElement('div'); sb.className = 'sb';
  sb.innerHTML = '<span class="clk"></span><span aria-hidden="true">5G ▮▮▮ 87%</span>';
  dev.prepend(sb);

  const other = page === 'social' ? 'app' : 'social', abs = p => new URL(pageUrl(p), location.href).href;
  const home = document.createElement('div'); home.className = 'home'; home.hidden = true; home.setAttribute('role', 'dialog'); home.setAttribute('aria-label', 'Home screen');
  home.innerHTML = `<div class="hc"></div><div class="hd8"></div>
<div class="ics">
 <button data-go="Instagram"><i style="background:linear-gradient(45deg,#f9a03f,#d6246e,#7b2ff7)">📷</i>IG-style</button>
 <button data-go="Facebook"><i style="background:#1877f2">👥</i>FB-style</button>
 <button data-go="app"><i style="background:#14243b;color:#7fb2ff">◈</i>TruthLens</button>
</div>
<div class="wg"><b>◈ TruthLens</b>
 <div style="margin-top:8px">Room <b class="rm"></b> · <span class="st">connecting…</span></div>
 <label><input type="checkbox" class="hints"> Show scenario hints (tags, reading timer)</label>
 <div>Open the ${other === 'app' ? 'TruthLens app' : 'social'} page on another device:<small class="lk"></small></div>
 <div class="pg">Other pages: </div>
 <form class="rj"><input class="rin" maxlength="32" aria-label="Room code" placeholder="room code"><button>Join room</button><button type="button" class="rst">Reset room</button></form>
</div>`;
  dev.append(home);
  home.querySelector('.rm').textContent = room;
  home.querySelector('.lk').textContent = abs(other);
  // Links to the other pages, so no separate index page is needed.
  const PAGES = [['social', 'Social (phone)'], ['app', 'TruthLens (phone)'], ['desktop', 'Desktop']];
  home.querySelector('.pg').insertAdjacentHTML('beforeend', PAGES.filter(p => p[0] !== page).map(p => '<a target="_top" href="' + pageUrl(p[0]) + '">' + p[1] + '</a>').join(' · '));
  home.querySelector('.rin').value = room;
  home.querySelector('.rj').onsubmit = e => {
    e.preventDefault();
    const r = home.querySelector('.rin').value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32) || 'main';
    const u = new URL(location.href); u.searchParams.set('room', r); u.searchParams.delete('open'); location.href = u.href;
  };
  home.querySelector(`[data-go="${page === 'app' ? 'app' : ''}"]`)?.classList.add('cur');

  const hb = document.createElement('button'); hb.className = 'hbar'; hb.setAttribute('aria-label', 'Home'); hb.title = 'Home';
  dev.append(hb);

  // Side keys on the right edge of the phone: switch between the two look-alike social apps.
  const wrap = document.createElement('div'); wrap.className = 'devwrap';
  dev.replaceWith(wrap); wrap.append(dev);
  const keys = document.createElement('div'); keys.className = 'keys';
  keys.innerHTML = '<button data-go="Instagram" style="background:linear-gradient(#f9a03f,#d6246e,#7b2ff7);--kc:#d6246e" title="Instagram-style app" aria-label="Switch to the Instagram-style app">IG</button>'
    + '<button data-go="Facebook" style="background:#1877f2;--kc:#1877f2" title="Facebook-style app" aria-label="Switch to the Facebook-style app">FB</button>';
  wrap.append(keys);

  const tick = () => {
    const d = new Date(), t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    sb.querySelector('.clk').textContent = t; home.querySelector('.hc').textContent = t;
    home.querySelector('.hd8').textContent = d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick(); setInterval(tick, 15000);

  const hintsOn = () => { try { return localStorage.getItem('tl_hints') === '1'; } catch { return false; } }; // off unless turned on
  const applyHints = v => { document.body.classList.toggle('hints', v); home.querySelector('.hints').checked = v; };
  applyHints(hintsOn());
  home.querySelector('.hints').onchange = e => { applyHints(e.target.checked); try { localStorage.setItem('tl_hints', e.target.checked ? '1' : '0'); } catch {} };

  const open = () => { home.hidden = false; dev.classList.add('at-home'); };
  const close = () => { home.hidden = true; dev.classList.remove('at-home'); };
  hb.onclick = () => home.hidden ? open() : close();
  const go = name => {
    if (name === 'app') { if (page === 'app') close(); else location.href = pageUrl('app'); }
    else if (page === 'social') { close(); onOpen && onOpen(name); }
    else location.href = pageUrl('social', { app: name });
  };
  home.onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); };
  keys.onclick = e => { const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go); };
  window.__tlReady = true;
  home.querySelector('.rst').onclick = async () => {
    if (!confirm('Wipe all checks and settings in room “' + room + '” for every device in it?')) return;
    try { await post('reset'); } catch (e) { alert(e.message); }
    location.reload();
  };

  return {
    open, close,
    setStatus(text, bad) { const s = home.querySelector('.st'); s.textContent = text; s.classList.toggle('bad', !!bad); },
    markApp(name) {
      home.querySelectorAll('[data-go]').forEach(b => b.classList.toggle('cur', b.dataset.go === name));
      keys.querySelectorAll('[data-go]').forEach(b => { b.classList.toggle('on', b.dataset.go === name); b.setAttribute('aria-pressed', b.dataset.go === name); });
    },
  };
}
