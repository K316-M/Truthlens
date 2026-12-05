// Malaysian outlets whose public RSS feeds TruthLens reads. Only headline, short summary, time and link are used:
// no full articles are stored, and every result links back to the outlet.
// Before a public launch, confirm each publisher's feed terms (see README → "News data").
// No Chinese-language outlet yet: their feeds were not reachable without a partnership.

export const SOURCES = [
  { id: 'bernama', name: 'Bernama', lang: 'EN · BM', kind: 'National news agency', site: 'https://www.bernama.com', feeds: ['https://www.bernama.com/en/rssfeed.php', 'https://www.bernama.com/bm/rssfeed.php'] },
  { id: 'fmt', name: 'Free Malaysia Today', lang: 'EN · BM', kind: 'Online news', site: 'https://www.freemalaysiatoday.com', feeds: ['https://www.freemalaysiatoday.com/feed/'] },
  { id: 'nst', name: 'New Straits Times', lang: 'EN', kind: 'English daily', site: 'https://www.nst.com.my', feeds: ['https://www.nst.com.my/feed'] },
  { id: 'malaymail', name: 'Malay Mail', lang: 'EN', kind: 'English daily', site: 'https://www.malaymail.com', feeds: ['https://www.malaymail.com/feed/rss/malaysia'] },
  { id: 'malaysiakini', name: 'Malaysiakini', lang: 'EN', kind: 'Online news', site: 'https://www.malaysiakini.com', feeds: ['https://www.malaysiakini.com/rss/en/news.rss'] },
  { id: 'bharian', name: 'Berita Harian', lang: 'BM', kind: 'Malay-language daily', site: 'https://www.bharian.com.my', feeds: ['https://www.bharian.com.my/feed'] },
  { id: 'hmetro', name: 'Harian Metro', lang: 'BM', kind: 'Malay-language daily', site: 'https://www.hmetro.com.my', feeds: ['https://www.hmetro.com.my/feed'] },
  { id: 'utusan', name: 'Utusan Malaysia', lang: 'BM', kind: 'Malay-language daily', site: 'https://www.utusan.com.my', feeds: ['https://www.utusan.com.my/feed/'] },
  { id: 'kosmo', name: 'Kosmo!', lang: 'BM', kind: 'Malay-language daily', site: 'https://www.kosmo.com.my', feeds: ['https://www.kosmo.com.my/feed/'] },
  { id: 'sinarharian', name: 'Sinar Harian', lang: 'BM', kind: 'Malay-language daily', site: 'https://www.sinarharian.com.my', feeds: ['https://www.sinarharian.com.my/rssFeed/211'] },
];

// A national agency, an online outlet and a Malay-language daily: different owners and languages.
export const DEFAULT_SEL = ['bernama', 'fmt', 'bharian'];
export const byId = Object.fromEntries(SOURCES.map(s => [s.id, s]));
export const publicList = () => SOURCES.map(({ feeds, ...s }) => s);
