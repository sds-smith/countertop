# Tasks: Fix Playback Accuracy

**Input**: Design documents from `/specs/016-fix-playback-accuracy/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/playback-state.md`, `quickstart.md`

**Tests**: Tests are REQUIRED by the constitution. Write each test first and
observe it fail before its implementation. Mock all external I/O.

**Organization**: Tasks are grouped by user story so each story remains
independently implementable and verifiable.

## Phase 1: Setup

**Purpose**: Establish repeatable verification evidence without changing
runtime behavior.

- [X] T001 Record the baseline raw and gzip sizes of `backend/web/dist/app.js` and `backend/web/dist/app.css` in `specs/016-fix-playback-accuracy/quickstart.md`
- [X] T002 [P] Document the target-Pi Spotify and MPD volume-adjustment observation procedure in `specs/016-fix-playback-accuracy/quickstart.md`

---

## Phase 2: Foundational Playback State Contract

**Purpose**: Add the source-neutral state metadata needed by elapsed-time
behavior without putting source-specific logic in the hub.

**Checkpoint**: These tasks block all stories that exchange or render playback
state.

- [X] T003 [P] Write failing state-serialization validation tests for position and track revisions in `backend/tests/unit/sources/test_base.py`
- [X] T004 [P] Write failing WebSocket state-contract coverage for revision and track identity fields in `backend/tests/contract/test_websocket_api.py`
- [X] T005 Add validated `position_revision`, `track_revision`, and optional `track_id` fields to `NowPlaying` in `backend/app/sources/base.py`
- [X] T006 Update WebSocket state fixture assertions for the expanded `NowPlaying` contract in `backend/tests/contract/test_websocket_api.py`

---

## Phase 3: User Story 1 - Trust Countertop Playback History (Priority: P1) MVP

**Goal**: Show Spotify playback and history only when Soloist explicitly
identifies Countertop as active, while preserving identity through omitted
fields.

**Independent Test**: Simulate Countertop and other-device Soloist events;
verify only explicit Countertop playback reaches the live state and local
history, and the home history excludes unverified provider Spotify entries.

### Tests for User Story 1

- [X] T007 [P] [US1] Write failing Soloist tests for explicit active/inactive identity, omitted-identity retention, and device-change events in `backend/tests/unit/sources/test_soloist.py`
- [X] T008 [P] [US1] Write failing recent-history tests that reject inactive Spotify states but retain valid Countertop Spotify events in `backend/tests/unit/test_recent_history.py`
- [X] T009 [P] [US1] Write failing home-recent contract tests that exclude provider Spotify history and tolerate provider failure when returning local history in `backend/tests/contract/test_home_api.py`
- [X] T010 [US1] Implement tri-state Soloist `is_active` handling and inactive stopped-state publication in `backend/app/sources/soloist.py`
- [X] T011 [US1] Gate Spotify observations on the explicit active identity without changing non-Spotify history behavior in `backend/app/recent_history.py`
- [X] T012 [US1] Return only sanitized local Countertop-observed entries from the home recent handler in `backend/app/main.py`
- [X] T013 [US1] Verify inactive Spotify state cannot displace an active non-Spotify source in `backend/tests/unit/test_hub.py`

**Checkpoint**: Other-device Spotify activity is absent from Now Playing and
Recently Played; valid Countertop Spotify playback remains functional.

---

## Phase 4: User Story 2 - See Accurate Playback Position (Priority: P1)

**Goal**: Preserve elapsed progress through non-position broadcasts, accept
newer authoritative corrections including backward seeks, and reset on a
confirmed new track without a position.

**Independent Test**: Drive successive WebSocket states for a playing track,
volume/capability updates, newer positions, and track transitions; verify the
client's displayed position is continuous, bounded, and resets only when
required.

### Tests for User Story 2

- [X] T014 [P] [US2] Write failing Soloist revision and track-identity tests for authoritative positions, `track_changed`, and non-position events in `backend/tests/unit/sources/test_soloist.py`
- [X] T015 [P] [US2] Write failing MPD refresh tests that assign position and track revisions from authoritative snapshots in `backend/tests/unit/sources/test_mpd.py`
- [X] T016 [P] [US2] Write failing playback-helper tests for retained anchors, lower newer positions, track-reset-to-zero, paused state, and duration bounds in `backend/web/tests/playback-helpers.test.js`
- [X] T017 [P] [US2] Write failing connection-hook tests for revision-gated elapsed anchors in `backend/web/tests/use-playback-connection.test.js`
- [X] T018 [US2] Emit authoritative position and confirmed-track revisions from Soloist events in `backend/app/sources/soloist.py`
- [X] T019 [US2] Derive stable MPD track identity and increment revisions only on authoritative refresh snapshots in `backend/app/sources/mpd.py`
- [X] T020 [US2] Normalize playback revision and track fields and calculate an explicit next elapsed anchor in `backend/web/helpers/playback-helpers.js`
- [X] T021 [US2] Replace unconditional WebSocket `receivedAt` updates with revision-aware state/anchor updates in `backend/web/hooks/use-playback-connection.js`
- [X] T022 [US2] Add browser coverage for elapsed continuity across volume updates, position correction, track change, and paused progress in `backend/web/tests/now-playing.spec.js`

**Checkpoint**: Volume and all other non-position broadcasts preserve the
visible elapsed basis; newer source positions replace it safely.

---

## Phase 5: User Story 3 - Read Slider Values at a Glance (Priority: P2)

