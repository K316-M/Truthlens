# Truthlens web demo: the API

What the demo page (`frontend/desktop.html`) and the back end (`backend/api.js`) send each other. Another back end can replace this one if it follows the same contract.

All requests are JSON. Every request includes `room` (1–32 characters: `a-z`, `0-9`, `-`) and `dev` (`"desktop"` for the demo page; the back end also still accepts `"phone"`, which has its own settings). Errors are returned as `{ "error": "message" }` with an HTTP 4xx/5xx status.

## Two kinds of work

1. **Room sync.** Every browser that opens the same room sees the same checks. The page polls `GET /api/state` every second and gets results and notifications from the back end.
2. **Checking a post.** The AI part: is it news, what is claimed, and what do the user's 3 sources say? Done by Google Gemini (`backend/ai.js`) against the test news library (`backend/news-library.js`).

## Endpoints

| Endpoint | Sent by | Request | Effect |
|---|---|---|---|
| `GET /api/state?room=&who=&dev=&since=` | the page, every 1 s (5 s when hidden) | `who`: `social` (marks the page online for 8 s; `app` is also accepted); `since`: server time in ms | Returns the snapshot below |
| `GET /api/health` | anyone | – | `{ ok, ai, models, store, library }`: is the AI key set, which models, which store, how many test articles |
| `POST /api/check` | the page | see below | Records the post (`result.rec`) and answers at once |
| `POST /api/run` | the same page, right after `check` | `{ rec }` | Runs the AI on that record, stores `rec.result`, sends the notification. Safe to call twice |
| `POST /api/open` | not used by the demo page | `{ rec }` | Adds an `open` event for that result to the room |
| `POST /api/settings` | Truthlens window | `{ cfg }`: part of one device's settings | Changes only that device's settings. Exactly 3 sources are required |
| `POST /api/report` | Truthlens window | `{ rec }` | Stores a "wrong match" report |
| `POST /api/reset` | Truthlens window | `{}` | Wipes the room. Pages reload when `epoch` changes |

Every POST answer is the snapshot plus `result` (whatever that operation returns, e.g. `{ rec: id }`, `{ refused: "why" }`, `{ ok: true }`).

### POST /api/check: request

```json
{
  "room": "main", "dev": "desktop",
  "claim_text": "Factory fire at an industrial park in Shah Alam this morning. 12 people injured…",
  "language": "en",
  "app": "Facebook",
  "device": "desktop",
  "media": "post",
  "signals": ["post text", "image text (on-device OCR)"],
  "trigger": "P1 · Check button",
  "post_ref": "d:fire"
}
```

- `claim_text`: the post's text (for videos and stories: the one sentence made on the device). This is all the AI gets about the post.
- `media`: `post`, `reel` or `story`. `signals`: which parts were read on the device (names only).
- `trigger`: starts with `P0` (share), `P1` (◈ Check button) or `P2` (automatic, after reading time).
- `post_ref`: the post's id. The same post is never checked twice in a room.
- The back end applies the asking device's settings. When a check is not allowed, it returns `result.refused` with a sentence to show, e.g. "Truthlens is not allowed to read Instagram-style…".

### Snapshot (answer of every request)

```json
{
  "now": 1796483713888,
  "store": "redis",
  "ai": true,
  "epoch": "e…",
  "dev": "desktop",
  "cfg":  { "apps": {"Instagram":1,"Facebook":1}, "path":"ext", "auto":1, "btn":1, "speed":300, "thr":80, "sel":[1,3,6], "muted":0 },
  "cfgs": { "phone": { … }, "desktop": { … } },
  "recs": { "r…": { record } },
  "online": { "app": true, "social": false },
  "events": [ { "id":"v…", "at": 1796…, "type":"notify", "dev":"desktop", "rec":"r…", "title":"◈ Sources disagree on details", "body":"…" } ]
}
```

- `cfg.sel` holds 3 indexes into the source list (`SRC` in `frontend/lib/logic.js`). `cfg.thr` is the match threshold × 100.
- `events`: only those with `since < at <= now`, for this `dev` (or with no `dev`). Types: `notify` (show a notification), `open` (app page: open `rec`), `log` (console only). Each event `id` is unique; pages drop repeats.

### Record

```json
{
  "id": "r…", "ref": "d:fire", "app": "Facebook", "device": "desktop", "media": "post",
  "lang": "en", "text": "Factory fire at…", "trigger": "P1 · Check button",
  "at": 1796…, "startAt": 1796…, "doneAt": 1796…, "sel": [1,3,6], "thr": 80, "reported": 0,
  "sent": { "claim_text": "…", "language": "en", "media": "post", "read_from": ["post text"], "trigger": "…", "app": "Facebook", "device": "desktop", "post_ref": "d:fire", "sources": ["The Comet","MalaysiaNanti","光滑日报 Smooth Daily"] },
  "result": { … }
}
```

