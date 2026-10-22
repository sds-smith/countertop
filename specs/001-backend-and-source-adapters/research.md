# Research: Backend and Source Adapters

## Runtime and Test Stack

- **Decision**: Use Python 3.11 with FastAPI, Uvicorn, `websockets`, Spotipy,
  Pydantic Settings, pytest, pytest-asyncio, and httpx.
- **Rationale**: Python 3.11 is supplied by Raspberry Pi OS Bookworm. FastAPI
  provides typed HTTP and WebSocket routes; Pydantic Settings separates startup
  configuration from adapters; direct libraries are needed for the fixed
  Soloist and Spotify interfaces. pytest and httpx support deterministic ASGI
  tests without a live listener.
- **Alternatives considered**: `@app.on_event("startup")` is deprecated in
  favor of FastAPI lifespan. A hand-written HTTP server would reduce packages
  but would need bespoke validation and WebSocket handling.

## Lifecycle and Dependency Ownership

- **Decision**: Create settings, adapters, Hub, and Browse once in an async
  lifespan context and retain them on `app.state`.
- **Rationale**: This gives one owner for long-lived source tasks, avoids
  module-global mutable state, and permits tests to substitute fakes on
  `app.state`.
- **Alternatives considered**: Per-request construction would create duplicate
  connections and caches. Full dependency-injection factories are unnecessary
  for the appliance's few application singletons.

## Source Contract and Arbitration

- **Decision**: Model normalized `NowPlaying` and per-action capabilities in
  `sources/base.py`; define a source ABC for lifecycle and transport; use Hub
  transition tracking to arbitrate only non-playing-to-playing transitions.
- **Rationale**: The Hub and API stay protocol-neutral, repeated playing
  updates cannot steal priority, and the MPD placeholder can register without
  changing consumer code.
- **Alternatives considered**: Branching on `"spotify"` or `"airplay"` in the
  API/hub violates the pluggable-source constitution rule.

## WebSocket Delivery

- **Decision**: Send to client snapshots concurrently with a 2-second timeout
  per client; remove only the individual client on timeout or exception.
- **Rationale**: A stalled phone must not delay a kiosk or another phone.
- **Alternatives considered**: Sequential delivery can let one client block
  all state updates. Unbounded delivery queues consume scarce Pi memory.

## Spotify Browse Cache

- **Decision**: Implement a stdlib `OrderedDict` TTL/LRU cache limited to 256
  keys. Use 120 seconds for recent, 300 seconds for playlists/albums, and 600
  seconds for normalized search queries.
- **Rationale**: This complies with the memory budget while avoiding repeated
  blocking Spotify calls. Spotipy calls run through `asyncio.to_thread`.
- **Alternatives considered**: An unbounded dict violates the constitution;
  a third-party cache package adds dependency cost without a need.

## Resilience and Shutdown

- **Decision**: Source startup failures are logged and isolated. Soloist
  reconnects every two seconds; AirPlay's daemon reader retries a missing pipe
  every second. Lifespan shutdown cancels/awaits source-owned asyncio tasks;
  the AirPlay daemon thread exits with the process.
- **Rationale**: Individual service failures cannot take down unrelated
  capabilities, while owned async work does not leak during test shutdown.
- **Alternatives considered**: Fail-fast startup makes the always-on appliance
  unusable whenever Soloist or shairport-sync restarts.

## Security and Deployment Boundary

- **Decision**: The FastAPI listener may bind `0.0.0.0:8000` for the trusted
  home LAN without application authentication in this phase. Soloist remains
  loopback-only; secrets are loaded but never logged or included in responses.
- **Rationale**: The feature explicitly supports kiosk and phone control while
  retaining secret-bearing control interfaces on the appliance.
- **Alternatives considered**: Adding auth now creates a UI enrollment and
  credential-management scope not requested for Phase 2.
