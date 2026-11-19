# Tasks: Simplify Media Cards

**Input**: Design documents from `/specs/014-simplify-media-cards/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/media-card-ui.md`, and `quickstart.md`

**Tests**: Tests are required. Write each named test first, observe it fail
before its implementation task, and mock all external I/O.

**Organization**: Tasks are grouped by user story so each increment remains
independently testable.

## Phase 1: Setup

**Purpose**: Establish the required test and constrained production-asset
baseline before behavior changes.

- [ ] T001 Record the pre-change production JavaScript/CSS raw and deterministic gzip measurements and verify the existing release limits through `backend/web/scripts/verify-release.mjs`
- [ ] T002 Run and record the focused backend and frontend checks documented in `specs/014-simplify-media-cards/quickstart.md`

---

## Phase 2: Foundational

**Purpose**: Make the existing media-card behavior and artwork trust boundary
explicit before changing either UI story.

- [ ] T003 Document the collection-card, non-collection compatibility, and approved artwork-path contract in `specs/014-simplify-media-cards/contracts/media-card-ui.md`
- [ ] T004 Verify existing `backend/tests/unit/test_browse.py` coverage already asserts accepted `i.scdn.co` and `mosaic.scdn.co` playlist images and rejected arbitrary/unsafe artwork locations (these assertions and the `mosaic.scdn.co` allowlist entry in `backend/app/artwork.py` already pass pre-change); if any accepted/rejected case is not yet asserted, add the missing failing assertion first, otherwise record the passing baseline as the regression contract and add no redundant test

**Checkpoint**: The card contract and Spotify artwork boundary are protected;
both P1 stories can be implemented test-first.

---

## Phase 3: User Story 1 - Open an Album from Its Cover (Priority: P1)

**Goal**: Make album cards in both library views cover-only, card-wide,
accessible entry points to the existing album detail.

**Independent Test**: In mocked Spotify and Local Library album views,
activate a card by pointer, Enter, and Space; the existing album track list
opens, the accessible name includes album/artist/open semantics, and no visible
copy, play control, or separate Open control remains.

### Tests for User Story 1

- [ ] T005 [US1] Add failing mocked browser coverage for Spotify and Local Library album cover-only rendering, accessible naming, pointer/Enter/Space detail activation, visible focus, unavailable-art operability, and unchanged existing album detail in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 1

- [ ] T006 [US1] Add a library-only album-card rendering variant that reuses `openDetail` through one native button while leaving search, track, and recent card semantics unchanged in `backend/web/views/shared.js`
- [ ] T007 [US1] Make Local Library album cards use the same single card-wide existing detail action without changing Local artist handling in `backend/web/views/library-view.js`
- [ ] T008 [US1] Add the cover-only album-card layout and visible keyboard focus treatment without new assets or budget-expanding decorative elements in `backend/web/app.css`

**Checkpoint**: Album browsing is a single accessible card action in both
libraries, while all existing detail and playback flows remain intact.

---

## Phase 4: User Story 2 - Browse a Playlist with Its Artwork (Priority: P1)

**Goal**: Make playlist cards in both library views cover-and-name,
card-wide, accessible entry points that render standard supplied Spotify
collages and a distinct no-art playlist fallback.

**Independent Test**: In mocked Spotify and Local Library playlist views,
supplied artwork fills the cover area (including `mosaic.scdn.co`), a missing
image uses a distinct non-text playlist fallback, pointer/Enter/Space opens the
existing playlist detail, and the name remains visible without Open or play
controls.

### Tests for User Story 2

- [ ] T009 [US2] Add failing mocked browser coverage for Spotify and Local playlist cover/name rendering, supplied collage artwork, distinct missing-art fallback without literal `No art`, accessible names, pointer/Enter/Space activation, focus visibility, and existing playlist detail in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 2

- [ ] T010 [US2] Add a library-only playlist-card variant that reuses the existing native detail action and retains only the visible playlist name, keeping search and non-collection cards unchanged in `backend/web/views/shared.js`
- [ ] T011 [US2] Make Local Library playlist cards use the single existing open-detail action with visible name and no Local artist behavior change in `backend/web/views/library-view.js`
- [ ] T012 [US2] Add a playlist-specific image fallback and cover/name layout without literal fallback text, new media files, or a new dependency in `backend/web/app.css`

**Checkpoint**: Playlist browsing retains supplied artwork or a recognizable
fallback and opens the unchanged playlist detail through one card action.

---