`doneAt` is `null` while the AI is working. A record keeps the 3 sources (`sel`) and the threshold (`thr`) it was checked with. If no result arrives within 2 minutes, the pages show the check as failed.

## The result of a check

```json
"result": {
  "status": "Sources disagree on details",
  "tone": "warn",
  "text": "The event is reported, but details differ (figure (injury count)) and may still be updating…",
  "claim": "A factory fire in Shah Alam injured 12 people.",
  "diff_type": "figure (injury count)",
  "model": "gemini-3.5-flash-lite",
  "sources": [
    { "src": 1, "state": "diff", "says": "2 injured, 10 treated for smoke", "similarity": 0.9, "title": "Shah Alam factory fire: 2 injured, 10 treated for smoke", "difference": "injury count: 2 vs 12" },
    { "src": 3, "state": "diff", "says": "Two workers were taken to hospital", "similarity": 0.88, "title": "Two hurt as fire breaks out at Shah Alam factory", "difference": "injury count" },
    { "src": 6, "state": "ok",   "says": "12人受伤", "similarity": 0.9, "title": "莎阿南工厂失火 12人受伤", "difference": "" }
  ]
}
```

- `src`: index in the source list; one entry per selected source, in the order of `sel`.
- `similarity`: the AI's confidence (0–1) that the article is about the same event.
- `state`, decided by fixed rules (`judge()` in `backend/api.js`) from the AI's answer:
  - `ok`: the AI says "same", with confidence at or above the threshold, and points to a real article of that outlet.
  - `diff`: the same, but the AI says a key detail differs.
  - `low`: "related", or confidence below the threshold, or the article it points to is not from that outlet.
  - `none`: no article about the event.
- `status` is one of these. It never says "true", "false" or "fake":

| status | when |
|---|---|
| `Consistent across 3 sources` | all 3 `ok` |
| `Sources disagree on details` | any `diff` |
| `Possible match — please review` | any `low` (and no `diff`) |
| `Found in N of 3 sources` | some `ok`, the rest `none` |
| `Not found in any of the 3 sources yet` | all `none` (the text says this does not mean false) |
| `No news claim found` | the AI found no news claim in the post |
| `Could not check right now` | no AI key, quota used up, or an error (`error: true`, `sources: []`). Nothing was compared |

- The notification (`notify` event) uses `title: "◈ " + status` and a body of at most 140 characters.

## Test news library

The posts in the demo are invented, so comparing them with real news would mostly give "not found". Each check therefore sends Gemini the post plus the articles of the user's 3 outlets from `backend/news-library.js`: invented articles (title, short summary, time) for the 8 parody outlets, including stories that no post is about. The AI is never told which post an article goes with.

## The extension's API (`/api/v1/*`, real news)

Used by the browser extension (`extension/`), handled by `backend/live/handler.js`. No rooms: the extension keeps its results in the browser. CORS is open so the extension can call it.

| Endpoint | Request | Answer |
|---|---|---|
| `GET /api/v1/health` | – | `{ ok, version, ai, provider, model, note, store }` (`note`: the free-tier data notice) |
| `GET /api/v1/sources` | – | `{ sources: [{ id, name, lang, kind, site }], default }`: the 10 outlets |
| `POST /api/v1/check` | `{ text, lang, sources: [3 outlet ids], threshold, client }` | The result below. `429` when over the hourly limit |

`client` is a random id made by the extension, used only for rate limits.

```json
{
  "status": "Found in 2 of 3 sources", "tone": "warn", "text": "…",
  "mode": "ai", "claim": "…", "claim_en": "…", "threshold": 0.8, "sel": ["bernama", "fmt", "bharian"],
  "sources": [
    { "id": "bernama", "name": "Bernama", "site": "https://www.bernama.com", "state": "ok", "confidence": 0.92,
      "says": "…", "difference": "", "title": "…", "link": "https://www.bernama.com/…", "published": 1796… },
    { "id": "fmt", "name": "Free Malaysia Today", "state": "none" },
    { "id": "bharian", "name": "Berita Harian", "state": "down", "note": "Feed could not be read" }
  ],
  "notes": [], "checked_at": 1796…, "cached": false
}
```

- `state`: `ok`, `diff`, `low`, `none` as above, plus `down` (the outlet's feed could not be read; not counted as “not found”).
- `link`: the outlet's own article. The extension shows it as “Open the article on …”.
- `mode: "keyword"`: no AI was used (no key, AI error, or daily limit). Matches are then only “possible”, never “consistent”.
- Extra statuses: `No news claim found` (`not_news: true`), `Sources unavailable right now` (no feed could be read).
