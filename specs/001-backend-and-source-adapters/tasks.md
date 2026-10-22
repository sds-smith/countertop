# Tasks: Backend and Source Adapters

**Input**: Design documents in
`/specs/001-backend-and-source-adapters/`

**Tests**: Required by Constitution Principle I. For every behavior task,
write the named test first, run it to observe failure, then implement only the
behavior needed to pass. All tests mock external I/O.

**Organization**: Tasks are grouped by independently testable user story.

## Phase 1: Setup

**Purpose**: Create the lightweight, reproducible Python project and quality
tooling before application behavior is introduced.

- [ ] T001 Create the Python package, test, static-web directory layout, and package markers in `backend/app/__init__.py`, `backend/app/sources/__init__.py`, `backend/tests/__init__.py`, `backend/tests/unit/__init__.py`, `backend/tests/contract/__init__.py`, and `backend/web/`
- [ ] T002 Define Python 3.11 runtime dependencies and pytest, pytest-asyncio, httpx, and Ruff development tooling in `backend/pyproject.toml`
- [ ] T003 [P] Add test fixtures that provide fake sources, isolated settings, temp artwork paths, and an ASGI client in `backend/tests/conftest.py`
- [ ] T004 [P] Create the noninteractive local landing-page placeholder in `backend/web/index.html`
- [ ] T005 Verify the new test and lint commands documented in `specs/001-backend-and-source-adapters/quickstart.md` against `backend/pyproject.toml`

**Checkpoint**: The project installs, pytest discovers tests, and Ruff can
check/format the initially empty package.

## Phase 2: Foundational

**Purpose**: Establish the shared source contract, configuration, lifecycle,
and logging required by every story.

**CRITICAL**: Complete this phase before user-story work.

- [ ] T006 Write failing configuration tests for required startup validation, defaults, loopback-only Soloist URL enforcement, and no-secret error/log output in `backend/tests/unit/test_config.py`
- [ ] T007 Implement typed Pydantic Settings with safe required-value validation, loopback-only Soloist URL enforcement/rejection of non-loopback hosts, and defaults in `backend/app/config.py`
- [ ] T008 Write failing unit tests for normalized `NowPlaying`, immutable/default-safe capability maps, and each abstract source operation in `backend/tests/unit/sources/test_base.py`
- [ ] T009 Implement the `NowPlaying`, capability, and common async `Source` contract in `backend/app/sources/base.py`
- [ ] T010 Write failing lifespan tests proving app-owned singletons are created on `app.state`, startup failure of one source is isolated, and async source work is cancelled on shutdown in `backend/tests/unit/test_main_lifespan.py`
- [ ] T011 Implement logging setup, FastAPI lifespan ownership, source registration/startup isolation, and cleanup hooks in `backend/app/main.py`
- [ ] T012 Write failing unit tests proving the registered MPD placeholder reports its name and rejects every unavailable action in `backend/tests/unit/sources/test_mpd.py`
- [ ] T013 Implement the registered, explicitly unavailable `MpdSource` stub in `backend/app/sources/mpd.py`

**Checkpoint**: A test application starts without hardware or secrets,
owns its long-lived components through lifespan, and all source consumers can
rely on one contract.

## Phase 3: User Story 1 - View and Control Active Playback (Priority: P1)

**Goal**: Publish normalized active playback to WebSocket clients and route
only valid supported controls to that active source.

**Independent Test**: With a fake active source, a client receives its initial
and changed state; each supported control is dispatched once while unknown,
unsupported, missing-active-source, and invalid value requests leave state
unchanged.

