# Frontend API Contract

The existing backend contract at
`specs/001-backend-and-source-adapters/contracts/http-api.md` remains
authoritative. This document fixes client-side consumption rules for this
feature; it does not redesign backend APIs.

## Static assets

`GET /` returns `backend/web/index.html`. Same-origin frontend assets are
served at `GET /assets/{path}`. The page must not import scripts, styles, fonts,
or images from a CDN.

## Live state

The browser opens same-origin `ws://` or `wss://` plus `location.host` and
`/ws`, matching the page protocol. It accepts only:

```json
{"type":"state","data":{"source":"spotify","state":"playing","title":"Track","artist":"Artist","album":"Album","art_url":"/art/airplay","position_ms":1000,"duration_ms":3000,"volume":40,"can":{"play":true,"pause":true,"next":true,"prev":true,"seek":true,"volume":true}}}
```

On close, it retries immediately, then backs off exponentially to a five-second
maximum. Until replacement state arrives, it retains displayed data, freezes
progress, disables controls, and exposes reconnecting status.

Spotify artwork references are rewritten by the backend to the same-origin
`GET /art/spotify?url=...` endpoint. That endpoint accepts only approved
Spotify HTTPS image hosts, does not follow redirects, permits image media types
only, enforces a five-second upstream timeout and a 2 MiB response limit, and
uses a bounded 16-entry/8 MiB in-memory cache. Upstream failures return the
existing safe artwork fallback without exposing the upstream response.

## Commands

All commands are same-origin `POST` requests to:

```text
/api/control/{play|pause|next|prev}
/api/control/seek?value={integer milliseconds}
/api/control/volume?value={integer percent}
```

The client sends a command only when connected and its corresponding
`data.can` entry is true. It treats `409`, `422`, and network failures as
non-fatal: no secrets or raw backend errors appear, and the next state message
is authoritative.

## Health

The client calls `GET /api/health` on startup and at least every 15 seconds.
It shows the Spotify-unavailable banner when either `soloist_connected` or
`soloist_logged_in` is false, and clears it after both are true.
