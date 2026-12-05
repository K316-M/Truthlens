// Keyword retrieval over the headline archive: finds the few headlines per outlet worth showing to the AI.
// Works for English and Malay words and Chinese characters (as 2-character pieces). Scores are 0–1.

const STOP = new Set(('a an the and or but of to in on at for from by with as is are was were be been being it its this that these those ' +
  'will would can could should may might has have had do does did not no yes you your we our they their he she his her i me my ' +
  'just now new news today breaking share please viral said says say about after before over into up out more most very all every ' +
  'dan atau tetapi yang di ke dari pada untuk dengan ini itu ia adalah akan telah sudah boleh tidak bukan ada kita kami anda mereka ' +
  'dia saya juga lagi oleh dalam bagi sebagai kerana sebab tolong sebarkan semua kepada hari ni tu je pun lah kah terkini tular viral ' +
  'berita sila kongsi orang').split(/\s+/));

const CJK = /[㐀-鿿豈-﫿]/;

export function tokens(text) {
  const t = String(text || '').normalize('NFKC').toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/rm\s?(\d)/g, 'rm$1');
  const out = [];
  // Latin words and numbers (keep 95 in "ron95", keep "12" — numbers matter for comparing details).
  for (let w of t.match(/[a-z0-9][a-z0-9'’-]*/g) || []) {
    w = w.replace(/['’].*$/, '').replace(/-+$/, '');
    if (w.length > 4) w = w.replace(/(nya|lah|kah)$/, '');
    if (w.length < 2 && !/\d/.test(w)) continue;
    if (!STOP.has(w)) out.push(w);
  }
  // Chinese: overlapping 2-character pieces.
  for (const run of t.match(/[㐀-鿿豈-﫿]+/g) || []) {
    if (run.length === 1) out.push(run);
    for (let i = 0; i < run.length - 1; i++) out.push(run.slice(i, i + 2));
  }
  return out;
}

export const hasCJK = s => CJK.test(s || '');

// items: [{ src, title, summary, ... }] across all selected outlets. query: string or array of strings.
// Returns, per outlet, the top `k` items with score >= `min`, best first.
export function retrieve(query, items, { k = 4, min = 0.15 } = {}) {
  const q = [...new Set((Array.isArray(query) ? query : [query]).flatMap(tokens))];
  if (!q.length || !items.length) return {};
  const docs = items.map(it => { const title = new Set(tokens(it.title)), all = new Set([...title, ...tokens(it.summary)]); return { it, title, all }; });
  const df = new Map();
  for (const d of docs) for (const t of d.all) df.set(t, (df.get(t) || 0) + 1);
  const idf = t => Math.log(1 + docs.length / (1 + (df.get(t) || 0)));
  const total = q.reduce((s, t) => s + idf(t), 0);
  const by = {};
  for (const d of docs) {
    let s = 0;
    for (const t of q) if (d.all.has(t)) s += idf(t) * (d.title.has(t) ? 1 : 0.6);
    const score = s / total;
    if (score >= min) (by[d.it.src] ||= []).push({ ...d.it, score: Math.round(score * 100) / 100 });
  }
  for (const id in by) by[id] = by[id].sort((a, b) => b.score - a.score).slice(0, k);
  return by;
}
