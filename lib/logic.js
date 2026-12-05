// Shared by the server (api/) and all pages (social.html, app.html, desktop.html).
// Every result here is a hard-coded FIXTURE: no live AI, news or fact-check API is called.

// News sources: PARODY names, loosely inspired by Malaysian outlets. Fictional — no outlet said any of this.
// lang: language of the outlet · kind: what it is · av: avatar letter · col: avatar colour
export const SRC = [
  { name: '月洲日报 Moon Chew Daily', lang: '中文', kind: 'Chinese-language daily', av: '月', col: '#c62828' },
  { name: 'The Comet', lang: 'EN', kind: 'English daily', av: 'C', col: '#6a1b9a' },
  { name: 'Bernasi', lang: 'BM · EN', kind: 'National news agency', av: 'B', col: '#00695c' },
  { name: 'MalaysiaNanti', lang: 'EN · BM · 中文', kind: 'Online news', av: 'N', col: '#ef6c00' },
  { name: 'Free Malaysia Tomorrow', lang: 'EN · BM', kind: 'Online news', av: 'F', col: '#1565c0' },
  { name: 'Berita Bulanan', lang: 'BM', kind: 'Malay-language daily', av: 'BB', col: '#2e7d32' },
  { name: '光滑日报 Smooth Daily', lang: '中文', kind: 'Chinese-language daily', av: '光', col: '#ad1457' },
  { name: 'Old Straits Times', lang: 'EN', kind: 'English daily', av: 'O', col: '#37474f' },
];
export const SRCN = SRC.map(s => s.name);
export const APPS = { Instagram: 'ig', Facebook: 'fb' };
// How TruthLens reaches posts on the PHONE (the computer always uses the browser extension).
export const PATHS = {
  android: ['Floating button over the apps (Android)', 'A ◈ Check button floats over IG/FB when the post in view looks like news, and news posts you stop on can be checked automatically. Results arrive as notifications. Needs Android’s “display over other apps” and accessibility permissions.'],
  ext: ['Extension in a mobile browser', 'For IG/FB opened in a phone browser that supports extensions: same ◈ Check button and automatic checks, but only on those websites, not in the apps. Results arrive as notifications.'],
  share: ['Share to TruthLens only (works on iPhone)', 'Nothing runs while you scroll: no ◈ button and no automatic checks. Tap Share → TruthLens on a post; the result arrives as a notification. Most private.'],
};
// What a check can be about, and which signals the device may read from it (only the names are sent).
export const MEDIA = { post: 'post', reel: 'short video', story: 'story' };
export const SIGNALS = ['post text', 'image text (on-device OCR)', 'caption', 'on-screen text (on-device OCR)', 'speech (on-device transcript)'];
export const STEPS = ['+30 min', '+2 h', 'Next morning'];
export const LINKS = [['Ministry of Finance (reference portal)', 'https://www.mof.gov.my/'], ['Bernama (reference portal)', 'https://www.bernama.com/'], ['Sebenarnya.my (reference portal)', 'https://sebenarnya.my/']];
// Each device has its OWN settings. Phone only: path (how TruthLens reaches the apps), vid (read reels and stories).
// Computer only: btn (show ◈ Check on posts). The computer always works as a browser extension (path 'ext').
export const DEVS = { phone: 'phone', desktop: 'computer' };
export const DEF_CFG = {
  phone: { apps: { Instagram: 1, Facebook: 1 }, path: 'android', auto: 1, vid: 1, speed: 240, thr: 80, sel: [0, 1, 2], muted: 0 },
  desktop: { apps: { Instagram: 1, Facebook: 1 }, path: 'ext', auto: 1, btn: 1, speed: 300, thr: 80, sel: [1, 3, 6], muted: 0 },
};

