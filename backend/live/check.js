// One check: claim → headlines from the user's 3 outlets → per-outlet comparison → overall status.
// Same status words as the prototype: it compares, it never calls a post true or false.
import * as AI from './ai.js';
import { getFeeds } from './feeds.js';
import { retrieve } from './match.js';
import { byId, DEFAULT_SEL } from './sources.js';

export const KEYWORD_MIN = 0.45; // keyword score from which a headline is shown as a possible match

export function pickSources(ids) {
  const sel = [...new Set((Array.isArray(ids) ? ids : []).filter(id => byId[id]))];
  return sel.length === 3 ? sel : DEFAULT_SEL;
}

// states: one of ok | diff | low | none | down per outlet.
export function verdict(states, { diffType = '', mode = 'ai' } = {}) {
  const n = x => states.filter(y => y === x).length;
  if (n('down') === states.length) return { status: 'Sources unavailable right now', tone: 'mut', text: 'Truthlens could not read any of your 3 outlets. Nothing was compared — try again in a few minutes.' };
  if (n('none') + n('down') === states.length) return { status: 'Not found in any of the 3 sources yet', tone: 'warn', text: 'No similar report found. This does NOT mean the claim is false — it may be too new, too local, or simply unreported.' + (n('down') ? ' One outlet could not be read.' : '') };
  if (n('diff')) return { status: 'Sources disagree on details', tone: 'warn', text: (diffType ? 'Difference type: ' + diffType + '. ' : '') + 'The event is reported, but details differ and may still be updating — each source is shown instead of picking a winner.' };
  if (n('ok') === states.length) return { status: 'Consistent across 3 sources', tone: 'good', text: 'All 3 sources report the same core facts as this claim.' };
  const found = states.length - n('none') - n('down');
  return {
    status: n('low') ? 'Possible match — please review' : 'Found in ' + found + ' of 3 sources', tone: 'warn',
    text: mode === 'keyword'
      ? 'Similar headlines were found by keywords only, so Truthlens cannot say whether the details agree. Open them to compare.'
      : 'Some matches are below the confidence threshold or missing. We do not call this verified.' + (found < 3 ? ' Small or local stories are often carried by only a few outlets — missing coverage does not make it false.' : ''),
  };
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function runCheck({ text, lang, sources, threshold }, deps = {}) {
  const ai = deps.ai || AI, feedsOf = deps.getFeeds || getFeeds;
  const sel = pickSources(sources), thr = clamp(Number(threshold) || 0.8, 0.5, 0.95);
  const t0 = Date.now(), notes = [];
  let mode = 'keyword', claim = text, claimEn = '', terms = [text];

  // 1. Is it news, and what exactly is claimed?
  if (ai.aiEnabled()) {
    try {
      const x = await ai.extract(text, lang);
      if (!x.is_news) return { not_news: true, status: 'No news claim found', tone: 'mut', text: 'Truthlens did not find a checkable news claim in this post, so nothing was compared.', mode: 'ai', sources: [], sel, ms: Date.now() - t0 };
      mode = 'ai'; claim = x.claim || text; claimEn = x.claim_en || ''; terms = [claim, claimEn, ...x.search_terms];
    } catch (e) { notes.push('AI unavailable (' + e.message + '); keyword-only comparison.'); }
  }

  // 2. Headlines from the 3 outlets, then the few worth comparing.
  const feeds = await feedsOf(sel);
  const items = sel.flatMap(id => (feeds[id]?.items || []).map(it => ({ ...it, src: id })));
  const hits = retrieve(terms, items, { k: 4, min: mode === 'ai' ? 0.12 : 0.2 });

  // 3. Compare.
  let cmp = null;
  if (mode === 'ai' && sel.some(id => hits[id]?.length)) {
    try { cmp = await ai.compare(claim, sel.map(id => ({ id, name: byId[id].name, items: hits[id] || [] }))); }
    catch (e) { notes.push('AI comparison failed (' + e.message + '); keyword-only comparison.'); mode = 'keyword'; }
  } else if (mode === 'ai') { /* nothing retrieved: no need to ask the model */ }

  const out = sel.map(id => {
    const src = byId[id], f = feeds[id] || {}, list = hits[id] || [];
    const base = { id, name: src.name, site: src.site };
    if (!f.items?.length) return { ...base, state: 'down', note: 'Feed could not be read' };
    if (cmp) {
      const c = cmp.sources.find(s => s.source_id === id), it = c && c.best >= 0 ? list[Math.round(c.best)] : null;
      if (!c || c.relation === 'none' || !it) return { ...base, state: 'none' };
      const conf = clamp(c.confidence, 0, 1);
      const state = c.relation === 'related' || conf < thr ? 'low' : c.relation === 'differs' ? 'diff' : 'ok';
      return { ...base, state, confidence: Math.round(conf * 100) / 100, says: c.says, difference: c.difference || '', title: it.title, link: it.link, published: it.published };
    }
    const it = list[0];
    if (!it || it.score < KEYWORD_MIN) return { ...base, state: 'none' };
    return { ...base, state: 'low', keyword_score: it.score, says: '', title: it.title, link: it.link, published: it.published };
  });

  const v = verdict(out.map(s => s.state), { diffType: cmp?.difference_type, mode: cmp ? 'ai' : 'keyword' });
  return { ...v, mode: cmp || mode === 'ai' ? 'ai' : 'keyword', claim, claim_en: claimEn, threshold: thr, sel, sources: out, notes, ms: Date.now() - t0 };
}
