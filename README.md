# TruthLens

An AI assistant that works behind your social media (Facebook, Instagram) and compares the news you read with what 3 Malaysian news outlets of your choice report about the same story. It compares, it does not judge: it shows what each outlet says side by side, and “not found” never means “false”.

## Branches

| Branch | What it is |
|---|---|
| `main` (this one) | The **real browser extension** for Chrome and Edge, plus the API it talks to (live news feeds + Google Gemini). The prototype pages are kept here too. |
| `demo` | The **clickable prototype** only: simulated phone and computer, prepared results. Deployed at https://truthlens-vert-seven.vercel.app |

## What is in `main`

| Path | Purpose |
|---|---|
| `extension/` | Chrome / Edge extension (Manifest V3). Load this folder to use TruthLens. |
| `core/` | The checker: RSS reader and 7-day headline archive, keyword retrieval, AI calls (Gemini, or optionally Claude), status rules, the public API |
| `api/v1/[op].js` | Vercel Function for the extension's API (`/api/v1/health`, `/api/v1/sources`, `/api/v1/check`) |
| `test/` | Unit tests for `core/` (`npm test`, no network or API key needed) |
| `scripts/icons.mjs` | Draws the extension icons |
| everything else | The prototype pages (described in the second half of this file) |

## Install the extension (Chrome or Edge, desktop)

1. Download this repository (GitHub → Code → Download ZIP) and unzip it.
2. Open `chrome://extensions` (Edge: `edge://extensions`) and turn on **Developer mode**.
3. Click **Load unpacked** and choose the `extension` folder.
4. The settings page opens. Under **Advanced → TruthLens server**, enter the address of your deployed API (see below) and press **Save & test**. It should say “Connected”.
5. Open Facebook or Instagram in the browser.

### What it does

- **Finds posts that look like news, on your computer.** Personal posts, food, ads (“Sponsored”) are skipped and nothing is sent.
- **◈ Check** appears only on posts recognised as news.
- **Automatic checks:** a news post that stays on screen long enough for you to read it (based on your reading speed, 2–15 s) is checked once. Nothing is checked while you scroll.
- **Results arrive as notifications**, never inside Facebook or Instagram. Click one to see the details: the post, the claim compared, and what each of your 3 outlets reports, with a link to its article.
- **Anywhere else:** select text, right-click → **Check with TruthLens**.
- One check at a time; the same post within 30 minutes is answered from the earlier result.

### Status words (same as the prototype)

| Status | Meaning |
|---|---|
| Consistent across 3 sources | All 3 outlets report the same core facts |
| Sources disagree on details | The event is reported, but a figure, date, place or scope differs. Each outlet is shown; no winner is picked |
| Found in 2 of 3 sources | Some outlets carry it, some do not (often the case for local news) |
| Possible match — please review | A similar headline exists, but the AI is not confident, or only keywords matched |
| Not found in any of the 3 sources yet | Nothing similar. This does **not** mean the claim is false |
| Sources unavailable right now | The outlets' feeds could not be read; nothing was compared |

### Privacy

Sent to the TruthLens API, and only for posts recognised as news: the post's text (plus the text Facebook/Instagram already put in the image descriptions), a language guess, the 3 chosen outlets, the threshold, and a random id for rate limits. Never sent: your name or account, the page address, pictures, other posts, browsing history. The API sends the text to Google Gemini to extract the claim and compare it with headlines (**on the Gemini API free tier, Google may use that text to improve its products**; the posts are public social-media posts, but say so to users), and keeps each result for 30 minutes so the same post is not checked twice. The list of results stays in the browser (`chrome.storage.local`).

## How a check works

```
post text ──▶ 1. Gemini (gemini-3.5-flash-lite): is it news? one checkable claim + search terms in English and Malay
          ──▶ 2. headlines from the user's 3 outlets (RSS, kept 7 days) ──▶ keyword retrieval: top 4 per outlet
          ──▶ 3. Gemini: for each outlet, same / differs / related / none, with confidence and what it says
          ──▶ 4. status rules (core/check.js) ──▶ notification
```

- Both calls use **structured output** (a JSON Schema in `responseJsonSchema`, official SDK `@google/genai`), and every answer is checked against the schema again before it is used.
- If a model is over its free quota (HTTP 429) or unavailable, the next one in `GEMINI_MODELS` is tried; if all fail, the check falls back to keywords.
- Claude is supported too: leave `GEMINI_API_KEY` unset and set `ANTHROPIC_API_KEY` (model `TL_MODEL`, default `claude-haiku-5-5`).
- The post and the headlines are treated as untrusted data in the prompts.
- Below the confidence threshold (default 0.80) a match is only “possible”, never “consistent”.
- **Without an API key, or when the AI fails or the daily AI budget is used up**, the API still answers using keywords only. Keyword matches are never called “consistent” or “disagree”; they are shown as “possible match” with the headline to open.

