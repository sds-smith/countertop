# Context Snapshot — Phase 2: Backend & Source Adapters

**Feature**: Countertop Streamer — Phase 2 of the build guide (Python backend and source adapters)  
**Guide section**: §2.1–§2.10 of `countertop_streamer_build_guide_option_b_soloist.md`  
**Constitution version**: 1.0.0 (ratified 2026-10-21)  
**Snapshot written**: Updated after Phase 6 Verification (Claude Sonnet 5) — GO at 96% confidence
**Next action**: New session → GPT-5.6 (Sol) → run `/speckit.implement`

---

## Phase Status

| Phase | Status |
|---|---|
| 0 — Baseline & Spotify keys | Complete (out of scope for this repo) |
| 1 — Headless audio (PipeWire, Soloist, shairport-sync) | **Complete and validated on physical Pi** |
| 2 — Backend & source adapters | **Plan/tasks verified (Phase 6 Analyze: GO, 96% confidence); implementation next** |
| 3 — Chromium kiosk UI | Pending |
| 4 — Polish & reliability | Pending |

---

## Hardware & Physical Context

- **Device**: Raspberry Pi 3B+, 1 GB RAM, InnoMaker PCM5122 DAC HAT, OSOYOO 7-inch 800×480 DSI touchscreen
- **Audio stack**: PipeWire (user service) → BossDAC
- **Soloist**: Running as user systemd service, `--ws 127.0.0.1:9090`, build verified
- **shairport-sync**: Running as user systemd service, metadata pipe at `/tmp/shairport-sync-metadata`
- **Soloist WebSocket schema**: Confirmed against live build — matches the guide's schema exactly. Field paths in the guide are trustworthy.

---

## Repository Layout Decision

```
/workspaces/countertop/
├── backend/                  ← Python backend root (NEW — Phase 2 scope)
│   ├── app/
│   │   ├── sources/
│   │   │   ├── __init__.py
│   │   │   ├── base.py       # Source ABC + NowPlaying dataclass
│   │   │   ├── soloist.py    # SoloistSource (Soloist WebSocket consumer)
│   │   │   ├── airplay.py    # AirPlaySource (shairport-sync metadata pipe)
│   │   │   └── mpd.py        # MpdSource stub (NotImplementedError)
│   │   ├── __init__.py
│   │   ├── hub.py            # Hub: source registry + arbitration
│   │   ├── browse.py         # Spotify Web API browse + bounded TTL cache
│   │   ├── config.py         # Pydantic BaseSettings (validates env at startup)
│   │   └── main.py           # FastAPI app entry point
│   ├── tests/                # pytest test suite (framework details in plan)
│   ├── web/                  # Static assets (placeholder index.html for Phase 2)
│   └── pyproject.toml        # Python project + dependency declarations
├── specs/                    # Spec-kit artifact copies
├── .specify/                 # Spec-kit memory
└── countertop_streamer_build_guide_option_b_soloist.md
```

**Rationale**: `backend/` subdirectory separates the Python project from future `web/` build artifacts at the repo root and gives the Python package a clean import root.

---

## Locked Design Decisions

### FastAPI Application Lifecycle
- Use the **lifespan context manager** (`@asynccontextmanager async def lifespan(app)`), not the deprecated `@app.on_event("startup")`.
- Hub, Browse, and Sources are instantiated inside lifespan and stored on `app.state`.

### Singleton vs Dependency Injection
- **Hybrid `app.state` approach** (recommended by spec): Hub, Browse, SoloistSource, AirPlaySource are created once in lifespan and attached to `app.state`. Endpoints access them via `request.app.state` or a thin `Depends` helper that reads from `request.app.state`.
- **Why**: Simpler than full FastAPI `Depends` injection for long-lived singletons; still testable because tests can set `app.state.*` before calling `TestClient`. Avoids circular import and global-state issues.

### Browse Cache
- **Bounded in-memory TTL cache**: max 256 entries total, LRU eviction when full, per-key TTL.
- **TTL values** (from guide): 120 s for `recent`, 300 s for `playlists` and `albums`, 600 s for `search` results.
- **Implementation**: A small custom helper class (stdlib only — no new dependency). Do NOT use an unbounded dict.
- **Constitution compliance**: Satisfies Principle V (no unbounded in-memory structures).

