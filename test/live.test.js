// node --test test/   (no network, no API key: feeds and the AI are replaced by fakes)
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed } from '../backend/live/rss.js';
import { tokens, retrieve } from '../backend/live/match.js';
import { merge } from '../backend/live/feeds.js';
import { runCheck, verdict, pickSources } from '../backend/live/check.js';
import { handleV1 } from '../backend/live/handler.js';

const RSS = `<?xml version="1.0"?><rss><channel><title>X</title>
<item><title><![CDATA[Factory fire in Shah Alam: 2 injured, 10 treated for smoke]]></title><link>https://ex.my/a</link>
<description>&lt;p&gt;Firefighters put out a blaze at an industrial park in Shah Alam &amp;amp; nearby.&lt;/p&gt;</description><pubDate>Sat, 05 Dec 2026 03:00:00 +0000</pubDate></item>
<item><title>OPR kekal pada 2.75 peratus</title><link>https://ex.my/b</link><description>Bank Negara kekalkan kadar.</description></item>
<item><title>No link here</title></item>
</channel></rss>`;

test('rss: titles, links, CDATA, double-escaped html, dates', () => {
  const it = parseFeed(RSS);
  assert.equal(it.length, 2);
  assert.equal(it[0].title, 'Factory fire in Shah Alam: 2 injured, 10 treated for smoke');
  assert.equal(it[0].summary, 'Firefighters put out a blaze at an industrial park in Shah Alam & nearby.');
  assert.equal(it[0].published, Date.parse('2026-12-05T03:00:00Z'));
  assert.equal(it[1].published, null);
});

test('match: tokens keep numbers, drop stopwords, split Chinese into pairs', () => {
  assert.deepEqual(tokens('BREAKING: 12 people injured in Shah Alam!'), ['12', 'people', 'injured', 'shah', 'alam']);
  assert.deepEqual(tokens('莎阿南大火'), ['莎阿', '阿南', '南大', '大火']);
  assert.ok(tokens('RM30 sebulan').includes('rm30'));
});

test('match: retrieves the right headline per outlet', () => {
  const items = [
    { src: 'a', title: 'Factory fire in Shah Alam: 2 injured', summary: '' },
    { src: 'a', title: 'Floods in Kelantan', summary: '' },
    { src: 'b', title: 'Kebakaran kilang di Shah Alam, 12 cedera', summary: '' },
    { src: 'c', title: 'Badminton: Malaysia wins', summary: '' },
  ];
  const r = retrieve(['factory fire Shah Alam injured', 'kebakaran kilang Shah Alam cedera'], items);
  assert.equal(r.a[0].title, 'Factory fire in Shah Alam: 2 injured');
  assert.equal(r.b[0].title, 'Kebakaran kilang di Shah Alam, 12 cedera');
  assert.equal(r.c, undefined);
});

test('feeds: archive merges, de-duplicates and forgets after 7 days', () => {
  const now = Date.parse('2026-12-05T00:00:00Z');
  const old = [{ link: 'x', title: 'old', published: now - 8 * 86400e3 }, { link: 'y', title: 'kept', published: now - 86400e3 }];
  const m = merge(old, [{ link: 'y', title: 'kept (new copy)', published: now - 86400e3 }, { link: 'z', title: 'new', published: now }], now);
  assert.deepEqual(m.map(i => i.title), ['new', 'kept (new copy)']);
});

test('verdict: same words as the prototype, never true/false', () => {
  assert.equal(verdict(['none', 'none', 'none']).status, 'Not found in any of the 3 sources yet');
  assert.match(verdict(['none', 'none', 'none']).text, /does NOT mean the claim is false/);
  assert.equal(verdict(['ok', 'diff', 'ok'], { diffType: 'figure (injury count)' }).status, 'Sources disagree on details');
  assert.equal(verdict(['ok', 'ok', 'ok']).status, 'Consistent across 3 sources');
  assert.equal(verdict(['ok', 'none', 'ok']).status, 'Found in 2 of 3 sources');
  assert.equal(verdict(['low', 'none', 'none']).status, 'Possible match — please review');
  assert.equal(verdict(['down', 'down', 'down']).status, 'Sources unavailable right now');
  for (const s of [['ok', 'ok', 'ok'], ['none', 'none', 'none'], ['diff', 'ok', 'ok']]) assert.doesNotMatch(JSON.stringify(verdict(s)), /fake|\btrue\b|hoax/i);
});