### News data

Public RSS feeds of 10 Malaysian outlets (`core/sources.js`): Bernama, Free Malaysia Today, New Straits Times, Malay Mail, Malaysiakini, Berita Harian, Harian Metro, Utusan Malaysia, Kosmo!, Sinar Harian. Only headline, a short summary, time and link are used, and every result links to the outlet. Feeds are read at most every 10 minutes and their headlines kept for 7 days, so a story can still be found after it has left the live feed.

Before a public launch, confirm each publisher's terms for using its feed. No Chinese-language outlet is included yet: their feeds were not reachable, so that needs a partnership.

## The API

| Endpoint | Body / answer |
|---|---|
| `GET /api/v1/health` | `{ ok, version, ai, model, store }` |
| `GET /api/v1/sources` | `{ sources: [{ id, name, lang, kind, site }], default }` |
| `POST /api/v1/check` | Body: `{ text, lang, sources: [3 ids], threshold, client }`. Answer: `{ status, tone, text, mode: "ai"\|"keyword", claim, claim_en, sources: [{ id, name, state, says, title, link, published, confidence, difference }], notes, cached }` |

Limits (environment variables, optional): `TL_CLIENT_HOURLY` (40 checks per hour per extension), `TL_IP_HOURLY` (120), `TL_DAILY_CAP` (3,000 AI checks per day for everyone; above it, keyword-only; set it below your free quota: each check uses 2 AI requests), `GEMINI_MODELS` (default `gemini-3.5-flash-lite,gemini-3.8-flash`, tried in order), `GEMINI_PAID=1` (hides the free-tier data note when billing is on). CORS is open so the extension can call it.

## Deploy the API (Vercel)

Use a **second Vercel project** for `main`, so the clickable demo (project on `demo`) is not affected:

1. Vercel → **Add New → Project** → import this repository again. Name it e.g. `truthlens-api`. Framework Preset: **Other**.
2. After it is created: **Settings → Git → Production Branch** = `main`.
3. **Storage** → connect the same Upstash Redis database (or a new one). It keeps the headline archive, the result cache and the rate-limit counters.
4. **Settings → Environment Variables** → add `GEMINI_API_KEY` (free: Google AI Studio → Get API key). Never put the key in the code or the extension. Check your project's free limits on AI Studio's rate-limit page; they are per project, per day.
5. **Redeploy**. Open `https://<project>.vercel.app/api/v1/health`: it should show `"ai": true, "provider": "Google Gemini", "store": "redis"`.
6. Put that address in the extension's settings (or in `DEFAULT_BACKEND` in `extension/shared.js` before sharing the extension).

## Run locally

```
npm install
node server.js          # http://localhost:3000, keyword-only
npm test                # unit tests
```

For the AI locally, set `GEMINI_API_KEY` in your shell before `node server.js` (PowerShell: `$env:GEMINI_API_KEY = "..."`). Do not commit it; `.env*` files are git-ignored. The extension's default server is `http://localhost:3000`.

## Known limits of the extension

- Facebook and Instagram change their page structure often; the post finder (`extension/content.js`) is best effort and may need updates.
- Only text is read. Text inside images is used only when the site itself describes it (“May be an image of text that says …”). Videos and stories are not read on the computer yet.
- RSS feeds carry recent headlines only; older stories may come back as “not found yet”.
- Similarity and confidence are the AI's judgement, not a measurement. The threshold needs a labelled evaluation set (not built yet).

---

# The prototype (clickable demo)

The rest of this file describes the prototype pages. They are also served by the API deployment, but they do not use the extension's API: their results are prepared fixtures (`lib/logic.js`).

## The three pages

Three separate pages, each usable on its own (there is no index page):

| URL | What it is |
|---|---|
| `/desktop?room=main` (also `/`) | A simulated computer: browser with FB-style / IG-style sites, TruthLens in the tray |
| `/social?room=main` | A simulated phone running the IG-style / FB-style apps |
| `/app?room=main` | A simulated phone running the TruthLens app |

Each page links to the other two (phone: home screen card; desktop: ⌃ → ◈ menu) and can switch rooms there.

The pages never talk to each other directly. Every message goes to the server first:

```
social.html ──POST /api/check──▶  server  ◀──GET /api/state (every 1 s)── app.html
social.html ◀──GET /api/state───  (Redis) ◀──POST /api/settings|advance|report── app.html
social.html ──POST /api/open───▶          ──"open" event──▶ app.html opens the details
```

