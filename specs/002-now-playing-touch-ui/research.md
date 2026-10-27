# Research: Now Playing Touch UI

## Decisions

### Client architecture

- **Decision**: Use Preact as locally checked-in ESM assets, with `app.js` as
  the only browser entry point and `client-core.js` for pure state logic.
- **Rationale**: This follows the locked Preact decision while avoiding a
  runtime CDN and a bundler. Keeping time math, backoff, capabilities, idle
  state, and throttling independent of Preact gives fast deterministic
  `node --test` coverage.
- **Alternatives considered**: A CDN import violates offline runtime
  requirements. A full SPA bundler adds unnecessary Pi/developer complexity.
  One monolithic `app.js` makes the required pure unit tests awkward.

### Test and quality tooling

- **Decision**: Use Node 20's built-in test runner for pure modules,
  Playwright for mocked browser smoke tests, and ESLint plus Prettier as
  dev-only frontend quality tooling.
- **Rationale**: Node tests add no test-runner dependency. Playwright verifies
  DOM, focus, touch-sized controls, fetch commands, and browser WebSocket
  lifecycle. ESLint/Prettier satisfy the constitution's JS lint/format gate
  without affecting appliance runtime.
- **Alternatives considered**: Vitest duplicates Node's native runner for
  logic-only tests. Manual-only UI verification violates test-first
  requirements and cannot reproduce reconnect behavior reliably.

### Browser I/O isolation

- **Decision**: Playwright starts a local static server, uses route handlers
  for `/api/health` and control requests, and `routeWebSocket` for `/ws`.
- **Rationale**: Tests exercise the shipped page while keeping every
  HTTP/WebSocket response simulated. They require neither FastAPI nor
  appliance services, credentials, Spotify, Soloist, or a Pi.
- **Alternatives considered**: Running against real appliance services is
  nondeterministic and prohibited for automated coverage. A separate mock
  backend adds more runtime code than Playwright's test-local routes.

### Asset hosting

- **Decision**: Mount `backend/web` through FastAPI at `/assets` and have
  `index.html` reference only same-origin `/assets/...` files.
- **Rationale**: The current `GET /` returns only `index.html`; without a
  static mount, styles, scripts, and vendored Preact cannot load. A bounded
  dedicated prefix cannot conflict with existing API, artwork, or WebSocket
  paths.
- **Alternatives considered**: Inline CSS/JS makes testing and cacheability
  worse. Adding one route per asset is brittle. An external web server adds an
  operational component.

### State, reconnect, and control policy

- **Decision**: Treat each `state` WebSocket message as authoritative; retain
  the prior state but freeze time and disable controls while disconnected.
  Retry immediately, then exponentially with a five-second cap. Use
  `performance.now()` for progress interpolation, preview seek until release,
  and throttle volume to five sends per second plus the release value.
- **Rationale**: Meets FR-002 through FR-004, bounds traffic, and prevents
  stale input from being sent after a source change.
- **Alternatives considered**: Polling playback state adds traffic and
  latency. Optimistically mutating source state conflicts with backend
  authority. Sending every range-input event can overwhelm a constrained Pi.

### Visual and idle behavior

- **Decision**: Design 800x480 landscape first with a responsive single-column
  phone breakpoint, CSS variables, fixed-size/lazy art, and no costly effects.
  Start a five-minute interaction timer in all non-playing states; render a
  clock/art dim layer that consumes the first pointer/keyboard interaction.
- **Rationale**: Honors the Pi memory/CPU budget and provides a reliable
  wake-only event. Native controls and semantic buttons support keyboard
  operation, named controls, visible focus, and 48px minimum targets.
- **Alternatives considered**: Hardware backlight control is unconfirmed and
  out of scope. Per-source layouts would violate source agnosticism.