- [ ] T014 [P] [US1] Write failing Hub tests for active-state snapshots, active-source updates, initial client state, and independent broadcast delivery in `backend/tests/unit/test_hub.py`
- [ ] T015 [P] [US1] Write failing control-route contract tests for supported dispatch, inactive/unsupported commands, unknown commands, volume bounds, and seek duration bounds in `backend/tests/contract/test_control_api.py`
- [ ] T016 [P] [US1] Write failing WebSocket-route contract tests for initial state, subsequent state, send failure eviction, and per-client two-second timeout isolation in `backend/tests/contract/test_websocket_api.py`
- [ ] T017 [US1] Implement source-neutral active state, capability-aware control dispatch helpers, and concurrent timeout-bounded WebSocket broadcasting in `backend/app/hub.py`
- [ ] T018 [US1] Implement `POST /api/control/{cmd}` and `GET /ws` with app-state dependencies and contract-defined status responses in `backend/app/main.py`
- [ ] T019 [US1] Run the US1 tests in `backend/tests/unit/test_hub.py`, `backend/tests/contract/test_control_api.py`, and `backend/tests/contract/test_websocket_api.py` and refactor only duplicated test or application helpers

**Checkpoint**: The core phone/kiosk state and active-source control path works
with no provider-specific logic in Hub or routes.

## Phase 4: User Story 2 - Switch Between Playback Sources (Priority: P1)

**Goal**: Normalize Spotify and AirPlay updates and select the last genuinely
started source while safely relinquishing the prior source.

**Independent Test**: Fake Spotify and AirPlay updates show that a
non-playing-to-playing transition selects the new source, asks the prior
source to relinquish, retains the winner on failure, and ignores repeated
playing updates for priority.

- [ ] T020 [P] [US2] Write failing Hub arbitration tests for start transitions, repeated playing updates, absent prior source, and pause failure logging in `backend/tests/unit/test_hub.py`
- [ ] T021 [P] [US2] Write failing Soloist adapter tests for all specified events, defensive malformed/unknown-event handling, monotonic position anchoring, command payloads, loopback-only connection target, and reconnect state in `backend/tests/unit/sources/test_soloist.py`
- [ ] T022 [P] [US2] Write failing AirPlay adapter tests for metadata codes, missing-pipe retry, background-loop publication, artwork persistence, display-only capabilities, and shairport restart pause in `backend/tests/unit/sources/test_airplay.py`
- [ ] T023 [US2] Extend source-neutral transition-aware arbitration and failure logging in `backend/app/hub.py`
- [ ] T024 [US2] Implement Soloist WebSocket monitoring, normalization, reconnect, and source transport/queue commands in `backend/app/sources/soloist.py`
- [ ] T025 [US2] Implement AirPlay metadata parsing, daemon reader/retry, artwork persistence, and relinquish behavior in `backend/app/sources/airplay.py`
- [ ] T026 [US2] Run the source-switch regression suite in `backend/tests/unit/test_hub.py` and `backend/tests/unit/sources/`

**Checkpoint**: Spotify and AirPlay can coexist behind the same contract and
arbitration continues even when the losing source cannot be paused.

## Phase 5: User Story 3 - Browse and Start Spotify Content (Priority: P2)

**Goal**: Browse bounded Spotify content and issue safe play/queue requests
through the existing Spotify source.

**Independent Test**: A mocked Spotipy client returns collection/search
responses at their specified bounds; cache hits avoid new upstream calls;
valid play/queue requests reach Soloist and malformed URI/upstream cases are
rejected safely.

- [ ] T027 [P] [US3] Write failing browse/cache tests for item normalization, fixed collection bounds, categorized search bounds, TTL expiration, LRU refresh, and 256-entry eviction in `backend/tests/unit/test_browse.py`
- [ ] T028 [P] [US3] Write failing Spotify browse/command contract tests for success, cache-backed responses, invalid URIs, unavailable Soloist, and safe upstream errors in `backend/tests/contract/test_spotify_api.py`
- [ ] T029 [US3] Implement the bounded stdlib TTL/LRU cache and async Spotipy browse/search adapter in `backend/app/browse.py`
- [ ] T030 [US3] Add validated Spotify URI play and track-only queue operations to `backend/app/sources/soloist.py`
- [ ] T031 [US3] Implement Spotify browse, search, play, and queue endpoints using app-state dependencies in `backend/app/main.py`
- [ ] T032 [US3] Run the Spotify regression suite in `backend/tests/unit/test_browse.py` and `backend/tests/contract/test_spotify_api.py`