### AirPlay Pause
- Implement `AirPlaySource.pause()` as `asyncio.create_subprocess_exec("systemctl", "--user", "restart", "shairport-sync")` — matching the guide's intent.
- AirPlay is display-only; transport controls (play/pause/next/prev) that require AirPlay remote control are marked `can.pause = False`.
- The hub calls `pause()` on AirPlay only when a competing source becomes active; this restart is the mechanism by which Soloist can take over the DAC.

### Configuration
- `backend/app/config.py` — Pydantic `BaseSettings` class:
  - `SPOTIFY_CLIENT_ID` (required)
  - `SPOTIFY_REDIRECT_URI` (default: `http://127.0.0.1:8888/callback`)
  - `SOLOIST_WS` (default: `ws://127.0.0.1:9090`)
  - `SPOTIFY_CACHE_PATH` (default: `.spotify-cache`)
- Loaded once at startup; if required vars are missing the app fails fast with a descriptive error message.
- Secret values are never logged.

### Logging
- Replace all `print()` calls from the guide with `stdlib logging` at appropriate levels (`DEBUG` for WS events, `WARNING` for disconnects/retries, `ERROR` for unhandled exceptions).
- No new dependency (satisfies Principle V).
- Structured enough to be useful in `journalctl --user -u countertop`.

### Soloist WebSocket Adapter (SoloistSource)
- Event types handled: `auth_state`, `playback_state`, `track_changed`, `playback_changed`, `position_sync`, `volume_changed`.
- All unknown event types are silently ignored (defensive parsing).
- Reconnect loop: infinite `while True` with `asyncio.sleep(2)` on disconnect.
- `connected` and `logged_in` flags maintained and exposed to `/api/health`.
- Position is anchored to local `time.monotonic()` at the moment of receipt (not server timestamp).

### AirPlay Source (AirPlaySource)
- Reads `/tmp/shairport-sync-metadata` on a `daemon=True` background thread using `threading.Thread`.
- Emits `NowPlaying` updates via `loop.call_soon_threadsafe()` into the asyncio event loop.
- Field codes handled: `minm` (title), `asar` (artist), `asal` (album), `PICT` (cover art to `/tmp/countertop-airplay-art`), `pbeg`/`prsm` (playing), `pend`/`pfls` (stopped/paused).
- Falls back gracefully when the pipe does not exist (`FileNotFoundError` caught, `time.sleep(1)` retry).
- `can.pause = False` (and all other transport caps).

### MpdSource Stub
- Inherits `Source`, sets `name = "mpd"`.
- All abstract methods raise `NotImplementedError`.
- Registered in the Hub's source registry so it can be activated without code changes to the hub or UI when NAS work is scheduled.
- No logic beyond the interface registration — YAGNI (Principle IV).

### Hub Arbitration
- "Last source to start wins": when a source emits `state == "playing"` and a different source is currently active, the hub calls `pause()` on the loser.
- If `pause()` raises, the hub logs the error and continues (Principle VII: resilience).
- Hub state is the `NowPlaying` of the active source.
- Hub broadcasts to all connected WebSocket clients on every state change.
- Clients that fail to receive a broadcast are silently discarded from the client set.

### API Endpoints
| Endpoint | Purpose |
|---|---|
| `GET /ws` | WebSocket — pushes `{"type": "state", "data": NowPlaying}` to all clients |
| `POST /api/control/{cmd}` | Transport for active source: `play`, `pause`, `next`, `prev`, `seek?value=ms`, `volume?value=pct` |
| `GET /api/health` | `{"soloist_connected": bool, "soloist_logged_in": bool, "active": str}` |
| `GET /api/spotify/playlists` | Cached list of user playlists |
| `GET /api/spotify/albums` | Cached list of saved albums |
| `GET /api/spotify/recent` | Cached recently played |
| `GET /api/spotify/search?q=` | Cached search (tracks, albums, playlists) |
| `POST /api/spotify/play` | `{"uri": "spotify:..."}` → Soloist `activate` + `play` |
| `POST /api/spotify/queue` | `{"uri": "spotify:track:..."}` → Soloist `add_to_queue` |
| `GET /art/airplay` | Latest AirPlay cover art binary |
| `GET /` | Static files from `backend/web/` (placeholder for Phase 2) |

