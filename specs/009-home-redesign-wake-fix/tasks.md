# Tasks: Home Redesign and Wake Fix

**Input**: Design documents from `/specs/009-home-redesign-wake-fix/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/home-recent.md`, and `quickstart.md`

**Tests**: Required by the constitution. Add each failing test before its
corresponding implementation; mock all source/provider/browser external I/O.

## Phase 1: Setup

**Purpose**: Establish Home recent fixtures and test seams without changing
runtime behavior.

- [ ] T001 [P] Add normalized Spotify, MPD, and AirPlay recent-event fixture factories with safe same-origin artwork paths in `backend/tests/conftest.py`
- [ ] T002 [P] Add Home recent response, source availability, and active-playback fixtures to `backend/web/tests/now-playing.spec.js`
- [ ] T003 [P] Add Home recent DTO normalization cases and malformed-payload fixtures in `backend/web/tests/browse-helpers.test.js`

---

## Phase 2: Foundational

**Purpose**: Create the source-agnostic event boundary and aggregate contract
that the Home overview needs.

**Checkpoint**: No Home history or replay UI starts until its bounded backend
data source and browser normalization contract pass their tests.

- [ ] T004 [P] Write failing bounded-history transition tests for starts, track changes, repeat plays, timestamp ordering, capacity, and restart loss in `backend/tests/unit/test_recent_history.py`
- [ ] T005 [P] Write failing successful/failed LocalBrowse event injection tests in `backend/tests/unit/test_local_browse.py`
- [ ] T006 [P] Write failing Spotify recent normalization tests retaining provider `played_at`, source identity, and replay data in `backend/tests/unit/test_browse.py`
- [ ] T007 [P] Write failing aggregate recent API contract tests for safe DTOs, sort/limit, provider failure, and no secret/stream URL leakage in `backend/tests/contract/test_home_api.py`
- [ ] T008 [P] Write failing browser normalization tests for typed source/replay fields, same-origin artwork, and malformed record rejection in `backend/web/tests/browse-helpers.test.js`
- [ ] T009 Implement bounded, clock-injectable normalized session-event recording, deduplication, local replay payload retention, and safe DTO construction in `backend/app/recent_history.py`
- [ ] T010 Preserve Spotify `played_at` and add safe Spotify replay/source fields to recent normalization in `backend/app/browse.py`
- [ ] T011 Inject `RecentHistory` into successful LocalBrowse playback and wire it as a source-update observer without changing `Hub.update` arbitration semantics in `backend/app/local_browse.py` and `backend/app/main.py`
- [ ] T012 Add `GET /api/home/recent` aggregation, safe failure mapping, and 30-event ordering per `contracts/home-recent.md` in `backend/app/main.py`
- [ ] T013 Add Home recent-response normalization and source-matching replay descriptor validation in `backend/web/helpers/browse-helpers.js`
- [ ] T014 Update Home collection loading/retry state to request `/api/home/recent`, remove only `homePlaylists` state/fetch/retry, and add replay dispatch through existing Spotify/local endpoints in `backend/web/hooks/use-browse-collections.js`

---

## Phase 3: User Story 1 - Reach the Live Interface Immediately (Priority: P1)

**Goal**: Replace the pre-JavaScript loading shell when the live Preact
interface mounts, with the existing idle/wake behavior unchanged.

**Independent Test**: After mocked startup, `#app` contains only the live
application tree, `.loading-shell` is absent, and the idle overlay still
consumes its first pointer/keyboard wake event.

- [ ] T015 [P] [US1] Add source-asset and built-asset browser regressions asserting boot-placeholder removal, no extra page height, and retained idle wake interaction in `backend/web/tests/now-playing.spec.js`
- [ ] T016 [US1] Clear the static `#app` boot child before the first Preact render while retaining the pre-JavaScript fallback in `backend/web/app.js`
- [ ] T017 [US1] Retain only pre-mount styling for the loading shell and verify no live-view style depends on it in `backend/web/app.css`

---

