# TruthLens

An AI assistant that works behind your social media (Instagram, Facebook) and compares the news you read with what 3 Malaysian news outlets of your choice report about the same topic. It compares, it does not judge: it shows what each source says side by side, and “not found” never means “false”.

This repository is a **working prototype**: three web pages linked through a small server, deployable to Vercel with an Upstash Redis database. Check results are prepared fixtures for now; the AI and the news feeds are not connected yet (see “AI & data” in the app for the intended design).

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
