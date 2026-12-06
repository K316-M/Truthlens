# TruthLens

TruthLens works behind Facebook and Instagram. When you stop on a post that looks like news, it compares the post with what 3 news outlets of your choice report and sends you a notification. It compares; it does not judge. “Not found” never means “false”.

This repository has two parts that share one back end:

- **The clickable demo**: a simulated computer and phone with a Facebook-style and an Instagram-style site, and the TruthLens app. Posts are checked by **real AI** (Google Gemini) in real time, against a test news library. Live at https://truthlens-vert-seven.vercel.app
- **The browser extension** (`extension/`): TruthLens on the real facebook.com and instagram.com, comparing posts with the **real headlines of Malaysian outlets** (public RSS feeds), with a link to each outlet's article. See [Browser extension](#browser-extension-real-news).

## Tech stack and back-end flow

| Layer | Technology |
|---|---|
| Front end (demo) | Plain HTML, CSS and JavaScript modules. No framework, no build step |
| Browser extension | Chrome / Edge, Manifest V3: content script, service worker, `chrome.storage`, notifications |
| Back end | Node.js 22 serverless functions on Vercel (region: Singapore) |
| AI | Google Gemini through the official SDK `@google/genai`, answering in a fixed JSON schema |
| Storage | Upstash Redis (REST): demo rooms, RSS headline archive, result cache, rate limits, daily AI limit |
| News | Demo: invented test library (`backend/news-library.js`). Extension: public RSS feeds of 10 Malaysian outlets |

**Demo pages (`/api/*`, `backend/api.js`)**

1. The page decides on the device whether a post looks like news, then sends it: `POST /api/check` stores it in the room (Redis) and answers at once.
2. The same page sends `POST /api/run`: Gemini compares the post with the test-library articles of the user's 3 outlets, fixed rules (`judge()`) turn the answer into a status, and the result and a notification are stored in the room.
3. Every page polls `GET /api/state` each second, so the notification appears and the post's button turns into **✓ Checked**, on the computer and the phone alike.

**Browser extension (`/api/v1/*`, `backend/live/`)**

1. The content script decides on the device whether a post looks like news. Nothing is sent before the user presses **Start** in the settings.
2. The service worker sends one post at a time to `POST /api/v1/check`, which checks the rate limits and a 30-minute cache, then:
   1. Gemini pulls out the one checkable claim and search terms (English and Malay), or says it is not news.
   2. The RSS feeds of the user's 3 outlets are read (at most every 10 minutes; headlines kept 7 days in Redis).
   3. Keyword search picks the 4 closest headlines per outlet.
   4. Gemini compares the claim with them: same / differs / related / none, with confidence.
   5. Fixed rules give the status. Each outlet keeps its own headline and **article link**.
3. The result arrives as a notification, the post's button turns into **✓ Checked**, and the result page has **Open the article on …** for each outlet.

Without AI (no key, or the daily limit reached) the extension's API still compares by keywords and says so; the demo says “Could not check right now”.

## How the demo works