### Network Bindings
- **Soloist WS**: `127.0.0.1:9090` (loopback, not changeable by this code — Soloist's binding).
- **FastAPI/uvicorn**: `0.0.0.0:8000` (LAN-accessible — required for phone remote access). This is the HTTP/WebSocket API, not a control surface, so it does not violate Principle VI.
- **shairport-sync metadata pipe**: Unix pipe at `/tmp/shairport-sync-metadata` (local only).

### Testing Mandate (Principle I)
- pytest is the assumed framework; specific mocking libraries and fixtures are deferred to Phase 5 (plan).
- Every unit of behaviour must have a failing test before the implementation (red-green-refactor).
- All external I/O must be mocked: Soloist WS (fake server or mock websockets), metadata pipe (tmpfile), Spotify API (mocked spotipy client).
- The test suite must run in CI with no network access, no real Pi, and no real Spotify or Soloist credentials.

### Out of Scope for Phase 2
- Spotify PKCE initial auth flow — spec assumes `.spotify-cache` already exists on the Pi.
- Real touch UI — Phase 3. Only a placeholder `web/index.html` is delivered.
- MpdSource implementation — stub only (see above).
- Phase 4 polish: SD card protection, hardware watchdog, Wi-Fi power-save, security hardening.

---

## Open Questions / Decisions Deferred to Plan

- Exact pytest dependency: `pytest-asyncio` vs `anyio` (deferred to Phase 5 plan).
- Whether to use `httpx` + `TestClient` or `starlette.testclient` for FastAPI endpoint tests (deferred to Phase 5 plan).
- Exact pyproject.toml tool metadata (name, version, authors) — plan will fill in.
- Whether `lifespan` cleanup (graceful shutdown of Hub and WS connections) needs explicit `cancel()` calls — plan will decide.

---

## Constitution Cross-Check

| Principle | Status |
|---|---|
| I — Test-first | Mandated in spec; framework/mocks deferred to plan |
| II — Pluggable Source | `Source` ABC + `Hub` source-agnostic; `MpdSource` stub ready |
| III — Separation of concerns | adapter → hub → API → frontend layers strictly maintained |
| IV — DRY & YAGNI | `MpdSource` is a stub only; no speculative features |
| V — Lightweight | stdlib logging, stdlib-only cache, no new heavy deps |
| VI — Secrets discipline | `BaseSettings` validates/loads secrets; never logged |
| VII — Resilience | Hub tolerates source `start()` failure; AirPlay pipe absence is handled; Soloist reconnects automatically |

---

## Phase 3 Definition Record

- **Completed**: 2026-10-22 by GPT-5.6 (Terra) after restoring this snapshot.
- **Specification**: `specs/001-backend-and-source-adapters/spec.md`
- **Quality checklist**: `specs/001-backend-and-source-adapters/checklists/requirements.md` (all checks pass; no clarification markers).
- **Spec directory naming**: The feature directory intentionally matches the already-created Git branch: `001-backend-and-source-adapters`.
- **Specification boundary**: `spec.md` expresses observable user and system behavior only. The detailed, locked architectural decisions in this snapshot are intentional planning input and remain authoritative unless an approved clarification changes them.
- **Phase 4 outcome**: Clarification completed; the decisions below refine the specification while preserving the Phase 2 architecture.

---

## Phase 4 Clarification Record

- **Completed**: 2026-10-22 by GPT-5.6 (Sol).
- **Specification updated**: `specs/001-backend-and-source-adapters/spec.md`.
- **API trust boundary**: Phase 2 HTTP and WebSocket APIs require no application authentication for clients on the trusted home LAN. Secret-bearing and internal source-control protocols remain appliance-local.
- **Arbitration trigger**: Only a transition from a non-playing state to `playing` counts as a new playback start. Repeated updates that remain `playing` do not reclaim source priority.
- **Spotify result bounds**: Browse responses return up to 50 playlists, 50 saved albums, 30 recent items, and 10 results per search category; pagination is out of scope.
- **Control value domains**: Volume accepts integer percentages from 0 through 100. Seek accepts integer milliseconds from 0 through known duration and is rejected when duration is unknown.
- **WebSocket isolation**: State sends proceed independently. A client is disconnected and removed after a send failure or a send taking longer than 2 seconds.
- **Clarification confidence**: Greater than 90%; no remaining ambiguity blocks implementation planning.
- **Phase 5 handoff**: Start a new session with GPT-5.6 (Terra), restore this snapshot, and confirm intent to proceed to Plan.

---

## Phase 5 Planning and Task Generation Record

- **Completed**: 2026-10-22 by GPT-5.6 (Terra).
- **Plan**: `specs/001-backend-and-source-adapters/plan.md`.
- **Design artifacts**: `research.md`, `data-model.md`,
  `contracts/http-api.md`, and `quickstart.md` in the same feature directory.
- **Task list**: `specs/001-backend-and-source-adapters/tasks.md` contains
  42 dependency-ordered checklist tasks. All behavior work is test-first:
  mocked tests are explicitly scheduled before their implementation tasks.
- **Resolved planning decisions**:
  - Python 3.11; FastAPI/Uvicorn, `websockets`, Spotipy, and Pydantic Settings
    for runtime; pytest, pytest-asyncio, httpx, and Ruff for development.
  - FastAPI lifespan owns app-state singletons and source-task cleanup.
  - The Hub sends WebSocket state concurrently with a two-second send deadline
    per client, removing only the failed/stalled client.
  - Browse uses a stdlib `OrderedDict` TTL/LRU cache capped at 256 entries.
  - Soloist, AirPlay pipe/filesystem, Spotipy, and subprocess interaction are
    all mocked in automated tests; Pi verification remains manual only.
- **Constitution check**: Passed before research and after design. No
  complexity exception is required.
- **Scope guardrail**: Do not add the Phase 3 kiosk interface, actual MPD/NAS
  playback, API authentication, or Phase 4 hardening during Phase 2 execution.
- **Phase 6 handoff**: Start a new session with Claude Sonnet 5 and confirm
  intent to run `/speckit.analyze`. Analyze must cold-review and remediate the
  plan/tasks against `spec.md` and the constitution before implementation.

---

## Phase 6 Verification Record

- **Completed**: 2026-10-22 by Claude Sonnet 5.
- **Artifacts reviewed**: `spec.md`, `plan.md`, `tasks.md`, `data-model.md`,
  `research.md`, `contracts/http-api.md`, `quickstart.md`, and
  `.specify/memory/constitution.md` (v1.0.0).
- **Coverage audit**: All 17 functional requirements (FR-001–FR-017) and all
  5 buildable success criteria (SC-001–SC-005) map to at least one task in
  `tasks.md` (42 tasks, T001–T042). No duplicate, conflicting, or ambiguous
  requirements found. No unresolved placeholders.
- **Constitution alignment**: PASS on all seven principles. No complexity
  exception required.
- **Findings surfaced and remediated directly in `plan.md`/`tasks.md`**:
  - **C1 (coverage gap, MEDIUM)**: FR-016/Principle VI's loopback-only
    restriction on the Soloist control surface had no explicit test task.
    Remediated: T006/T007 (`backend/app/config.py`,
    `backend/tests/unit/test_config.py`) now require testing and enforcing a
    loopback-only Soloist URL; T021 (`backend/tests/unit/sources/test_soloist.py`)
    now also requires a test for the adapter's loopback-only connection
    target.
  - **I1 (inconsistency, LOW)**: `plan.md` Scale/Scope claimed "nine
    HTTP/WebSocket interface groups," which didn't match the 11 routes / 6
    groups actually defined in `contracts/http-api.md`. Remediated: corrected
    the count and enumerated the six groups.
  - **M1 (underspecification, LOW)**: Principle V's expected memory/CPU
    impact wasn't cross-referenced to where it's actually measured.
    Remediated: the plan's Constitution Check table for Principle V now
    points to T042's `free -m`/`pw-top` checks, and Principle VI now cites
    T006/T007/T021 as the loopback enforcement evidence.
- **GO/NO-GO**: **GO** at **96% confidence**. The residual 4% is the inherent
  risk that loopback enforcement is unit-tested but not yet exercised against
  a real Soloist instance; this is explicitly deferred to the manual Pi smoke
  test in `quickstart.md` (covered by T042), consistent with the constitution's
  distinction between automated and manual acceptance gates.
- **Phase 7 handoff**: Start a new session with GPT-5.6 (Sol) and run
  `/speckit.implement`. `tasks.md` is the strict manifest; do not modify files
  outside its listed paths.
