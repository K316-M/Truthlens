// Shared by the server (backend/) and all pages (social.html, app.html, desktop.html).
// No results are stored here: every check is done by the AI back end (backend/ai.js) against the test news library.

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
export const LINKS = [['Ministry of Finance (reference portal)', 'https://www.mof.gov.my/'], ['Bernama (reference portal)', 'https://www.bernama.com/'], ['Sebenarnya.my (reference portal)', 'https://sebenarnya.my/']];
// Each device has its OWN settings. Phone only: path (how TruthLens reaches the apps), vid (read reels and stories).
// Computer only: btn (show ◈ Check on posts). The computer always works as a browser extension (path 'ext').
export const DEVS = { phone: 'phone', desktop: 'computer' };
export const DEF_CFG = {
  phone: { apps: { Instagram: 1, Facebook: 1 }, path: 'android', auto: 1, vid: 1, speed: 240, thr: 80, sel: [0, 1, 2], muted: 0 },
  desktop: { apps: { Instagram: 1, Facebook: 1 }, path: 'ext', auto: 1, btn: 1, speed: 300, thr: 80, sel: [1, 3, 6], muted: 0 },
};

// How long the pages wait for the AI before showing the check as failed (the server gives up after 90 s).
export const GIVE_UP_MS = 120e3;

// Progress of a record at time `now` (server clock): checking until the AI's result is stored.
export function progress(r, now) {
  if (r.doneAt) return { state: 'done', n: 3 };
  if (now - r.startAt > GIVE_UP_MS) return { state: 'done', n: 3, lost: true };
  return { state: 'checking', n: -1 };
}

// The result to show: the one the AI back end stored, or a plain failure if it never arrived.
export function resultOf(r, now) {
  if (r.result) return r.result;
  if (progress(r, now).lost) return { status: 'Could not check right now', tone: 'warn', error: true, text: 'The check did not finish. Nothing was compared, so this says nothing about the post. Try again later.', sources: [] };
  return null;
}

export const short = v => v.status.startsWith('Not found') ? 'Not found yet' : v.status.startsWith('Sources') ? 'Details differ' : v.status.startsWith('Consistent') ? 'Consistent' : v.status.startsWith('Could not') ? 'Not checked' : v.status.startsWith('No news') ? 'No claim' : 'Review';

export const allowedTrigger = (cfg, app, why) => why.startsWith('P0') ? (cfg.path === 'share' || !!cfg.apps[app]) : (!!cfg.apps[app] && cfg.path !== 'share');
