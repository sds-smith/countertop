# Research: Kiosk Refresh and Local Label

## Deterministic release identity

- **Decision**: Use Node's built-in `node:crypto` to calculate a lowercase SHA-256 hex identity from canonical, length-delimited bytes of generated `app.js`, `app.css`, and `index.html`. Build HTML with a fixed identity placeholder, calculate the identity, then replace that placeholder in the published HTML. Validation restores the placeholder before hashing.
- **Rationale**: It changes for every served-asset change, is stable for unchanged source, needs no dependency, and avoids the self-hash cycle caused by embedding the digest in HTML.
- **Alternatives considered**: Hashing only JS/CSS (misses HTML changes), timestamps/version counters (not content-derived or reproducible), and content-hashed filenames (expands the fixed asset contract).

## Existing WebSocket refresh signal

- **Decision**: On every new `/ws` connection, the frontend sends `{ "type": "release", "release_id": "<64 lowercase hex>" }`. The server validates it before passing it to the generic Hub. The Hub emits `{ "type": "refresh", "release_id": "<current id>" }` only for a valid identity that differs from the current identity, while still delivering the normal state snapshot.
- **Rationale**: The existing WebSocket reconnects after a backend restart and provides a targeted signal without polling, watchers, or a new deployment endpoint. Typed envelopes preserve the state protocol.
- **Alternatives considered**: Server-side manifest polling, browser endpoint polling, and broadcast-on-startup refresh are rejected because they add recurring work or reload current clients after recovery.

## Reload deduplication and failure behavior

- **Decision**: Before handling a valid `refresh`, the browser compares its target to a `sessionStorage` key. It records and reloads only a new target. Manual `Reload display` always calls `location.reload()` without this check. The Hub attempts refresh independently of the normal state snapshot, and invalid client identities bypass refresh.
- **Rationale**: This gives the required one-reload bound without server persistence and does not interfere with Now Playing, playback controls, or reconnect handling.
- **Alternatives considered**: Backend-tracked state is lost on restart; `localStorage` incorrectly persists the limit across browser sessions; delaying state until refresh succeeds violates graceful degradation.

## Kiosk presentation and operation

- **Decision**: Put an accessible `Reload display` button in the shared application shell; add `cursor: none` to that shell; map `mpd` through the shared display-label map to `Local`; document `Ctrl`+`Alt`+`F2` for a terminal and `Ctrl`+`Alt`+`F1` for the tty1 kiosk.
- **Rationale**: The control is present on every normal screen, cursor hiding is CSS-only, the source ID remains a compatibility boundary, and the guide already establishes the kiosk on tty1.
- **Alternatives considered**: A view-specific/manual-maintenance control, a source rename, and a terminal service/button are rejected as insufficient or out of scope.