test('pickSources: exactly 3 known outlets, else the default', () => {
  assert.deepEqual(pickSources(['nst', 'fmt', 'kosmo']), ['nst', 'fmt', 'kosmo']);
  assert.deepEqual(pickSources(['nst', 'fmt']), ['bernama', 'fmt', 'bharian']);
  assert.deepEqual(pickSources(['nst', 'fmt', 'nope']), ['bernama', 'fmt', 'bharian']);
});

// ---- the full pipeline with fakes ----
const FEEDS = {
  bernama: { items: [{ title: 'Factory fire in Shah Alam: 2 injured, 10 treated for smoke inhalation', link: 'https://b/1', summary: '', published: 1 }] },
  fmt: { items: [{ title: '12 hurt in Shah Alam factory fire, say residents', link: 'https://f/1', summary: '', published: 1 }] },
  bharian: { items: [{ title: 'Harga minyak sawit naik', link: 'https://h/1', summary: '', published: 1 }] },
};
const fakeFeeds = async ids => Object.fromEntries(ids.map(id => [id, FEEDS[id] || { items: [] }]));
const fakeAI = (over = {}) => ({
  aiEnabled: () => true,
  extract: async () => ({ is_news: true, claim: 'A factory fire in Shah Alam injured 12 people.', claim_en: 'A factory fire in Shah Alam injured 12 people.', search_terms: ['factory fire', 'Shah Alam', 'kebakaran kilang', 'injured', 'cedera'], language: 'en' }),
  compare: async (claim, per) => ({
    difference_type: 'figure (injury count)',
    sources: per.map(s => s.id === 'bernama' ? { source_id: s.id, best: 0, relation: 'differs', confidence: 0.9, says: '2 injured, 10 treated for smoke', difference: 'injuries: 2 vs 12' }
      : s.id === 'fmt' ? { source_id: s.id, best: 0, relation: 'same', confidence: 0.88, says: '12 hurt, citing residents', difference: '' }
        : { source_id: s.id, best: -1, relation: 'none', confidence: 0.9, says: '', difference: '' }),
  }),
  ...over,
});

test('check (AI): disagreement is reported, each outlet keeps its own words and link', async () => {
  const r = await runCheck({ text: 'Factory fire at an industrial park in Shah Alam this morning. 12 people injured!', lang: 'en', sources: ['bernama', 'fmt', 'bharian'] }, { ai: fakeAI(), getFeeds: fakeFeeds });
  assert.equal(r.status, 'Sources disagree on details');
  assert.equal(r.mode, 'ai');
  assert.deepEqual(r.sources.map(s => s.state), ['diff', 'ok', 'none']);
  assert.equal(r.sources[0].link, 'https://b/1');
  assert.match(r.text, /figure \(injury count\)/);
});

test('check (AI): low confidence is only a possible match', async () => {
  const ai = fakeAI({ compare: async (c, per) => ({ difference_type: '', sources: per.map(s => ({ source_id: s.id, best: s.items.length ? 0 : -1, relation: s.items.length ? 'same' : 'none', confidence: 0.6, says: 'x', difference: '' })) }) });
  const r = await runCheck({ text: 'Factory fire at an industrial park in Shah Alam this morning.', sources: ['bernama', 'fmt', 'bharian'], threshold: 0.8 }, { ai, getFeeds: fakeFeeds });
  assert.equal(r.status, 'Possible match — please review');
});

test('check (AI): not news → nothing compared', async () => {
  const ai = fakeAI({ extract: async () => ({ is_news: false, claim: '', claim_en: '', search_terms: [], language: 'en' }) });
  const r = await runCheck({ text: 'We tried 5 nasi lemak stalls in PJ so you don’t have to' }, { ai, getFeeds: async () => { throw new Error('must not fetch'); } });
  assert.equal(r.not_news, true);
});

