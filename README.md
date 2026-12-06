# TruthLens

TruthLens works behind Facebook and Instagram. When you stop on a post that looks like news, it compares the post with what 3 news outlets of your choice report and sends you a notification. It compares; it does not judge. “Not found” never means “false”.

This repository is the **clickable demo**: a simulated computer and phone with a Facebook-style and an Instagram-style site, the TruthLens app, and the back end that checks posts with **real AI** (Google Gemini) in real time. Live at https://truthlens-vert-seven.vercel.app

## How it works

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
| `backend/` | `api.js` (all API logic and status rules), `ai.js` (Gemini), `news-library.js` (test news), `store.js` (Upstash Redis, or memory locally), `dev-server.js` (local server) |
| `api/[op].js` | Vercel's entry point, which only forwards to `backend/api.js` |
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

## Using the site to test a real browser extension

`/desktop?tl=off` is a **plain test site**: the same Facebook-style feed with the built-in TruthLens switched off. No ◈ buttons, no automatic checks, no notifications, and nothing in the page marks which posts are news. Use it to try a real TruthLens extension on posts that always look the same, before trying it on facebook.com.

1. In the extension's `manifest.json`, add the site to `content_scripts.matches`, e.g. `"https://truthlens-vert-seven.vercel.app/*"` and `"http://localhost:3000/*"`.
2. Chrome or Edge → `chrome://extensions` → **Developer mode** → **Load unpacked** → the extension folder.
3. Open `https://truthlens-vert-seven.vercel.app/desktop?tl=off`. Your extension should find the news posts and skip the rest. Check with the ad (“赞助内容”), the food post and the personal post.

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

Without a key the pages still work, but every check ends with “Could not check right now”.

## Deploy (Vercel)

1. Import the repository into Vercel (Framework Preset: **Other**, no build command). `vercel.json` serves `frontend/` and runs `api/` as functions in Singapore.
2. **Settings → Environment Variables:** add `GEMINI_API_KEY`. Optional: `TL_DAILY_CAP` (AI checks per day for everyone, default 300), `GEMINI_MODELS` (default `gemini-3.5-flash-lite,gemini-3.8-flash`; the second is used when the first is over its quota).
3. **Storage → Upstash for Redis** → connect it to the project. Without it, the pages cannot see each other on Vercel.
4. Redeploy. `/api/health` should show `"ai": true` and `"store": "redis"`.

## Data sources and credits

Everything the demo shows, and where it comes from.

| What | Source | Licence / status |
|---|---|---|
| Checking posts (AI) | The TruthLens back end (`backend/ai.js`) calls the Google Gemini API in real time | Google's API terms. On the free tier, Google may use what it receives to improve its products, so the demo uses invented posts only |
| News the posts are compared with | Test news library written for this demo (`backend/news-library.js`) | Invented articles. Not published by any outlet |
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
- Posts are compared with the test news library only, not with live news.
