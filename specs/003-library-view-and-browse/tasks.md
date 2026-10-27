# Tasks: Library View and Browse

**Input**: Design documents from `/specs/003-library-view-and-browse/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/frontend-api.md`, and `quickstart.md`

**Tests**: Tests are required by the constitution. Write each listed test so it
fails before the associated implementation task, and mock all external I/O.

**Organization**: Tasks are grouped by user story so each increment remains
independently implementable and testable.

## Phase 1: Setup

**Purpose**: Establish the feature's deterministic test fixtures and retain
the existing no-hardware/no-network test boundary.

- [ ] T001 [P] Add approved, unapproved, and missing-image Spotify browse fixtures to `backend/tests/unit/test_browse.py`
- [ ] T002 [P] Add reusable mocked browse-item payloads and route helpers to `backend/web/tests/now-playing.spec.js`
- [ ] T003 [P] Add deterministic browse query, response-validation, and request-state test cases to `backend/web/tests/client-core.test.js`

---

## Phase 2: Foundational

**Purpose**: Implement shared safety, state, and rendering infrastructure that
all browse user stories require.

**Checkpoint**: These tasks must complete before implementing a story.

- [ ] T004 Make the artwork normalization assertions fail for approved and rejected image URLs in `backend/tests/unit/test_browse.py`
- [ ] T005 Implement same-origin image rewriting through `spotify_artwork_path()` in `backend/app/browse.py`
- [ ] T006 Make pure browse query trimming, safe response parsing, and collection-state transition tests fail in `backend/web/tests/client-core.test.js`
- [ ] T007 Implement pure browse query, response-validation, and bounded request-state helpers in `backend/web/client-core.js`
- [ ] T008 Add contract assertions for proxied browse images and unchanged Spotify endpoint payload shapes in `backend/tests/contract/test_spotify_api.py`
- [ ] T009 Add shared root navigation, generic collection state/card/action render helpers, and safe same-origin browse-image handling in `backend/web/app.js`
- [ ] T010 Add shared navigation, collection/card, fallback-artwork, action, retry, and responsive 48px-focus styles in `backend/web/app.css`

---

## Phase 3: User Story 1 - Browse Home and Return to Playback (Priority: P1)

**Goal**: Deliver Home with independently loaded recent and playlist
collections, direct playback, and durable return to live Now Playing.

**Independent Test**: Open Home from initial Now Playing, verify each Home
collection's loading/populated/empty/unavailable states and scoped Retry,
play an item, then verify current Now Playing controls still consume live
WebSocket state.

- [ ] T011 [US1] Make mocked Home navigation, independent collection states, scoped Retry, and preserved live-playback behavior fail in `backend/web/tests/now-playing.spec.js`
- [ ] T012 [US1] Implement Home collection loading and Retry lifecycle using `/api/spotify/recent` and `/api/spotify/playlists` in `backend/web/app.js`
- [ ] T013 [US1] Implement Home direct-play action, concise failure copy, and successful return to Now Playing in `backend/web/app.js`
- [ ] T014 [US1] Refine Home layout for touch targets, artwork fallback, and 800x480/phone no-overflow behavior in `backend/web/app.css`

---

## Phase 4: User Story 2 - Browse a Music Library (Priority: P2)

**Goal**: Deliver a selectable Playlists/Albums Library with bounded,
independent state handling and direct playback.

**Independent Test**: Open Library, switch tabs, observe each tab's
loading/populated/empty/unavailable state and scoped Retry, and play a
playlist or album without a track-list view.

- [ ] T015 [US2] Make mocked Library tab selection, collection states, direct play, no drill-down, and control accessibility fail in `backend/web/tests/now-playing.spec.js`
- [ ] T016 [US2] Implement Library tab selection, lazy collection fetch, scoped Retry, and direct playlist/album play in `backend/web/app.js`
- [ ] T017 [US2] Add visibly active Library tab and responsive collection styles in `backend/web/app.css`