// Per-claim fixtures: ONE ENTRY PER SOURCE (same order as SRC), so the 3 sources you pick change the result.
// s = similarity, n = what that source says, d = 1 if it differs from the post, {} = nothing found.
const none = () => SRC.map(() => ({}));
export const C = {
  petrol: { f: none(), later: { status: 'Still unconfirmed after re-checks', tone: 'warn', text: 'None of your 3 sources reported it by the next morning. Treat it as unconfirmed and avoid sharing until an official source confirms. The check has now expired.' } },
  rate: { f: [{ s: .93, n: 'OPR kept unchanged' }, { s: .91, n: 'OPR unchanged after the meeting' }, { s: .95, n: 'OPR maintained' }, { s: .88, n: 'rate left unchanged' }, { s: .86, n: 'OPR stays put' }, { s: .74, n: 'OPR kekal (short brief only)' }, { s: .9, n: '隔夜政策利率维持不变' }, { s: .89, n: 'rate held' }] },
  fire: { type: 'figure (injury count)', f: [{ s: .92, n: '12 injured (early report)' }, { s: .9, d: 1, n: '2 injured, 10 treated for smoke' }, { s: .91, d: 1, n: '2 injured' }, { s: .88, d: 1, n: '2 injured' }, { s: .87, n: '12 injured, citing residents' }, {}, { s: .9, n: '12人受伤' }, { s: .85, d: 1, n: '2 hurt' }] },
  toll: { f: [{ s: .9, n: 'toll-free for 3 days over Hari Raya' }, { s: .88, n: 'free tolls on 3 days of the festive season' }, {}, { s: .84, n: 'toll-free for 3 days' }, { s: .86, n: '3-day toll exemption' }, { s: .91, n: 'tol percuma 3 hari' }, { s: .89, n: '开斋节免过路费3天' }, {}] },
  ewallet: { f: none() },
  // Big: a weather alert every outlet carries.
  flood: { f: [{ s: .95, n: '橙色警报：吉兰丹、登嘉楼、彭亨豪雨至周日' }, { s: .93, n: 'Orange alert for heavy rain in three east coast states until Sunday' }, { s: .94, n: 'Continuous heavy rain warning: Kelantan, Terengganu, Pahang' }, { s: .9, n: 'East coast on orange alert as monsoon rain continues' }, { s: .89, n: 'Heavy rain alert for Kelantan, Terengganu and Pahang' }, { s: .93, n: 'Amaran jingga hujan lebat di tiga negeri' }, { s: .92, n: '东海岸三州发布豪雨橙色警报' }, { s: .88, n: 'Monsoon: orange alert until Sunday' }] },
  // Medium: the event is reported, but sources disagree on which districts.
  haze: { type: 'scope (which districts)', f: [{ s: .9, n: 'Petaling, Klang and Gombak schools go online on Tuesday' }, { s: .89, d: 1, n: 'Only schools in Klang district switch to online classes' }, { s: .92, d: 1, n: 'Klang district only, says the state education department' }, { s: .88, n: 'Three districts move to online classes on Tuesday' }, { s: .87, d: 1, n: 'Online classes for Klang schools on Tuesday' }, { s: .9, d: 1, n: 'PdPR di daerah Klang sahaja' }, { s: .91, n: '巴生、八打灵、鹅唛三县学校周二网课' }, { s: .86, d: 1, n: 'Klang district schools go online' }] },
  // Small and local: only a few outlets carry it.
  croc: { note: 'Small local stories are often carried by only a few outlets — missing coverage does not make it false.', f: [{ s: .86, n: '古晋住宅区沟渠惊现鳄鱼，消拯局到场' }, {}, {}, {}, { s: .82, n: 'Crocodile spotted in Kuching drain, Bomba alerted' }, { s: .88, n: 'Buaya dalam longkang taman perumahan di Kuching' }, { s: .9, n: '古晋花园沟渠现鳄踪' }, {}] },
  // Small, still a rumour: one weak match with no date.
  pasar: { note: 'A source mentions a possible change, but with no confirmed day — check the market or council notice.', f: [{ s: .71, n: 'SS2 traders discussing a new day for the night market (no date yet)' }, {}, {}, {}, {}, {}, { s: .73, n: 'SS2夜市或改日营业，尚未落实' }, {}] },
  water: { f: [{ s: .94, n: 'Sat 9am–11pm, parts of Petaling and Klang' }, { s: .92, n: 'Saturday water cut, 9am to 11pm' }, { s: .9, n: 'scheduled disruption on Saturday' }, { s: .88, n: 'water cut this Saturday' }, { s: .87, n: 'Sat 9am–11pm' }, { s: .93, n: 'gangguan bekalan air Sabtu' }, { s: .91, n: '周六停水，上午9时至晚上11时' }, { s: .86, n: 'Saturday supply disruption' }] },
};

// Check timing (ms): queued → extracting → source 1..3 → done. One check at a time per room.
export const STEP_MS = 700, CHECK_MS = STEP_MS * 5;

export const st1 = (f, thr) => f.s == null ? 'none' : f.s < thr ? 'low' : f.d ? 'diff' : 'ok';

// sel = the 3 sources used for this check (records keep the selection they were checked with).
export function verdict(k, cfg, late, sel) {
  const c = C[k]; if (!c) return null;
  if (late && late[k] && c.later) return c.later;
  const thr = cfg.thr / 100, st = (sel || cfg.sel).map(i => st1(c.f[i] || {}, thr)), n = x => st.filter(y => y === x).length;
  if (n('none') === 3) return { status: 'Not found in any of the 3 sources yet', tone: 'warn', text: 'No similar report found. This does NOT mean the claim is false — it may be too new, too local, or simply unreported.' };
  if (n('diff')) return { status: 'Sources disagree on details', tone: 'warn', text: 'Difference type: ' + c.type + '. The event is reported, but details differ and may still be updating — each source is shown instead of picking a winner.' };
  if (n('ok') === 3) return { status: 'Consistent across 3 sources', tone: 'good', text: 'All 3 sources report the same core facts as this claim.' };
  return { status: n('low') ? 'Possible match — please review' : 'Found in ' + (3 - n('none')) + ' of 3 sources', tone: 'warn', text: 'Some matches are below the confidence threshold or missing. We do not call this verified.' + (c.note ? ' ' + c.note : '') };
}

export const short = v => v.status.startsWith('Not found') ? 'Not found yet' : v.status.startsWith('Sources') ? 'Details differ' : v.status.startsWith('Consistent') ? 'Consistent' : v.status.startsWith('Still') ? 'Unconfirmed' : 'Review';

// Progress of a record at time `now` (server clock). n: -2 queued, -1 extracting, 0..3 sources compared.
export function progress(r, now) {
  if (now >= r.doneAt) return { state: 'done', n: 3 };
  const e = now - r.startAt;
  if (e < 0) return { state: 'checking', n: -2 };
  const f = (r.doneAt - r.startAt) / CHECK_MS, n = Math.floor(e / (STEP_MS * f)) - 1;
  return { state: 'checking', n: Math.max(-1, Math.min(3, n)) };
}

export function notifText(k, cfg, late, sel) {
  const v = verdict(k, cfg, late, sel);
  const body = C[k].later && !(late && late[k]) && v.status.startsWith('Not found') ? 'No similar report in your 3 sources yet. We will re-check and tell you if it changes.' : v.text;
  return { title: '◈ ' + v.status, body: body.length > 140 ? body.slice(0, 140).replace(/\s+\S*$/, '') + '…' : body };
}

export const allowedTrigger = (cfg, app, why) => why.startsWith('P0') ? (cfg.path === 'share' || !!cfg.apps[app]) : (!!cfg.apps[app] && cfg.path !== 'share');