## Phase 4: User Story 2 - Understand Playback from Home (Priority: P1)

**Goal**: Make Home show a read-only summary that faithfully reflects generic
active playback and opens the full Now Playing screen.

**Independent Test**: For mocked Spotify, MPD, AirPlay, and no-track states,
Home matches normalized playback metadata and state, has no transport controls,
and its summary navigates to Now Playing.

- [ ] T018 [P] [US2] Add failing summary rendering tests for source-agnostic playback, artwork/missing-art fallbacks, state text, and no transport controls in `backend/web/tests/now-playing.spec.js`
- [ ] T019 [P] [US2] Add focused Home summary helper/view assertions in `backend/web/tests/shared-view.test.js`
- [ ] T020 [US2] Add an accessible read-only Home playback-summary view using the existing normalized playback shape in `backend/web/views/home-view.js`
- [ ] T021 [US2] Pass active playback and a view-only Now Playing navigation callback into Home without altering transport behavior in `backend/web/app.js`
- [ ] T022 [US2] Add touch-safe summary layout, artwork fallback, state treatment, and responsive styling in `backend/web/app.css`

---

## Phase 5: User Story 3 - Browse from a Source List (Priority: P2)

**Goal**: Display Spotify, AirPlay, and Local source entries on Home and route
only eligible browse entries without switching playback.

**Independent Test**: Mocked healthy/unhealthy health payloads leave all three
entries visible; Spotify and Local navigate only when healthy; AirPlay is
disabled as playback-only; none emits a control request or changes active
playback.

- [ ] T023 [P] [US3] Add failing browser journeys for configured source rows, availability, destinations, disabled AirPlay, and no control calls in `backend/web/tests/now-playing.spec.js`
- [ ] T024 [P] [US3] Add source-entry derivation tests for healthy, unavailable, and playback-only states in `backend/web/tests/playback-helpers.test.js`
- [ ] T025 [US3] Add source-entry availability derivation from existing Spotify/local health values without adding AirPlay health requirements in `backend/web/helpers/playback-helpers.js`
- [ ] T026 [US3] Render accessible Home source rows with destination-only callbacks and disabled AirPlay playback-only treatment in `backend/web/views/home-view.js`
- [ ] T027 [US3] Pass existing health values and `setView` navigation into Home while preserving active playback state in `backend/web/app.js`
- [ ] T028 [US3] Add compact source-row availability and disabled-state styling in `backend/web/app.css`

---

## Phase 6: User Story 4 - Recognize Recent Track Origins (Priority: P2)

**Goal**: Render the merged recent collection with accurate source badges and
source-correct replay behavior while retaining collection states.

**Independent Test**: Mocked repeated Spotify/MPD/AirPlay events display the
newest 30 newest-first with badges; Spotify and Local use their established
routes; AirPlay has no playable control; loading/retry/empty/unavailable remain
reachable.

- [ ] T029 [P] [US4] Add failing browser coverage for recent badge attribution, merged ordering/limit, replay endpoint selection, AirPlay read-only behavior, and collection states in `backend/web/tests/now-playing.spec.js`
- [ ] T030 [P] [US4] Add failing card-rendering tests for source badge labels and replay-disabled cards in `backend/web/tests/shared-view.test.js`
- [ ] T031 [US4] Extend the shared browse-card/collection rendering path to show compact source attribution via the shared `source`-to-label map (`spotify`/`mpd`/`airplay` → Spotify/Local/AirPlay, per `data-model.md`) and prohibit an action when `replay` is null in `backend/web/views/shared.js`
- [ ] T032 [US4] Wire Home recent cards to validated replay actions, preserve retry/error text, and prevent AirPlay replay in `backend/web/views/home-view.js`
- [ ] T033 [US4] Add source-badge and read-only-card styling without changing other browse-card behavior in `backend/web/app.css`

---

## Phase 7: User Story 5 - Start on Home and Find Navigation Consistently (Priority: P3)

**Goal**: Set Home as the initial view and first primary-navigation tab while
preserving the remaining tab order and non-Home playlist access.

