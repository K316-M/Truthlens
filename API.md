# TruthLens web demo: the backend contract

This is what the web pages (`frontend/`) expect from a backend. Use it to check whether another backend can replace the old one.

The old backend that implemented this was removed from this repository (commit 09735ed; the code is still in commit 4eed1a8, folders `backend/` and `api/`). Its check results were **prepared answers** (`frontend/lib/logic.js`, object `C`), not AI. A real backend should produce the result itself (see "The result of a check" below).

All requests are JSON. Every request includes `room` (1–32 characters: `a-z`, `0-9`, `-`) and `dev` (`"phone"` or `"desktop"`). Errors are returned as `{ "error": "message" }` with an HTTP 4xx/5xx status.

## Two kinds of work

1. **Room sync.** The phone pages, the computer page and the TruthLens app page share one room. They never talk to each other directly. Each page polls `GET /api/state` every second, and the backend passes results, notifications and "open this result" between them.
2. **Checking a post.** This is the AI part: is it news, what is claimed, and what do the user's 3 sources say?

A backend that only does part 2 can still be used. The room-sync part would then stay as a small separate service, or be re-added.

## Endpoints

| Endpoint | Sent by | Request | Effect |
|---|---|---|---|
| `GET /api/state?room=&who=&dev=&since=` | every page, every 1 s (5 s when hidden) | `who`: `social` or `app` (marks that page online for 8 s); `since`: server time in ms | Returns the snapshot below |
| `POST /api/check` | social and desktop pages | see below | Starts a check (one at a time per room) and returns the snapshot |
| `POST /api/open` | social page | `{ rec }` | Tells the app page in the same room to open that result (`open` event) |
| `POST /api/settings` | app page | `{ cfg }`: part of one device's settings | Changes only that device's settings. Exactly 3 sources are required |
| `POST /api/advance` | app page | `{ claim }` | Demo only: simulates the next scheduled re-check of an unconfirmed claim |
| `POST /api/report` | app page | `{ rec }` | Stores a "wrong match" report |
| `POST /api/reset` | app page | `{}` | Wipes the room. Pages reload when `epoch` changes |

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
  "post_ref": "fire",
  "claim_key": "fire"
}
```

- `media`: `post`, `reel` or `story`. `signals`: which parts were read on the device (names only).
- `trigger`: starts with `P0` (share), `P1` (◈ Check button) or `P2` (automatic, after reading time).
- `post_ref`: the post's id. The same post is never checked twice in a room.
- `claim_key`: **the old backend used this to look up the prepared answer. A real AI backend must ignore it** and work from `claim_text` (and, if wanted, the image text).
- The backend applies the asking device's settings. When a check is not allowed, it returns `result.refused` with a sentence to show, e.g. "TruthLens is not allowed to read Instagram-style…".

### Snapshot (answer of every request)

```json
{
  "now": 1796483713888,
  "store": "redis",
  "epoch": "e…",
  "dev": "desktop",
  "cfg":  { "apps": {"Instagram":1,"Facebook":1}, "path":"ext", "auto":1, "btn":1, "speed":300, "thr":80, "sel":[1,3,6], "muted":0 },
  "cfgs": { "phone": { … }, "desktop": { … } },
  "recs": { "r…": { record } },
  "late": {}, "steps": {},
  "online": { "app": true, "social": false },
  "events": [ { "id":"v…", "at": 1796…, "type":"notify", "dev":"desktop", "rec":"r…", "title":"◈ Sources disagree on details", "body":"…" } ]
}
```

- `cfg.sel` holds 3 indexes into the source list (`SRC` in `frontend/lib/logic.js`). `cfg.thr` is the match threshold × 100.
- `events`: only those with `since < at <= now`, for this `dev` (or with no `dev`). Types: `notify` (show a notification), `open` (app page: open `rec`), `log` (console only). Each event `id` is unique; pages drop repeats.
- A result notification is stored with `at` = the time the check finishes, so it is handed out only once it is due.

### Record

```json
{
  "id": "r…", "ref": "fire", "claim": "fire", "app": "Facebook", "device": "desktop", "media": "post",
  "lang": "en", "text": "Factory fire at…", "trigger": "P1 · Check button",
  "at": 1796…, "startAt": 1796…, "doneAt": 1796…, "sel": [1,3,6],
  "cached": false, "reported": 0,
  "sent": { "claim_text": "…", "language": "en", "media": "post", "read_from": ["post text"], "trigger": "…", "app": "Facebook", "device": "desktop", "post_ref": "fire", "sources": ["The Comet","MalaysiaNanti","光滑日报 Smooth Daily"] }
}
```

The pages show progress from `startAt` / `doneAt` against the server clock (`now`): queued → reading → source 1, 2, 3 → done.

## The result of a check (what a real AI backend should add)

The old pages **work out the result themselves** from `claim` + the prepared answers. With a real AI, the backend should store the result in the record, and the pages will show it unchanged:

```json
"result": {
  "status": "Sources disagree on details",
  "tone": "warn",
  "text": "Difference type: figure (injury count). The event is reported, but details differ…",
  "diff_type": "figure (injury count)",
  "sources": [
    { "src": 1, "state": "diff", "says": "2 injured, 10 treated for smoke", "similarity": 0.90 },
    { "src": 3, "state": "diff", "says": "2 injured", "similarity": 0.88 },
    { "src": 6, "state": "ok",   "says": "12人受伤", "similarity": 0.90 }
  ]
}
```

- `src`: index in the source list; one entry per selected source, in the order of `sel`.
- `state`: `ok` (reports the same), `diff` (reports it differently), `low` (possible match below the threshold), `none` (no report found).
- `status` must be one of these. Never say "true", "false" or "fake":

| status | when |
|---|---|
| `Consistent across 3 sources` | all 3 `ok` |
| `Sources disagree on details` | any `diff` |
| `Found in N of 3 sources` | some `ok`, the rest `none` |
| `Possible match — please review` | any `low` |
| `Not found in any of the 3 sources yet` | all `none` (text must say this does not mean false) |

- The notification (`notify` event) uses `title: "◈ " + status` and a body of at most 140 characters.

## Test news library

The posts in the demo are invented, so a real AI compared with real news would mostly answer "not found". For the demo, the plan is a public test library: for each of the 8 outlets in `SRC`, a list of articles (title, short summary, date). The AI compares each post with that library in real time. Can your backend take such a library, either as a file it loads or as articles sent with each check?
