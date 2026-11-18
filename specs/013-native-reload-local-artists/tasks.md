# Tasks: Native Reload Icon and Local Artist Albums

**Input**: Design documents from `/specs/013-native-reload-local-artists/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/local-artist-albums.md`, and `quickstart.md`

**Tests**: Tests are required. Write each named test first, observe it fail
before its implementation task, and mock external I/O.

**Organization**: Tasks are grouped by user story so each increment remains
independently testable.

## Phase 1: Setup

**Purpose**: Establish the bounded release and test baseline without changing
application behavior.

- [ ] T001 Run and record the existing production asset size report and deterministic-build release baseline using `backend/web/scripts/verify-release.mjs`
- [ ] T002 Verify the focused backend and frontend test commands documented in `specs/013-native-reload-local-artists/quickstart.md` before adding feature tests

---

## Phase 2: Foundational

**Purpose**: Extend the existing Local Library contract surface that blocks the
artist-albums user flow.

- [ ] T003 Add the artist-albums HTTP contract shape and failure expectations to `specs/013-native-reload-local-artists/contracts/local-artist-albums.md`

**Checkpoint**: Contract is explicit; User Story 1 can begin test-first.

---

## Phase 3: User Story 1 - Browse a Local Artist's Albums (Priority: P1)

**Goal**: Local artist cards open only that artist's albums; albums retain the
existing detail and playback flow, and Back returns to the Artists tab.

**Independent Test**: With mocked local responses, activate an artist through
pointer/touch and keyboard, see only its albums, open an album's existing
detail, and return to Local Library Artists. Empty and unavailable results
remain navigable.

### Tests for User Story 1

- [ ] T004 [P] [US1] Add failing `artist_albums` (wrapping the Subsonic `getArtist` endpoint) normalization, opaque-ID validation, cache-key, empty-result, and no-upstream-URL tests in `backend/tests/unit/test_local_browse.py`
- [ ] T005 [P] [US1] Add failing API route tests for valid, invalid, and sanitized unavailable artist-album responses in `backend/tests/contract/test_local_api.py`
- [ ] T006 [US1] Add failing mocked browser coverage for pointer/touch and keyboard artist-card activation, filtered albums, album detail/playback, Artists-tab back navigation, empty state, and unavailable state in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 1

- [ ] T007 [US1] Implement `LocalBrowse.artist_albums(artist_id)`: a cached and normalized album lookup with opaque artist-ID validation, backed by the Subsonic `getArtist` endpoint, in `backend/app/local_browse.py`
- [ ] T008 [US1] Expose `GET /api/local/artists/{artist_id}/albums` through the existing local error-sanitization path in `backend/app/main.py`
- [ ] T009 [US1] Add selected-artist album state, same-origin fetch, loading/empty/unavailable transitions, and Artists-tab back action in `backend/web/hooks/use-local-browse.js`
- [ ] T010 [US1] Make only existing Local artist cards keyboard and pointer activatable, render the artist-albums screen using existing album-card/Open behavior, and preserve album/playlist card behavior in `backend/web/views/library-view.js`
- [ ] T011 [US1] Adjust the existing local-card responsive layout only as needed to retain usable artist-card activation without adding an artist-card visual control in `backend/web/app.css`

**Checkpoint**: Artist browsing is independently usable and routes album detail
and playback through the unchanged local collection flow.

---

## Phase 4: User Story 2 - Use a Kiosk-Appropriate Reload Control (Priority: P1)

**Goal**: Show the existing reload action only above the established phone
breakpoint as an accessible icon-only native button.

**Independent Test**: At a kiosk viewport the icon-only button is visible,
named `Reload display`, and reloads; at a 600px-or-smaller viewport it is not
visible.

### Tests for User Story 2

- [ ] T012 [US2] Replace the existing always-visible reload assertion with failing kiosk and phone viewport, accessible-name, icon-only, and activation coverage in `backend/web/tests/now-playing.spec.js`. Visibility is driven entirely by the CSS `max-width: 600px` media query (see research.md), so static kiosk- and phone-sized viewport checks are sufficient; a live-resize-crossing assertion is intentionally out of scope.

