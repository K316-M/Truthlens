# TruthLens

TruthLens works behind Facebook and Instagram. When you stop on a post that looks like news, it compares the post with what 3 news outlets of your choice report and sends you a notification. It compares; it does not judge. “Not found” never means “false”.

This repository is the **clickable web version**: a simulated computer and phone with Facebook-style and Instagram-style sites, plus TruthLens itself. Live at https://truthlens-vert-seven.vercel.app

## Folders

| Folder | What it is |
|---|---|
| `frontend/` | Everything the browser loads: `desktop.html`, `social.html` (phone: social apps), `app.html` (phone: TruthLens app), and `lib/` (shared page code, the posts, how they look) |
| `backend/` | Server code: `api.js` (all API logic), `store.js` (Upstash Redis, or memory when run locally), `dev-server.js` (local server) |
| `api/` | Vercel's entry point, which only forwards to `backend/api.js` |

The pages never talk to each other directly: every check, setting and notification goes through the backend, so a check done on the computer also appears in the phone's TruthLens app.

> **AI checking:** the checks are being moved to a real AI backend, which will read each post and compare it with a test news library in real time. Until it is connected, results come from the rules and data in `frontend/lib/logic.js`.

## Try it

| Page | URL |
|---|---|
| Computer (opens full screen) | `/desktop` (also `/`) |
| Phone: social apps | `/social` |
| Phone: TruthLens app | `/app` |

Add `?room=yourname` to any of them to get your own room. Pages in the same room share results; the default room `main` is shared by everyone who opens the link. Click the page once so notification sounds can play.

**Computer (`/desktop`)**
- It opens **full screen**, like pressing F11 in a browser. Move the mouse to the **top edge** for the tabs (Facebook-style / Instagram-style) and the address bar. Move it to the **bottom edge** for the taskbar. **Esc** or the **⛶** button in the address bar switches between full screen and a window.
- Checks start in three ways. You can stay on a news post until you have had time to read it. You can press **◈ Check** on a post (it appears only on news). Or you can press **Share**. Reels and stories (▶ in the top bar, the story cards) are checked too.
- Results arrive as notifications at the bottom right. Click **View details** to open the TruthLens window. Swipe or ✕ to dismiss.
- Taskbar → **⌃** → **◈** opens the TruthLens menu: open TruthLens, notifications, settings, room, links to the phone pages.

**Phone (`/social`, `/app`)**
- The bar at the bottom opens the home screen. From there you can reach the IG-style, FB-style and TruthLens apps, the room and the "Show scenario hints" switch. The side keys switch between IG and FB.
- **◈ Check** floats over the app while a news post is in focus. Results arrive as notifications; tap one to open it in TruthLens.
- The phone and the computer each have **their own settings**: sites/apps allowed, 3 sources, threshold, notifications.

## Using the site to test a real browser extension

`/desktop?tl=off` is a **plain test site**: the same Facebook-style and Instagram-style feeds, with the built-in TruthLens switched off. No ◈ buttons, no automatic checks, no notifications, and nothing marks which posts are news. Use it to try a real TruthLens extension on posts that always look the same, before trying it on facebook.com.

1. In the extension's `manifest.json`, add the site to `content_scripts.matches`, e.g. `"https://truthlens-vert-seven.vercel.app/*"` and `"http://localhost:3000/*"`.
2. Chrome or Edge → `chrome://extensions` → **Developer mode** → **Load unpacked** → the extension folder.
3. Open `https://truthlens-vert-seven.vercel.app/desktop?tl=off`. Your extension should find the news posts and skip the rest. Check with the ad (“赞助内容”), the food post and the personal post.

What the extension will find in the page:

| Item | Selector | Text to read |
|---|---|---|
| Feed post (both sites) | `article.post[data-id]` | FB-style: `.txt`; IG-style: `.cap` |
| Headline picture in a post | `.ngh` (headline), `.ngt` (label) | the text drawn on the picture |
| Link preview | `.lmeta` | title and site |
| Reel | `article.post.reel` | caption `.rcap`, on-screen text `.vocr`, subtitles `.vsub` |
| Sponsored post | the post's header contains `赞助内容` | should be skipped |

The page scrolls inside `#page`, not the window. Tabs, Reels and stories are switched in the page itself (no page reload), so watch the page for changes (for example with a `MutationObserver`).

## Run locally

Requires Node.js 18 or later.

```
npm run dev
```

Open http://localhost:3000. Without a database the data is kept in memory, which is fine on one computer. To test with a phone on the same Wi-Fi, open `http://<computer IP>:3000/social?room=x`.

## Deploy (Vercel)

1. Import the repository into Vercel (Framework Preset: Other, no build command). `vercel.json` already serves `frontend/` and runs `api/` as functions in Singapore.
2. Storage → **Upstash for Redis** → connect it to the project. Without it, the pages cannot see each other on Vercel.
3. Redeploy. The TruthLens menu (computer) or home screen (phone) should not say “memory store”.

## Limits

- Updates arrive by polling about once a second.
- There are no accounts: anyone with the link and room code can see and reset that room. Do not enter personal data.
- Rooms are deleted 7 days after their last change.
- On the phone, reading text in videos and stories (OCR, speech-to-text) is simulated.