**Goal**: Make volume and seek slider fills terminate at their native thumbs.

**Independent Test**: Render minimum, midpoint, and maximum volume/progress
values and verify fill and thumb endpoints are within two pixels.

### Tests for User Story 3

- [X] T023 [P] [US3] Write failing browser assertions for volume and seek fill/thumb alignment at 0%, 50%, and 100% in `backend/web/tests/now-playing.spec.js`
- [X] T024 [US3] Add a shared range-fill percentage helper with invalid-value and endpoint handling in `backend/web/helpers/playback-helpers.js`
- [X] T025 [US3] Apply the shared fill custom property to both seek and volume range inputs in `backend/web/views/now-playing-view.js`
- [X] T026 [US3] Replace fixed `.range` gradient stops with the input-derived custom property in `backend/web/app.css`

**Checkpoint**: Both controls represent their actual normalized values through
the thumb and filled track.

---

## Phase 6: User Story 4 - See the Current AirPlay Artwork (Priority: P2)

**Goal**: Clear stale art on a confirmed AirPlay track change and publish a
stable, versioned reference when new image bytes arrive.

**Independent Test**: Send metadata for two AirPlay tracks and two artwork
payloads; verify fallback appears between tracks, the replacement URL changes,
and unchanged bytes retain the URL.

### Tests for User Story 4

- [X] T027 [P] [US4] Write failing AirPlay tests for immediate artwork clearing on track change, SHA-256 versioned URLs, and duplicate-byte reuse in `backend/tests/unit/sources/test_airplay.py`
- [X] T028 [P] [US4] Write failing artwork route contract tests for versioned AirPlay URLs and cache headers in `backend/tests/contract/test_status_and_static_api.py`
- [X] T029 [P] [US4] Write failing browser coverage for fallback-to-new-art transition and the changed AirPlay image request URL in `backend/web/tests/now-playing.spec.js`
- [X] T030 [US4] Detect confirmed AirPlay metadata track transitions and clear the prior art reference in `backend/app/sources/airplay.py`
- [X] T031 [US4] Hash new AirPlay artwork bytes and publish a versioned same-origin art URL while retaining duplicate-image references in `backend/app/sources/airplay.py`
- [X] T032 [US4] Preserve versioned AirPlay art queries and cache behavior in the `/art/airplay` handler in `backend/app/main.py`

**Checkpoint**: The UI never presents prior-song AirPlay artwork as current,
while unchanged artwork remains cacheable.

---

## Phase 7: Polish and Cross-Cutting Verification

**Purpose**: Verify the complete contract, production artifacts, and
target-hardware boundary before deployment.

- [X] T033 [P] Run all backend adapter, history, hub, and API contract regression tests from `backend/tests/`, and confirm (FR-011) that source-selection, transport, queueing, Spotify volume calibration, AirPlay volume behavior, MPD's listener-facing volume range, PipeWire sink, and DAC mixer behavior are unchanged
- [X] T034 [P] Run frontend unit tests and lint/format checks from `backend/web/package.json`
- [X] T035 Build production assets, compare raw and gzip sizes to T001's baseline, and record the result in `specs/016-fix-playback-accuracy/quickstart.md`
- [X] T036 Run built-asset Playwright verification with `COUNTERTOP_WEB_ASSET_ROOT=dist` using `backend/web/package.json`
- [ ] T037 Document target-Pi Spotify and MPD volume-adjustment results, and create a follow-up instead of changing MPD if a source-specific defect remains, in `specs/016-fix-playback-accuracy/quickstart.md`

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Can start immediately; independent of Phase 2 (T001
  measures frontend bundle size and has no code dependency on the backend
  state-contract fields added in Phase 2).
- **Foundational (Phase 2)**: No dependency on Phase 1; blocks all story work
  because revisions are part of the shared WebSocket state.
- **US1 (Phase 3)**: Depends on T005-T006; no dependency on the other stories.
- **US2 (Phase 4)**: Depends on T005-T006; can proceed in parallel with US1.
- **US3 (Phase 5)**: Depends on US2's playback helper contract (T020) because
  it adds the range-fill helper in that module.
- **US4 (Phase 6)**: Depends on T005-T006; otherwise independent of US1-US3.
- **Polish (Phase 7)**: Depends on all implemented story phases.

### Parallel Opportunities

- T003 and T004 can run in parallel; T007-T009, T014-T017, T023, and T027-T029
  are independently writable tests.
- After T005-T006, US1, US2, and US4 can be assigned to separate developers.
- T033 and T034 can run in parallel after implementation; T035 must precede
  T036 because the browser suite must use freshly built assets.

## Parallel Example: User Story 2

```text
T014: Soloist position/track revision tests
T015: MPD position/track revision tests
T016: Playback-helper elapsed semantics tests
T017: Hook anchor update tests
```

## Implementation Strategy

### MVP First

1. Complete setup and the shared state contract.
2. Complete US1 to restore trustworthy Spotify identity and history.
3. Independently verify its adapter, history, hub, and home API tests.

### Incremental Delivery

1. Add US2 next because it repairs the shared elapsed-time path.
2. Add US3's visual alignment after the range helper is available.
3. Add US4's versioned AirPlay art lifecycle.
4. Build production assets and collect target-Pi evidence only after automated
   checks pass.

## Format Validation

All 37 tasks use the required checkbox, sequential task ID, applicable
parallel/story labels, exact file path, and test-before-implementation format.