**Independent Test**: Startup selects Home, the navigation order is Home, Now
Playing, Library, Search, Local, and Library playlists remain available.

- [ ] T034 [P] [US5] Add startup/navigation-order and Library playlist regression checks in `backend/web/tests/now-playing.spec.js`
- [ ] T035 [US5] Make Home the default state and first `VIEWS` entry while preserving the relative non-Home order in `backend/web/app.js`
- [ ] T036 [US5] Confirm navigation layout accommodates the five ordered entries at kiosk and narrow viewport sizes in `backend/web/app.css`

---

## Phase 8: Polish and Cross-Cutting Verification

**Purpose**: Verify source compatibility, production output, release budgets,
and documented acceptance evidence.

- [ ] T037 [P] Add lifecycle regression coverage proving recent observation leaves generic Hub arbitration and transport capability dispatch source-agnostic in `backend/tests/unit/test_main_lifespan.py`
- [ ] T038 [P] Extend built-asset assertions for startup placeholder removal and Home workflows in `backend/web/tests/build-production.test.js`
- [ ] T039 [P] Extend frozen raw/gzip budget tests for the changed Home interface in `backend/web/tests/verify-release.test.js`
- [ ] T040 Run backend unit/contract tests and Ruff from `backend/` as documented in `specs/009-home-redesign-wake-fix/quickstart.md`
- [ ] T041 Run frontend unit/source browser suites and `npm run verify:release` from `backend/web/`, recording actual raw/gzip output in `specs/009-home-redesign-wake-fix/quickstart.md`
- [ ] T042 Perform and record the manual Raspberry Pi idle-first-touch acceptance check in `specs/009-home-redesign-wake-fix/quickstart.md`

---

## Dependencies and Execution Order

### Phase Dependencies

- Phase 1 has no dependency.
- Phase 2 depends on Phase 1 and blocks US4's merged history rendering.
- US1 and US2 may start after Phase 1; US3 depends on existing health
  connection only; US4 depends on Phase 2; US5 can follow the Home composition
  work from US2/US3.
- Phase 8 follows all desired user stories.

### User Story Dependencies

- **US1 (P1)**: Independent after setup; the mount fix does not require Home
  history.
- **US2 (P1)**: Independent after setup; consumes existing playback state.
- **US3 (P2)**: Independent after setup; consumes existing health state.
- **US4 (P2)**: Depends on Phase 2 aggregate history and replay contract.
- **US5 (P3)**: Depends only on the `app.js` Home view route and preserves
  existing Library behavior.

### Parallel Opportunities

- T001-T003, T004-T008, T018-T019, T023-T024, T029-T030, and
  T037-T039 modify distinct test files and can run in parallel.
- After Phase 2, US1, US2, and US3 can proceed independently. US4 can begin
  immediately after T011-T013 pass.

## Parallel Example: User Story 4

```text
Task: "Add Home recent browser journeys in backend/web/tests/now-playing.spec.js"
Task: "Add source badge shared-view tests in backend/web/tests/shared-view.test.js"
Task: "Add aggregate Home API contract tests in backend/tests/contract/test_home_api.py"
```

## Implementation Strategy

### MVP First

1. Complete setup and the bounded aggregate-history foundation.
2. Complete US1 to remove the user-visible dead placeholder.
3. Complete US2 to establish Home as a trustworthy overview.
4. Demonstrate the cleaned boot and summary against mocked active sources.

### Incremental Delivery

1. Foundation -> normalized safe recent-event contract.
2. US1 -> structural boot-placeholder fix.
3. US2 -> read-only playback summary.
4. US3 -> availability-aware source navigation.
5. US4 -> source-attributed recent/replay interactions.
6. US5 -> default/order confirmation.
7. Polish -> source regression, built assets, budgets, and hardware acceptance.

## Format Validation

All 42 tasks use the required checkbox, sequential ID, optional `[P]`, story
labels for user-story phases, and exact repository file paths.
