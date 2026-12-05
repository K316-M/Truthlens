// Minimal RSS 2.0 / Atom reader (no dependencies). Returns [{ title, link, summary, published }].

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—' };
export const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#'
  ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
const unwrap = s => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1');
// Feeds escape their HTML twice in places, so decode, strip tags, then decode again.
// Some feeds encode UTF-8 twice ("Region’s" arrives as "RegionÃ¢Â€Â™"); undo that when the text is clearly affected.
export function demojibake(s) {
  if (!/[Â-ô][\u0080-¿]/.test(s) || /[^\u0000-ÿ]/.test(s)) return s;
  const t = Buffer.from(s, 'latin1').toString('utf8');
  return t.includes('�') ? s : t;
}
export const clean = s => demojibake(decode(decode(unwrap(s || '')).replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim());

function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? m[1] : '';
}

export function parseFeed(xml) {
  const out = [];
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  for (const b of items) {
    const title = clean(tag(b, 'title')).replace(/^[A-Z][A-Za-z&]+(?: [A-Z][A-Za-z&]+)? : /, ''); // "General : …" section prefixes
    let link = clean(tag(b, 'link'));
    if (!link) { const m = b.match(/<link[^>]*href="([^"]+)"/i); if (m) link = decode(m[1]); }
    const summary = clean(tag(b, 'description') || tag(b, 'summary') || tag(b, 'content:encoded')).slice(0, 300);
    const d = Date.parse(clean(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date')));
    if (title && /^https?:\/\//.test(link)) out.push({ title: title.slice(0, 300), link, summary, published: Number.isFinite(d) ? d : null });
  }
  return out;
}