All check results are still **fixtures** (`lib/logic.js`). No AI, news site or fact-check API is called. The pages themselves carry no "demo" or "fictional" labels, so keep this README with the code.

The news covers different sizes: national (petrol rumour, interest rate, east-coast flood alert), regional (factory fire, school closures for haze, festive tolls), and small local items (a crocodile in a Kuching drain, a night market changing its day). The news sources are **parody names** loosely inspired by Malaysian outlets (月洲日报 Moon Chew Daily, The Comet, Bernasi, MalaysiaNanti, Free Malaysia Tomorrow, Berita Bulanan, 光滑日报 Smooth Daily, Old Straits Times). Each fixture has one answer per source, so the 3 sources a user picks change the result. Pages, people, events and numbers in the posts are invented; link domains end in `.example`.

## Files

| File | Purpose |
|---|---|
| `social.html` | Page 1: simulated IG/FB feed, focus and dwell engine, ◈ button, notifications |
| `app.html` | Page 2: Alerts, details, Settings (incl. app permissions), AI & data. `?shell=desktop` drops the phone and shows list + details side by side |
| `desktop.html` | Page 3: simulated computer. Browser with FB-style / IG-style desktop sites, taskbar, ◈ TruthLens in the tray overflow, notifications, a TruthLens window (hosts `app.html?shell=desktop`) |
| `lib/posts.js` | The fictional posts, short videos (reels) and stories, shared by the phone and desktop pages |
| `lib/media.js` | How they look: headline graphics, link previews, the simulated video player, the story viewer |
| `lib/logic.js` | Shared by the server and the pages: fixtures, verdict rules, check timing |
| `lib/client.js` | Browser helper: POST, polling, server clock, event dedupe |
| `lib/shell.js` | The simulated phone around both pages: status bar, home indicator, home screen |
| `lib/api.js` | All API logic |
| `lib/store.js` | Storage: Upstash Redis (REST) if configured, otherwise in-process memory |
| `api/[op].js` | Vercel Function entry point |
| `server.js` | Local server, no dependencies |

## Using the simulated phone

Each page shows nothing but a phone. On a real phone or a narrow window, the screen fills the viewport and keeps a 10px strip on each side.

- **Side keys** (IG / FB on the right edge of the phone): switch between the two look-alike social apps. On the app page, they open the social page on that app.

- **Home indicator** (the bar at the bottom): tap it to open the home screen. The home screen has the app icons (IG-style, FB-style, TruthLens) and a "TruthLens" card. The card shows the room, the connection status, a link to the other page for another device, a "Show scenario hints" switch and a Reset button.
- **Feed vs Reels**: use ⌂ / ▶ in the IG-style bottom bar, or 🏠 / ▶ in the FB-style top tabs. `?view=reels` opens Reels directly.
- **Stories**: tap a story at the top of the feed. Stories move on by themselves after 5 s; tap left/right to skip, hold to pause.
- **Scenario hints** (scenario tags, reading timer, "skipped on-device" banners) are off by default, for a clean look. Turn them on on the home screen (phone) or in the ◈ tray menu (desktop) when presenting.
- Tapping a notification when no app page is open in the room switches this phone to the TruthLens app, like a real notification.
- `?app=Facebook` opens the social page on the FB-style app.

## What gets checked, and when

| Item | Read on the device (names only are sent) | Checked automatically when |
|---|---|---|
| Feed post | post text, text in the picture (OCR) | you stay on it long enough to read it |
| Reel (short video) | caption, text on the video (OCR), what is said (speech-to-text) | you have watched half of it |
| Story | text on the story (OCR) | it has been on screen 3.5 s (it moves on by itself, so the result comes as a notification) |

Share and ◈ Check check right away. **◈ Check only appears on items recognised as news** (phone: the floating button shows only while a news item is in focus; desktop: the button is only on news posts). Comment buttons do nothing. **Results are never shown inside the social apps**: they arrive as TruthLens notifications, with a short chime (the browser allows sound only after you have clicked the page once). Swipe a notification sideways (or up) to dismiss it; tap it to open TruthLens. Non-news items (friends, food, ads) are skipped on the device and nothing is sent. Same claim in another format or language → answered from cache. The OCR and speech-to-text are simulated: the subtitles and on-screen text are part of the fixture.

## Using the simulated desktop (`/desktop?room=...`)