## Phase 5: User Story 3 - Preserve Other Browse and Playback Flows (Priority: P2)

**Goal**: Protect all card types and application flows outside the simplified
library album and playlist surfaces.

**Independent Test**: Tracks, recents, Local artists, search results, source
health, queue controls, and source-agnostic playback retain their existing DOM
semantics, controls, and actions; unapproved Spotify images remain unavailable.

### Tests for User Story 3

- [ ] T013 [US3] Extend browser regression coverage for unchanged track/recent play and queue controls, Local artist activation/layout, search-result cards, source health, and album/playlist detail playback, plus an explicit assertion that the simplified album/playlist cards issue no additional Spotify/Local playlist detail requests and trigger no new polling beyond the existing browse collection fetch, in `backend/web/tests/now-playing.spec.js`
- [ ] T014 [P] [US3] Extend artwork-path regression coverage to prove standard collage support does not permit unapproved host, credential, fragment, non-HTTPS, or non-image paths, and assert the browse/artwork TTL cache bounds and entry counts are unchanged by playlist-collage handling, in `backend/tests/unit/test_artwork.py`

### Implementation for User Story 3

- [ ] T015 [US3] Refine only the collection-card branching, CSS, or approved artwork normalization required by T013-T014 while preserving existing source identity, health, request counts, search, queue, and transport behavior in `backend/app/artwork.py`, `backend/app/browse.py`, `backend/web/views/shared.js`, `backend/web/views/library-view.js`, and `backend/web/app.css`

**Checkpoint**: The simplified cards coexist with unchanged browse, security,
health, search, and playback behavior.

---

## Phase 6: Polish and Cross-Cutting Verification

**Purpose**: Verify the complete change against production-asset and appliance
constraints.

- [ ] T016 Run focused backend unit and contract checks for browse normalization, artwork approval, and unchanged Spotify payloads in `backend/tests/unit/test_browse.py`, `backend/tests/unit/test_artwork.py`, and `backend/tests/contract/test_spotify_api.py`
- [ ] T017 Run frontend unit, development browser, lint, and formatting checks from `backend/web/package.json`
- [ ] T018 Run generated-asset browser verification, source-map/output validation, deterministic-build validation, and raw/gzip limit checks through `backend/web/scripts/verify-release.mjs`
- [ ] T019 Record final JavaScript/CSS raw and deterministic gzip measurements, negligible memory/CPU expectation, and completed accessibility/acceptance evidence in `specs/014-simplify-media-cards/quickstart.md`

---

## Dependencies and Execution Order

- Phase 1 establishes the release and test baseline.
- Phase 2 documents the rendering/security contract and produces the backend
  artwork regression test before UI work.
- User Story 1 requires T005 to fail before T006-T008; shared rendering
  precedes the Local Library specialization and styling.
- User Story 2 follows the same shared-renderer path and therefore starts
  after T006; T009 must fail before T010-T012.
- User Story 3 follows both P1 stories. T013 and T014 may be developed in
  parallel because they change different test files; both precede T015.
- `backend/tests/unit/test_browse.py` (T004) is the authoritative contract for
  artwork-host allowlist behavior as observed through browse-collection
  normalization (the shape returned to the frontend); `backend/tests/unit/test_artwork.py`
  (T014) is the authoritative contract for the lower-level `spotify_artwork_path`/proxy
  allowlist and cache-bound behavior in isolation. Do not duplicate assertions
  between the two files; each covers a distinct layer of the same trust boundary.
- Phase 6 follows all selected stories. T018 is the final release gate.

## Parallel Opportunities

- T004 and the Phase 1 baseline/test work can proceed independently once the
  baseline is captured, but avoid concurrent changes to generated evidence.
- T014 can proceed in parallel with T013 because it changes
  `backend/tests/unit/test_artwork.py` rather than the shared browser suite.
- T016 and T017 can run in parallel after implementation; T018 must follow
  them because it rebuilds and reruns production browser verification.

## Implementation Strategy

### MVP First

1. Complete Phase 1 and Phase 2.
2. Complete User Story 1 test-first through T008.
3. Run focused browser coverage and demonstrate a Spotify and Local Library
   album card opening the unchanged detail screen.

### Incremental Delivery

1. Deliver User Story 1: cover-only accessible album navigation.
2. Deliver User Story 2: cover-and-name accessible playlist navigation with
   supplied and missing artwork handling.
3. Deliver User Story 3 regression protections and the complete production
   release gate.
