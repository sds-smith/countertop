# HTTP and WebSocket Contract

All interfaces are unauthenticated only for clients on the trusted home LAN in
Phase 2. Responses never contain settings, tokens, or Soloist credentials.

## WebSocket `GET /ws`

- The server accepts the connection and immediately sends the current state.
- Every source-state change sends `{"type":"state","data":<NowPlaying>}`.
- Each send has a two-second limit and is isolated from other clients.
- A timed-out or failed client is closed and removed.

## Control `POST /api/control/{cmd}`

`cmd` is one of `play`, `pause`, `next`, `prev`, `seek`, or `volume`.

- Returns `200 {"ok":true}` only after dispatching a supported action.
- Returns `404` for an unknown command, `409` without an active source, and
  `422` for unsupported/invalid values without source state change.
- `seek` takes `value` as an integer millisecond query parameter in
  `0..duration_ms` and rejects unknown duration.
- `volume` takes `value` as an integer query parameter in `0..100`.

## Health `GET /api/health`

Returns `200`:

```json
{"soloist_connected": true, "soloist_logged_in": true, "active": "spotify"}
```

## Spotify Browse

| Method and path | Success response |
|---|---|
| `GET /api/spotify/playlists` | Array of at most 50 playlist items |
| `GET /api/spotify/albums` | Array of at most 50 saved-album items |
| `GET /api/spotify/recent` | Array of at most 30 recent-track items |
| `GET /api/spotify/search?q=<query>` | Categorized results with at most 10 items per category |

Upstream failures return a safe `503` without details that could expose
credentials. Cached values follow the TTL/LRU policy in `data-model.md`.

## Spotify Commands

`POST /api/spotify/play` accepts `{"uri":"spotify:<type>:<id>"}` for a
validated supported Spotify URI and directs Soloist to activate and play it.

`POST /api/spotify/queue` accepts `{"uri":"spotify:track:<id>"}` and adds it
to the Soloist queue. Invalid/malformed URIs return `422`; unavailable Soloist
returns `503`.

Both successful commands return `200 {"ok":true}`.

## Artwork and Landing Page

- `GET /art/airplay` returns the current artwork binary with a suitable media
  type, or `404` when no artwork has arrived.
- `GET /` returns static `backend/web/index.html`.
