# Tasks: Playlist and Album Track Drill-Down

**Input**: Design documents from
`/specs/004-playlist-album-track-drilldown/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/frontend-api.md`, and `quickstart.md`

**Tests**: Required. The constitution and FR-012 require test-first,
mock-only coverage for every behavior below. Write and observe each focused
test fail before implementing its matching task.

**Organization**: Tasks are grouped by user story. The feature extends the
existing FastAPI backend and static Preact frontend; no new project or runtime
dependency is required.

## Phase 1: Setup

**Purpose**: Establish the feature's executable verification baseline without
changing runtime behavior.

- [X] T001 Verify and record the focused pytest and web test commands from `specs/004-playlist-album-track-drilldown/quickstart.md` before writing feature code.

---

## Phase 2: Foundational

**Purpose**: Prepare shared, mock-only fixtures and safe pure-function seams
that all drill-down stories need.

- [X] T002 [P] Extend fake Spotipy response fixtures for playlist and album detail calls in `backend/tests/unit/test_browse.py`.
- [X] T003 [P] Extend the API test `BrowseClient` fake without external I/O in `backend/tests/contract/test_spotify_api.py`.
- [X] T004 [P] Extend route/WebSocket mock response selection for collection-page requests in `backend/web/tests/now-playing.spec.js`.

**Checkpoint**: All foundations are local mocks only; no user-story runtime
code is implemented before its focused tests fail.

---

## Phase 3: User Story 1 - Open and Play a Collection Track (Priority: P1) MVP

**Goal**: Open a playlist or album from Home, Library, or Search; inspect its
initial page; and select a playable row to start the containing collection at
its immutable ordinal while direct card Play remains unchanged.

**Independent Test**: With mocks, open album and playlist cards in all three
origins, see their title/artwork and first text-only rows, select a playable
row, and assert the contextual collection URI plus ordinal reaches the mocked
Soloist command; direct card Play still calls the current URI-only contract.

### Tests for User Story 1 - write and observe failure first

- [X] T005 [P] [US1] Add failing normalization tests for first collection pages, safe artwork paths, metadata fallbacks, and unavailable ordinal retention in `backend/tests/unit/test_browse.py`.
- [X] T006 [P] [US1] Add failing API contract tests for `GET /api/spotify/collections/{kind}/{id}` and URI-only versus contextual `POST /api/spotify/play` validation in `backend/tests/contract/test_spotify_api.py`.
- [X] T007 [P] [US1] Add a failing contextual-play command test with `context_uri` and `offset` fields in `backend/tests/unit/sources/test_soloist.py`.
- [X] T008 [P] [US1] Add failing detail-page, entry, and same-origin artwork normalizer/state tests in `backend/web/tests/client-core.test.js`.
- [X] T009 [P] [US1] Add failing mocked Playwright flows for Open controls and playable/unavailable track selection from Home, Library, and Search, asserting the Open-to-contextual-playback flow completes within three listener interactions (SC-001), that drill-down track rows render with no Queue action (FR-006), and that Search's existing per-track Queue button and behavior are unaffected, in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 1

- [X] T010 [US1] Add validated collection URI parsing, first-page metadata/entry normalization, 25-entry page retrieval, and same-origin collection artwork conversion in `backend/app/browse.py`.
- [X] T011 [US1] Add the collection-page route, page error mapping, and optional non-negative album/playlist playback offset validation in `backend/app/main.py`.
- [X] T012 [US1] Add the loopback Soloist contextual-play method that activates then sends the collection URI and ordinal without changing generic `Source` transport capabilities in `backend/app/sources/soloist.py`.
- [X] T013 [US1] Add safe collection-detail-page normalizers and initial drill-down state transitions, named distinctly from the existing generic `beginCollectionRequest`/`completeCollectionRequest`/`failCollectionRequest` browse-list helpers (e.g. `beginDetailRequest`/`completeDetailRequest`/`failDetailRequest` operating on a `DrillDownState` shape) so the two "collection" concepts are never conflated, in `backend/web/client-core.js`.
- [X] T014 [US1] Add card Open affordances, origin capture, initial detail loading, title/artwork fallback, text-only track rows with no Queue action (FR-006), disabled unavailable rows, and contextual playback error retention in `backend/web/app.js`.
- [X] T015 [US1] Add 48px touch-safe Open, Back, collection-header, and track-row styles without per-track artwork in `backend/web/app.css`.

**Checkpoint**: User Story 1 works independently with cards retaining direct
Play, and all T005-T009 tests pass using mocks only.

---

## Phase 4: User Story 2 - Browse a Bounded Track List (Priority: P2)

**Goal**: Append fixed-size track pages exactly once with Load more, retain
loaded rows on a later-page failure, and provide a listener-controlled retry.

**Independent Test**: A mocked collection with more than 25 entries appends
one ordered second page after Load more, hides the action on its final page,
and preserves the initial page plus inline Retry when the second request fails.

### Tests for User Story 2 - write and observe failure first

- [X] T016 [P] [US2] Add failing pagination, `next_offset`, 60-second page-cache key/TTL, and 256-entry LRU-bound tests in `backend/tests/unit/test_browse.py`.
- [X] T017 [P] [US2] Add failing contract tests for default/explicit offsets, 25-entry limits, final-page null offset, invalid offsets, and generic later-page failures in `backend/tests/contract/test_spotify_api.py`.
- [X] T018 [P] [US2] Add failing append, duplicate-pending-request, later-page-error, and retry reducer tests in `backend/web/tests/client-core.test.js`.
- [X] T019 [P] [US2] Add failing mocked Playwright Load more, final-page, later-page retry, and no-duplicate-row flows in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 2