| Part | Where | What it does |
|---|---|---|
| Front end | `frontend/` | Shows the computer, the phone and TruthLens. On the device it decides which posts look like news (simulated filter) and sends only those. It never decides a result. |
| Back end | `backend/`, served by `api/[op].js` on Vercel | Passes results, settings and notifications between the pages of one room, and runs each check with the AI. |
| AI | `backend/ai.js` | Sends Gemini the post and the recent articles of the user's 3 chosen outlets. Gemini answers in a fixed JSON shape: is it news, the claim, and for each outlet the matching article, `same` / `different` / `related` / `none`, its confidence and what the article says. |
| Status words | `judge()` in `backend/api.js` | Fixed rules turn that answer into one of the status phrases (below the user's confidence threshold a match is only “possible”). The model never writes the verdict words itself. |
| Test news library | `backend/news-library.js` | Invented articles from the 8 parody outlets. The posts are invented too, so they are compared with this library, not with live news. |

A check takes two requests: `/api/check` records the post at once, and `/api/run` (sent right after by the same page) runs the AI and stores the result, which then arrives as a notification. If the AI cannot answer (no key, quota used up, error), the result says “Could not check right now” and claims nothing about the post.

The endpoints and JSON shapes are in [`API.md`](API.md).

## Folders

| Path | What it is |
|---|---|
| `frontend/desktop.html` | Computer: a browser showing the Facebook-style site, with TruthLens in the taskbar |
| `frontend/social.html` | Phone: Instagram-style and Facebook-style apps |
| `frontend/app.html` | Phone: the TruthLens app (also opened as a window on the computer) |
| `frontend/lib/` | Shared page code: `client.js` (talks to the back end), `config.js` (back-end address, `''` = same site), posts, styles |
| `frontend/img/` | Stock photos used in the posts (see [Data sources and credits](#data-sources-and-credits)) |
| `backend/` | `api.js` (demo API and status rules), `ai.js` (Gemini), `news-library.js` (test news), `store.js` (Upstash Redis, or memory locally), `dev-server.js` (local server) |
| `backend/live/` | The extension's API: `handler.js` (endpoints, limits, cache), `check.js` (one check, status rules), `ai.js` (Gemini prompts), `feeds.js` + `rss.js` (RSS reading), `match.js` (keyword search), `sources.js` (the 10 outlets) |
| `api/[op].js`, `api/v1/[op].js` | Vercel's entry points, which only forward to `backend/` |
| `extension/` | The browser extension (load it unpacked, see below) |
| `test/` | Tests of the extension's API without network or key (`npm test`) |
| `scripts/gemini-test.js` | Checks the AI from the command line (`npm run gemini-test`) |

The pages never talk to each other directly: every check, setting and notification goes through the back end, so a check done on the computer also appears in the phone's TruthLens app.

## Try it

| Page | URL |
|---|---|
| Computer (opens full screen) | `/desktop` (also `/`) |
| Phone: social apps | `/social` |
| Phone: TruthLens app | `/app` |

Add `?room=yourname` to any of them to get your own room. Pages in the same room share results. Click the page once so notification sounds can play.

**Computer (`/desktop`)**
- It opens **full screen**, like pressing F11. The browser shows one site (Facebook-style), with no tabs. Move the mouse to the **top edge** for the address bar and to the **bottom edge** for the taskbar. **Esc** or **⛶** in the address bar switches between full screen and a window.
- A check starts when you stay on a news post long enough to read it, press **◈ Check** on it, or press **Share**. Reels and stories are checked too.
- Results arrive as notifications at the bottom right. **View details** opens the TruthLens window.
- Taskbar → **⌃** → **◈** opens the TruthLens menu: open TruthLens, notifications, settings, room, links to the phone pages.

**Phone (`/social`, `/app`)**
- The bar at the bottom opens the home screen: IG-style, FB-style and TruthLens apps, the room, and "Show scenario hints".
- **◈ Check** floats over the app while a news post is in focus. Tap a notification to open it in TruthLens.
- The phone and the computer each have **their own settings**: apps allowed, 3 sources, threshold, notifications.

## Browser extension (real news)

**Install (Chrome or Edge, computer)**

1. Download this repository (GitHub → **Code** → **Download ZIP**) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`), turn on **Developer mode**, click **Load unpacked** and choose the `extension` folder.
3. The settings page opens. Read **Before TruthLens starts** (what is sent, and to whom), choose your 3 outlets, then press **Start TruthLens**.
4. Open Facebook or Instagram. To try it without logging in, open the test site: https://truthlens-vert-seven.vercel.app/desktop?tl=off

**What it does**

- Finds posts that look like news **on your computer**. Personal posts, food and ads (“Sponsored”) are skipped, and nothing about them is sent.
- **◈ Check** appears on news posts. With **automatic checks** on (default), a news post that stays on screen long enough to read is checked once; nothing is checked while you scroll.
- The result arrives as a **notification**, and the post's button turns into **✓ Checked**. “Checked” only means the check is finished: what the outlets say, which may be “Not found”, is in the result. Click the button or the notification to open it.
- The result shows what each of your 3 outlets reports, with **Open the article on …**: a link to the outlet's own article, so you can read the source yourself.
- Anywhere else: select text, right-click, **Check with TruthLens**.
- **Stop** in the settings stops all sending until you press Start again.

**Outlets:** Bernama, Free Malaysia Today, New Straits Times, Malay Mail, Malaysiakini, Berita Harian, Harian Metro, Utusan Malaysia, Kosmo!, Sinar Harian (`backend/live/sources.js`). Only the headline, a short summary, the time and the link are used. No Chinese-language outlet yet: their feeds were not reachable.

**Privacy:** sent to the TruthLens server, only for news posts: the post's text (with the text the site already gives for its images), a language guess, your 3 outlets and threshold, and a random id for rate limits. Never sent: your name or account, the page address, pictures, other posts, browsing history. The server sends the text to Google Gemini (**on the free tier, Google may use it to improve its products**) and keeps each result for 30 minutes. Your list of results stays in the browser.

## Using the site to test a browser extension

`/desktop?tl=off` is a **plain test site**: the same Facebook-style feed with the built-in TruthLens switched off. No ◈ buttons, no automatic checks, no notifications, and nothing in the page marks which posts are news. Use it to try a TruthLens extension on posts that always look the same, before trying it on facebook.com. The extension in `extension/` already works there. Its posts are invented, so real outlets will mostly have “No report found”.

For another extension: add the site to `content_scripts.matches` in its `manifest.json` (e.g. `"https://truthlens-vert-seven.vercel.app/desktop*"`), load it unpacked, and open the test site. It should find the news posts and skip the ad (“赞助内容”), the food post and the personal post.

What the extension will find in the page:

| Item | Selector | Text to read |
|---|---|---|
| Feed post | `article.post[data-id]` | `.txt` |
| Headline picture in a post | `.ngh` (headline), `.ngt` (label) | the text drawn on the picture |
| Link preview | `.lmeta` | title and site |
| Reel | `article.post.reel` | caption `.rcap`, on-screen text `.vocr`, subtitles `.vsub` |
| Sponsored post | the post's header contains `赞助内容` | should be skipped |

The page scrolls inside `#page`, not the window. Reels and stories open inside the page (no reload), so watch the page for changes (for example with a `MutationObserver`).

## Run locally

Requires Node.js 22 or later.

1. `npm install`
2. Get a Gemini API key at https://aistudio.google.com (Get API key). Put it in a file named `.env` in this folder: `GEMINI_API_KEY=your-key`. The file is never uploaded (`.gitignore`). Do not put the key anywhere else.
3. `npm run gemini-test` checks the key and the AI with one invented post.
4. `npm run dev`, then open http://localhost:3000. Without a database, rooms are kept in memory. To test with a phone on the same Wi-Fi, open `http://<computer IP>:3000/social?room=x`.
5. For the extension: in its settings, **Advanced → TruthLens server** = `http://localhost:3000`, then **Save & test**.
6. `npm test` runs the tests of the extension's API (no network, no key).

Without a key the pages still work, but every check ends with “Could not check right now”.

## Deploy (Vercel)

1. Import the repository into Vercel (Framework Preset: **Other**, no build command). `vercel.json` serves `frontend/` and runs `api/` as functions in Singapore.
2. **Settings → Environment Variables:** add `GEMINI_API_KEY`. Optional: `TL_DAILY_CAP` (AI checks per day for everyone, default 300), `GEMINI_MODELS` (default `gemini-3.5-flash-lite,gemini-3.8-flash`; the second is used when the first is over its quota).
3. **Storage → Upstash for Redis** → connect it to the project. Without it, the pages cannot see each other on Vercel.
4. Redeploy. `/api/health` should show `"ai": true` and `"store": "redis"`, and `/api/v1/health` (the extension's API) `"ai": true`.

The daily AI limit (`TL_DAILY_CAP`) is shared by the demo and the extension. An extension check uses 2 AI requests. Optional limits for the extension: `TL_CLIENT_HOURLY` (40 checks per hour per browser), `TL_IP_HOURLY` (120). `GEMINI_PAID=1` hides the free-tier data note when billing is on.

## Data sources and credits

Everything the demo shows, and where it comes from.

| What | Source | Licence / status |
|---|---|---|
| Checking posts (AI) | The TruthLens back end (`backend/ai.js`) calls the Google Gemini API in real time | Google's API terms. On the free tier, Google may use what it receives to improve its products, so the demo uses invented posts only |
| News the posts are compared with (demo) | Test news library written for this demo (`backend/news-library.js`) | Invented articles. Not published by any outlet |
| News the posts are compared with (extension) | Public RSS feeds of 10 Malaysian outlets (`backend/live/sources.js`) | Headline, short summary, time and link only; every result links to the outlet's article. Confirm each publisher's feed terms before a public launch |
| Posts, pages, people, events, numbers | Written for this demo (`frontend/lib/posts.js`) | Invented. Not real news |
| News outlets that TruthLens compares with | Parody names (`SRC` in `frontend/lib/logic.js`), e.g. The Comet, Bernasi, 光滑日报 Smooth Daily | Fictional. No real outlet's content is used |
| “Check it yourself” links | Ministry of Finance (mof.gov.my), Bernama (bernama.com), Sebenarnya.my | Links only. Nothing is copied from these sites |
| Icons and small pictures | The device's own emoji font | No image files |
| Photos in posts, stories and reels | [Unsplash](https://unsplash.com), see the list below | [Unsplash License](https://unsplash.com/license): free to use, credit not required (given anyway) |

The photos are stock photos. The posts that use them, and the events in those posts, are invented.

| File (`frontend/img/`) | Photo | Photographer |
|---|---|---|
| `fire.jpg` | https://unsplash.com/photos/0e1D8hDsd34 | Jay Heike |
| `flood.jpg` | https://unsplash.com/photos/Wo3JyKy_Ne8 | Dibakar Roy |
| `petrol.jpg` | https://unsplash.com/photos/nipgFe8mWB8 | Engin Akyurt |
| `haze.jpg` | https://unsplash.com/photos/z4l0D6KVtdo | David Kristianto |
| `money.jpg` | https://unsplash.com/photos/FI4NKaiTePY | Roman Synkevych |
| `nightmarket.jpg` | https://unsplash.com/photos/1PFrzh7svtk | Ben Kim |
| `cameron.jpg` | https://unsplash.com/photos/otb0WqG3l34 | Ravin Rau |
| `nasilemak.jpg` | https://unsplash.com/photos/B_1GyWCsc1s | Aldrin Rachman Pradana |
| `tap.jpg` | https://unsplash.com/photos/dnRCvxbgSfE | Sanket Mishra |
| `toll.jpg` | https://unsplash.com/photos/3mYtasegYFE | Zachary Moneypenny |
| `croc.jpg` | https://unsplash.com/photos/bOwl1x-xJKk | Ben Elliott |
| `ewallet.jpg` | https://unsplash.com/photos/-PD8WDbSxVQ | Saul Sampson |

## Limits

- Updates arrive by polling about once a second.
- There are no accounts: anyone with the link and room code can see that room. Do not enter personal data.
- On the phone, reading text in videos and stories (OCR, speech-to-text) is simulated.
- Which posts look like news is decided by a simulated on-device filter (`news:1` in `frontend/lib/posts.js`); only those are sent. The AI then checks again whether the post is news.
- The AI's confidence is its own judgement, not a measurement. Its answers can vary a little between runs.
- The demo compares posts with the test news library only, not with live news.
- Extension: Facebook and Instagram change their page structure often, so the post finder (`extension/content.js`) is best effort. Only text is read; text in images only when the site describes it. RSS feeds carry recent headlines only, so older stories may come back as “not found yet”.
