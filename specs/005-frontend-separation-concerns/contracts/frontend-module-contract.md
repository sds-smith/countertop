# Frontend Module Contract

## Bootstrap

- `backend/web/index.html` retains one public entry:
  `<script type="module" src="/assets/app.js">`.
- `backend/web/app.js` retains `render(h(App), document.getElementById("app"))`.
- No module adds a user-facing route, configuration, runtime dependency, or
  server-side change.

## Hook Boundaries

| Module | Public responsibility | Must not own |
|---|---|---|
| `use-playback-connection` | WebSocket state, reconnect, health polling | transport posts, browse/detail fetches, markup |
| `use-transport-controls` | capability-gated transport posts and previews | socket lifecycle, screen markup |
| `use-browse-collections` | Home/Library/Search loads and actions | detail pagination, socket lifecycle |
| `use-collection-detail` | detail fetch, paging, contextual play, Back state | browse collection loading, markup |
| `use-idle-mode` | inactivity interval and wake handling | provider/API calls, screen markup |

Hooks expose plain values and callbacks. `app.js` is the only intended
cross-hook composer; views accept props and do not call `fetch`, construct a
`WebSocket`, or create timers.

## Fixed Browser/API Contracts

- WebSocket: same-origin `/ws`; accept only `{ type: "state", data: object }`.
- Health: `GET /api/health`.
- Transport: `POST /api/control/{play|pause|next|prev|seek|volume}`; invoke
  only through source-agnostic capability checks.
- Browse/detail: preserve existing `/api/spotify/*` methods, query strings,
  payloads, loading/unavailable behavior, and generic user-facing errors.
- Artwork: render only values accepted by existing same-origin normalizers;
  never add an external image host or expose secret/provider failure detail.

## Presentation Compatibility

Retain current role/ARIA names, visible labels, CSS classes, test IDs, empty
states, retry controls, navigation semantics, and DOM behavior exercised by
`tests/now-playing.spec.js`. Existing Playwright request interception and
fake WebSocket behavior remain the only automated external-I/O mechanism.