- [X] T020 [US2] Add offset-aware playlist/album page fetching with distinct metadata/page cache keys, 60-second page TTL, and `next_offset` calculation in `backend/app/browse.py`.
- [X] T021 [US2] Complete bounded page response validation and offset forwarding in `backend/app/main.py`.
- [X] T022 [US2] Add immutable append, in-flight request guard, later-page error, and retry state helpers in `backend/web/client-core.js`.
- [X] T023 [US2] Wire Load more and Retry to the next saved offset, preserving rendered rows and preventing concurrent requests in `backend/web/app.js`.
- [X] T024 [US2] Add responsive Load more and inline retry/error layout in `backend/web/app.css`.

**Checkpoint**: User Stories 1 and 2 both pass their focused mock-only tests;
the UI renders only fetched 25-entry pages and has no infinite scroll.

---

## Phase 5: User Story 3 - Return and Recover Gracefully (Priority: P3)

**Goal**: Return to each originating browse view without losing its data,
filters/query, or scroll position, and make loading, empty, unavailable, and
artwork fallback states explicit.

**Independent Test**: From Home, both Library tabs, and Search, scroll/open/
Back restores the same existing screen state and scroll position; mocked first
page loading, empty, unavailable, and artwork failure each show their defined
state without leaking provider detail.

### Tests for User Story 3 - write and observe failure first

- [X] T025 [P] [US3] Add failing client state tests that distinguish empty from all-unavailable entries and clear one visit's detail state on Back in `backend/web/tests/client-core.test.js`.
- [X] T026 [P] [US3] Add failing Playwright flows for preserved Home/Library/Search state and scroll, loading/empty/unavailable detail panels, Back, and collection artwork fallback in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 3

- [X] T027 [US3] Add explicit first-page loading, empty, unavailable, and Back-reset state transitions in `backend/web/client-core.js`.
- [X] T028 [US3] Capture origin view/scroll before Open, restore it after Back, discard visit-only pages, and render safe recovery panels in `backend/web/app.js`.
- [X] T029 [US3] Add resilient detail-state and artwork-fallback styling that preserves touch targets and avoids horizontal overflow in `backend/web/app.css`.

**Checkpoint**: All three user stories are independently testable with no live
Spotify, Soloist, artwork, or device I/O.

---

## Phase 6: Polish and Cross-Cutting Verification

**Purpose**: Validate the full behavior, source boundaries, resource limits,
and documentation before merge.

- [X] T030 [P] Run the full Python suite, Ruff lint, and Ruff format check from `backend/pyproject.toml`.
- [X] T031 [P] Run `npm run check` for unit, Playwright, ESLint, and Prettier verification in `backend/web/package.json`.
- [X] T032 Verify all response artwork remains same-origin, errors contain no upstream detail, `/api/control`, `Source`, `Hub`, and live Now Playing behavior are unchanged, and the existing `POST /api/spotify/queue` route and Search per-track Queue behavior are unaffected (FR-006) in `backend/app/main.py`.
- [ ] T033 Perform the documented Pi 3B+ 800x480/portrait and `free -m`/`pw-top` manual acceptance checks in `specs/004-playlist-album-track-drilldown/quickstart.md`.

## Dependencies and Execution Order

- Phase 1 starts immediately; Phase 2 mock fixture work completes before
  story test authoring.
- T005-T009 must fail before T010-T015. User Story 1 is the MVP and must
  pass before User Story 2 changes shared page state.
- T016-T019 must fail before T020-T024. User Story 2 extends the already
  working initial-page contract.
- T025-T026 must fail before T027-T029. User Story 3 relies on the completed
  Open/detail state from User Story 1.
- T030-T033 run only after the desired story phases are complete.

## Parallel Opportunities

- T002-T004 are independent test-fixture edits.
- Within each story, its listed test tasks marked `[P]` may be authored in
  parallel because they target separate test files.
- T030 and T031 may run in parallel after all implementation work.
- Do not parallelize tasks that edit the same runtime module (`browse.py`,
  `main.py`, `client-core.js`, `app.js`, or `app.css`) until the preceding
  dependent task is integrated.

## Parallel Example: User Story 1

```text
Task: "T005 collection-page normalization tests in backend/tests/unit/test_browse.py"
Task: "T006 HTTP contract tests in backend/tests/contract/test_spotify_api.py"
Task: "T007 contextual Soloist test in backend/tests/unit/sources/test_soloist.py"
Task: "T008 frontend helper tests in backend/web/tests/client-core.test.js"
Task: "T009 mocked browser flow tests in backend/web/tests/now-playing.spec.js"
```

## Implementation Strategy

### MVP First

1. Complete T001-T004.
2. Complete T005-T015 and run only the focused US1 tests.
3. Demonstrate direct Play remains unchanged and contextual Play begins a
   selected collection position.

### Incremental Delivery

1. Add US1's open/first-page/contextual-play path.
2. Add US2's bounded Load more and recoverable later-page failure behavior.
3. Add US3's Back, scroll restoration, and complete recovery states.
4. Run T030-T033 before review.

All 33 tasks use the required checkbox, sequential ID, optional parallel
marker, story label for story work, and exact file path format.