- Browser tabs switch between the FB-style and IG-style sites. Their layouts follow the real desktop sites but use emoji, gradients and fictional people only.
- A news post is checked when you stay on it (the post under the mouse, or the one filling most of the window), when you press its **◈ Check** button, or when you press share.
- **Reels**: ▶ in the FB-style top bar, the Reels row in the FB feed, or Reels in the IG-style left menu. Click the video to pause.
- **Stories**: click a story card (FB) or circle (IG).
- When a result is ready, a notification appears at the bottom right. **View details** opens the TruthLens window, which you can drag by its title bar.
- **⌃** in the taskbar opens the hidden tray icons. Click **◈** to open the TruthLens menu: status, latest result, Open, notifications on/off, scenario hints, and Websites & settings.
- Desktop checks are sent with `device: "desktop"` and use browser-extension rules. They appear in the same room as the phone, so a check done on the computer also shows up in the phone's TruthLens Alerts, but the notification only appears on the computer.

## Phone and computer have separate settings

| | Phone (`/app`) | Computer (TruthLens window) |
|---|---|---|
| What it may read | App permissions (IG-style / FB-style apps) | Websites in this browser |
| Device-only | How to reach posts (floating button / mobile browser extension / share only); Read short videos and stories | Show ◈ Check on news posts |
| Defaults | Sources: Moon Chew, The Comet, Bernasi · 240 wpm | Sources: The Comet, MalaysiaNanti, Smooth Daily · 300 wpm |
| Shared | Alerts (results from both devices, each judged with the settings of the device that checked it) | |

Because the default sources differ, the same claim can give a different result on each device (e.g. the toll reel).

## API

All POST bodies are JSON and include `room`.

| Endpoint | Sent by | Body | Effect |
|---|---|---|---|
| `GET /api/state?room=&who=&dev=&since=` | all | — | `cfg` (this device's settings), `cfgs` (both), records, and events due since `since` for this device; marks the caller online for 8 s |
| `POST /api/check` | social, desktop | `claim_text, language, app, device, media (post/reel/story), signals, post_ref, trigger, claim_key` | Queues a check: one at a time, joins a pending check of the same claim, or answers instantly from cache |
| `POST /api/open` | social | `rec` | Tells the app page to open that result |
| `POST /api/settings` | app | `dev`, `cfg` (partial) | Changes one device's settings only. Validated server-side; exactly 3 sources required |
| `POST /api/advance` | app | `claim` | Next simulated re-check; only the last one notifies |
| `POST /api/report` | app | `rec` | Stores a "wrong match" report |
| `POST /api/reset` | app | — | Wipes the room; every open page reloads |

The server never runs timers. A check stores `startAt` and `doneAt`, and pages compute progress from the server clock. The "result" notification is saved with `at = doneAt` and only handed out once that time has passed. This works on serverless platforms.

Writes use compare-and-set (a Lua script in Redis), so if both pages POST at the same moment, neither overwrites the other.

**Rooms:** `?room=xxx` keeps teams or demos apart. The default is `main`.

## Run locally

Requires Node.js 18 or later (https://nodejs.org).

```
cd truthlens-web
node server.js
```

Open http://localhost:3000. After you change or add files, stop the server (Ctrl+C) and start it again. Without Redis, data is kept in memory and lost when the server restarts. That is fine for local use.

To test with two phones on the same Wi-Fi, open `http://<your computer's IP>:3000/social?room=main` on one and `.../app?room=main` on the other. The Windows firewall may ask for permission.

## Deploy to Vercel with a database

1. The project files sit at the root of this repo, so no Root Directory setting is needed.
2. Vercel → **Add New → Project** → import the repo. Framework Preset: **Other**. Leave the Build Command empty.
3. In the project → **Storage** → **Create Database** → **Upstash for Redis** (from the Marketplace, free plan) → connect it to this project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically.
   - Alternatively, create a database on upstash.com and add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` yourself under Settings → Environment Variables.
4. **Redeploy** so the new environment variables take effect.
5. Open `https://<project>.vercel.app/desktop`, `/social` and `/app`. The connection status (phone: home screen card; desktop: ⌃ → ◈ menu) should **not** say "memory store".

One Vercel project serves all three pages and the API. Splitting the pages into separate projects would need one shared API URL and CORS, which this demo doesn't do.

> Without a database, Vercel falls back to memory. Each function instance then has its own memory, so the two pages may not see each other. A database is required on Vercel.

**Quota:** each open page polls once per second (every 5 s when the tab is hidden), and each poll costs 2 Redis commands. Two pages open for an hour use about 14,000 commands. Check Upstash's current free quota and close unused tabs after the demo.

## Known limits

- Updates arrive by polling, with about 1 s delay. WebSockets/SSE would need a separate realtime service, which is overkill for this demo.
- Anyone with the link and room code can read and change that room. There are no accounts. Don't put real personal data in it.
- Rooms expire 7 days after their last write.