### Implementation for User Story 2

- [ ] T013 [US2] Retain the existing `location.reload()` handler while giving the reload button an accessible name and icon-only content in `backend/web/app.js`
- [ ] T014 [US2] Scope `.reload-display-control` to the established 600px breakpoint and size the icon-only control accessibly in `backend/web/app.css`

**Checkpoint**: The same generated app serves both display sizes without a
mobile route, display signal, dependency, or downloaded icon asset.

---

## Phase 5: User Story 3 - Preserve Existing Browse and Playback Behavior (Priority: P2)

**Goal**: Protect existing Local album/playlist, Spotify, health, and playback
flows while adding only Local artist browsing and reload presentation changes.

**Independent Test**: Existing Local album playback and Spotify browse tests
pass unchanged; the feature tests confirm no Spotify request or source-specific
transport path is introduced.

### Tests for User Story 3

- [ ] T015 [US3] Extend regression assertions for unchanged Local album/playlist context playback, Spotify browse isolation, health availability, and no Spotify identifier in Local requests in `backend/web/tests/now-playing.spec.js`
- [ ] T016 [US3] Add backend regression assertions that artist-album failures preserve the existing sanitized Local Library error contract in `backend/tests/contract/test_local_api.py`

### Implementation for User Story 3

- [ ] T017 [US3] Refine only the feature code needed to satisfy the new regression assertions while preserving existing source identity, search, health, and transport behavior in `backend/app/local_browse.py`, `backend/app/main.py`, and `backend/web/hooks/use-local-browse.js`

**Checkpoint**: New artist browsing coexists with unchanged browse, health, and
playback flows.

---

## Phase 6: Polish and Cross-Cutting Verification

**Purpose**: Validate the completed change against production constraints and
the documented acceptance flow.

- [ ] T018 Run focused mocked backend verification in `backend/tests/unit/test_local_browse.py` and `backend/tests/contract/test_local_api.py`
- [ ] T019 Run frontend unit, development browser, lint, and formatting checks from `backend/web/package.json`
- [ ] T020 Run generated-asset browser verification, source-map/output validation, deterministic-build validation, and raw/gzip budget checks through `backend/web/scripts/verify-release.mjs`
- [ ] T021 Record final JavaScript/CSS raw and deterministic gzip measurements, negligible memory/CPU expectation, and the completed acceptance evidence in `specs/013-native-reload-local-artists/quickstart.md`

---

## Dependencies and Execution Order

- Phase 1 establishes the current test/release baseline.
- Phase 2 records the shared API contract before User Story 1 code.
- User Story 1 requires T004-T006 to fail before T007-T011; T007 precedes T008,
  T009 precedes T010, and T011 follows the completed view behavior.
- User Story 2 is functionally independent of User Story 1 but shares
  `backend/web/tests/now-playing.spec.js`; complete T006 before T012 to avoid
  concurrent edits to that file. T013 and T014 may proceed after T012.
- User Story 3 is regression work after the P1 code paths exist; T015-T016
  precede T017.
- Phase 6 follows all selected user stories. T020 is the final release gate.

## Parallel Opportunities

- T004 and T005 modify different backend test files and can run in parallel.
- After their tests fail, backend service/API work (T007-T008) can proceed in
  parallel with the independently scoped reload implementation (T012-T014),
  except for the shared Playwright test file sequencing above.
- T015 and T016 can run in parallel because they modify different test files.
- T018 and T019 can run in parallel after implementation; T020 must follow
  them because it rebuilds and reruns production browser verification.

## Implementation Strategy

### MVP First

1. Complete Phase 1 and Phase 2.
2. Complete User Story 1 test-first through T011.
3. Run its focused backend and browser tests, then demonstrate artist-to-album
   detail and return navigation.

### Incremental Delivery

1. Deliver User Story 1: usable Local artist album browsing.
2. Deliver User Story 2: kiosk-only accessible reload presentation.
3. Deliver User Story 3 regression protections and the complete release gate.