**Checkpoint**: The owner can select content without unbounded memory or direct
exposure of Spotify credentials.

## Phase 6: User Story 4 - Continue During Source Failures (Priority: P2)

**Goal**: Report source availability and keep unaffected state delivery and
artwork/landing routes responsive during transient source or client failures.

**Independent Test**: Simulated Soloist disconnect/reconnect, absent AirPlay
metadata/artwork, and one stalled client leave health, other client delivery,
and unaffected sources usable; normal updates resume after recovery.

- [ ] T033 [P] [US4] Write failing health and resilience-route contract tests for safe connection/sign-in status, active source, source recovery, absent artwork, and the static landing page in `backend/tests/contract/test_status_and_static_api.py`
- [ ] T034 [P] [US4] Extend adapter resilience tests for reconnect and missing-pipe recovery without live services in `backend/tests/unit/sources/test_soloist.py` and `backend/tests/unit/sources/test_airplay.py`
- [ ] T035 [US4] Implement `GET /api/health`, safe `GET /art/airplay`, and static placeholder mounting in `backend/app/main.py`
- [ ] T036 [US4] Complete source connection/status updates and recovery logging in `backend/app/sources/soloist.py` and `backend/app/sources/airplay.py`
- [ ] T037 [US4] Run the resilience suite in `backend/tests/contract/test_status_and_static_api.py` and `backend/tests/unit/sources/`

**Checkpoint**: Failures are observable without exposing secrets, and failure
of one source/client cannot halt the appliance backend.

## Phase 7: Polish and Cross-Cutting Concerns

**Purpose**: Validate quality gates and target-device deployment behavior
without expanding Phase 2 scope.

- [ ] T038 [P] Add a target-user-service deployment example and explicit secret-file handling notes in `backend/README.md`
- [ ] T039 [P] Add CI-safe test, lint, and formatting commands to `backend/pyproject.toml` or a dedicated `backend/Makefile`
- [ ] T040 Execute the complete mocked test suite from `backend/` and resolve only regressions in `backend/tests/` and `backend/app/`
- [ ] T041 Execute Ruff check and format verification for `backend/app/` and `backend/tests/`
- [ ] T042 Perform and record the manual Raspberry Pi smoke checks, source restart checks, and `free -m`/`pw-top` budget checks in `specs/001-backend-and-source-adapters/quickstart.md`

## Dependencies and Execution Order

- **Setup (Phase 1)**: No dependency; T001 and T002 precede test execution.
- **Foundational (Phase 2)**: Depends on setup and blocks all stories.
- **US1 (Phase 3)**: Depends on the source contract and app lifecycle.
- **US2 (Phase 4)**: Depends on US1's Hub broadcasting path; it adds adapters
  and arbitration behavior.
- **US3 (Phase 5)**: Depends on the Spotify adapter from US2 and uses its
  explicit play/queue API.
- **US4 (Phase 6)**: Depends on US1/US2 routing and adapters; it verifies
  graceful degradation across them.
- **Polish (Phase 7)**: Depends on every desired user story.

## Parallel Opportunities

- T003 and T004 can proceed independently after the project layout exists.
- T014-T016, T020-T022, T027-T028, and T033-T034 are isolated test files and
  can proceed in parallel within their story.
- After Phase 2, teams may begin US1 test work and independent adapter test
  design concurrently, but implementation must retain the stated dependencies.

## Implementation Strategy

1. Establish the package, quality tools, settings, lifecycle, and source
   contract.
2. Deliver US1 as the MVP: generic state, WebSocket updates, and validated
   controls using fakes.
3. Add US2 adapters and arbitration, then validate with mocked protocol/file
   inputs.
4. Add Spotify browse/play/queue (US3), followed by failure-focused health and
   recovery behavior (US4).
5. Run automated checks before manual Pi acceptance checks. Do not implement
   the kiosk UI, MPD playback, authentication, or Phase 4 hardening in this
   feature.

## Format Validation

All 42 tasks use the required checkbox, sequential task ID, optional parallel
marker, required user-story marker for story work, and exact file paths.