test('check: AI failure falls back to keywords, which never claim agreement', async () => {
  const ai = fakeAI({ extract: async () => { throw new Error('timeout'); } });
  const r = await runCheck({ text: 'Factory fire Shah Alam 12 injured', sources: ['bernama', 'fmt', 'bharian'] }, { ai, getFeeds: fakeFeeds });
  assert.equal(r.mode, 'keyword');
  assert.ok(r.sources.every(s => s.state === 'low' || s.state === 'none'));
  assert.equal(r.status, 'Possible match — please review');
  assert.match(r.notes[0], /AI unavailable/);
});

test('check: an outlet whose feed is down is not counted as "not found"', async () => {
  const r = await runCheck({ text: 'Factory fire Shah Alam 12 injured', sources: ['bernama', 'fmt', 'nst'] }, { ai: fakeAI(), getFeeds: fakeFeeds });
  assert.equal(r.sources[2].state, 'down');
});

// ---- API ----
test('api: validation, cache and rate limit', async () => {
  const deps = { ai: fakeAI(), getFeeds: fakeFeeds };
  assert.equal((await handleV1({ method: 'GET', op: 'health' })).body.ok, true);
  assert.equal((await handleV1({ method: 'GET', op: 'sources' })).body.sources.length, 10);
  assert.equal((await handleV1({ method: 'POST', op: 'check', body: '{"text":"hi"}' }, deps)).status, 400);
  assert.equal((await handleV1({ method: 'POST', op: 'check', body: 'nope' }, deps)).status, 400);
  assert.equal((await handleV1({ method: 'GET', op: 'check' }, deps)).status, 405);
  const body = JSON.stringify({ text: 'Factory fire at an industrial park in Shah Alam, 12 injured', sources: ['bernama', 'fmt', 'bharian'], client: 'test-client-1' });
  const a = await handleV1({ method: 'POST', op: 'check', body }, deps), b = await handleV1({ method: 'POST', op: 'check', body }, deps);
  assert.equal(a.body.cached, false); assert.equal(b.body.cached, true); assert.equal(b.body.status, a.body.status);
  let last;
  for (let i = 0; i < 45; i++) last = await handleV1({ method: 'POST', op: 'check', body: JSON.stringify({ text: 'Rate limit test number ' + i + ' about floods', client: 'test-client-2' }) }, deps);
  assert.equal(last.status, 429);
});

test('rss: repairs double-encoded UTF-8 and drops "Section : " prefixes', async () => {
  const { demojibake } = await import('../backend/live/rss.js');
  assert.equal(demojibake('Region\u00e2\u0080\u0099s Future'), 'Region’s Future');
  assert.equal(demojibake('café 莎阿南'), 'café 莎阿南');
  assert.equal(parseFeed('<rss><item><title>General : Saarani Urges Young ASEAN Leaders</title><link>https://x/1</link></item></rss>')[0].title, 'Saarani Urges Young ASEAN Leaders');
});

test('ai: answers that bend the schema are rejected, not trusted', async () => {
  const { valid } = await import('../backend/live/ai.js');
  const S = { type: 'object', properties: { relation: { type: 'string', enum: ['same', 'none'] }, confidence: { type: 'number' }, terms: { type: 'array', items: { type: 'string' } } }, required: ['relation', 'confidence', 'terms'] };
  assert.deepEqual(valid({ relation: 'same', confidence: 0.9, terms: ['a'] }, S), { relation: 'same', confidence: 0.9, terms: ['a'] });
  assert.throws(() => valid({ relation: 'true', confidence: 0.9, terms: [] }, S), /unexpected value/);
  assert.throws(() => valid({ relation: 'same', confidence: '0.9', terms: [] }, S), /not a number/);
  assert.throws(() => valid({ relation: 'same', terms: [] }, S), /lacks confidence/);
});
