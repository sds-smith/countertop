# Contract: Frontend Refresh and Kiosk Presentation

## Production Manifest and HTML

```json
{
  "files": ["index.html", "app.js", "app.css"],
  "release_id": "64-lowercase-hex-characters",
  "version": 2
}
```

- `dist` contains exactly these three files plus `manifest.json`.
- Generated `index.html` exposes the exact release ID using a documented parseable attribute or meta element.
- The ID covers canonical generated HTML, JS, and CSS. Canonicalization replaces only the embedded identity with its fixed placeholder before hashing.
- Production validation rejects disagreement among manifest, embedded identity, canonical hash, and file set. Source maps remain absent.
- The placeholder and its eventual meta element are both written entirely by `backend/web/scripts/build-production.mjs` during staging (e.g. injecting `<meta name="release-id" content="...">` into the copied `index.html` before hashing/replacement). The checked-in source `backend/web/index.html` is NOT edited for this feature; the build script is the sole owner of the placeholder lifecycle.

## WebSocket Protocol

Endpoint `GET /ws` remains unchanged.

Client sends immediately after every open/reconnect:

```json
{ "type": "release", "release_id": "64-lowercase-hex-characters" }
```

Missing, malformed, unknown-type, or invalid JSON input is invalid release state: the server does not refresh that client automatically but continues normal state delivery.

For a valid, unequal loaded identity, server sends:

```json
{ "type": "refresh", "release_id": "64-lowercase-hex-characters" }
```

Client ignores malformed data, records a valid new target in browser-session storage, and reloads once. Equality is the only freshness test, so a rollback also refreshes a stale client. Existing `{ "type": "state", "data": ... }` messages remain unchanged and are attempted independently of refresh signaling.

## Presentation and Operations

- The complete document uses `cursor: none`; Cage 0.3.1 loads the generated
  per-user `CountertopBlank` theme through `XCURSOR_PATH` and `XCURSOR_THEME`
  so Chromium reload cannot restore a visible compositor cursor.
- Persistent accessible `Reload display` calls the browser reload API and works without WebSocket.
- Every listener-visible `mpd` label is `Local`; internal source value remains `mpd`.
- The guide documents only physical-keyboard `Ctrl`+`Alt`+`F2` (terminal) and `Ctrl`+`Alt`+`F1` (tty1 kiosk), explicitly excluding touchscreen-only access.