---

## Phase 5: User Story 3 - Search and Queue Music (Priority: P3)

**Goal**: Deliver explicit physical-keyboard search with grouped results,
direct playback, track queuing, and temporary accessible confirmation.

**Independent Test**: Submit a valid phrase and verify grouped results; edit
without submitting and observe no request; submit whitespace and observe a
prompt/no request; play any kind; queue a track and receive confirmation;
verify no-match and unavailable/retry states.

- [ ] T018 [US3] Make explicit-only search, whitespace suppression, grouped state variants, play/queue requests, failure copy, Retry, and queue confirmation fail in `backend/web/tests/now-playing.spec.js`
- [ ] T019 [US3] Implement Search draft/form submission, trimmed query validation, grouped result lifecycle, and scoped Retry in `backend/web/app.js`
- [ ] T020 [US3] Implement Search play and track-only queue actions with safe failures and temporary accessible confirmation in `backend/web/app.js`
- [ ] T021 [US3] Add Search form, group, action-row, and accessible confirmation styles in `backend/web/app.css`

---

## Phase 6: Polish and Cross-Cutting Validation

**Purpose**: Verify contract stability, accessibility, security boundaries,
performance constraints, and the complete feature workflow.

- [ ] T022 Add Playwright assertions that browse images never issue external requests and absent artwork uses the fallback in `backend/web/tests/now-playing.spec.js`
- [ ] T023 Add Playwright assertions for named 48px navigation/tab/card/action controls, visible focus, no horizontal overflow at 800x480, and that each of Now Playing, Home, Library, and Search is reachable from any other destination in at most two navigation-control selections (SC-001) in `backend/web/tests/now-playing.spec.js`
- [ ] T024 [P] Document the final mocked-I/O and Raspberry Pi validation results in `specs/003-library-view-and-browse/quickstart.md`
- [ ] T025 Run backend checks from `backend/Makefile` and frontend checks from `backend/web/package.json`; resolve failures only in planned files

---

## Dependencies and Execution Order

### Phase Dependencies

- Phase 1 starts immediately and its fixture work can run in parallel.
- Phase 2 depends on the relevant Phase 1 failing tests. T005 follows T004;
  T007 follows T006; T009/T010 depend on the shared test/data decisions.
- US1, US2, and US3 each depend on Phase 2. Implement in priority order to
  preserve the MVP, though a staffed team can work on their isolated test/CSS
  files in parallel after the shared `app.js` changes are coordinated.
- Phase 6 follows all selected stories.

### User Story Dependencies

- **US1 (P1)**: Depends only on Phase 2; MVP.
- **US2 (P2)**: Depends only on Phase 2 and shares generic infrastructure,
  not Home data state.
- **US3 (P3)**: Depends only on Phase 2 and shares generic infrastructure,
  not Home/Library data state.

### Parallel Opportunities

- T001-T003 may run in parallel.
- T004 and T006 may run in parallel because they target separate backend/web
  test suites; T008 can also proceed independently once its fixture exists.
- T014, T017, and T021 affect one CSS file and therefore must be serialized
  despite representing separate stories.
- T022 and T023 both affect `backend/web/tests/now-playing.spec.js` and
  therefore must be serialized; T024 targets a separate file and may run in
  parallel with either. T025 follows all three.

## Implementation Strategy

### MVP First

1. Complete shared artwork, request-state, navigation, and card infrastructure.
2. Complete US1 and its mocked acceptance coverage.
3. Run `backend` and `backend/web` checks; validate Home and Now Playing
   independently before starting later stories.

### Incremental Delivery

1. Foundation plus US1 provides Home browsing and direct playback.
2. Add US2 for saved Library browsing without changing endpoint contracts.
3. Add US3 for explicit Search and Queue behavior.
4. Finish cross-cutting security, accessibility, responsive, and Pi checks.
