# Tasks: MPD + Standard Subsonic Playback

**Input**: Design documents from `/specs/008-mpd-navidrome-playback/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/ui-rendering.md`, and `quickstart.md`

**Tests**: REQUIRED. Write each listed test first, observe its failure before the corresponding implementation, and mock MPD, HTTP, WebSocket, artwork, and browser I/O.

**Organization**: Tasks are grouped by user story so each slice is independently testable.

**Phase 6 Analyze**: Complete on 2026-11-10 (Claude Sonnet 5). Confidence score: **97% (GO)**. Zero CRITICAL/HIGH findings; four LOW findings remediated directly in this file and in `spec.md` (terminology retitling, FR-013 test strengthening in T013, T036 no-op clarification). See `.specify/memory/context_snapshot.md` Phase 6 section for the full record. Phase 7 (`/speckit.implement`) entry gate is satisfied.

## Phase 1: Setup

**Purpose**: Establish dependencies and test seams without changing runtime behavior.

- [X] T001 Add the pinned `python-mpd2` production dependency and document its Pi justification in `backend/pyproject.toml`
- [X] T002 [P] Add MPD/Subsonic fixture factories that contain no credentials or authenticated URLs in `backend/tests/conftest.py`
- [ ] T003 [P] Add local-library browser route fixtures and reusable assertions in `backend/web/tests/now-playing.spec.js`

---

## Phase 2: Foundational

**Purpose**: Implement the secure backend-only configuration, standard Subsonic client boundary, and application wiring required by all user stories.

**Checkpoint**: No user-story implementation starts until this phase is complete.

- [X] T004 Write failing URL and secret-validation tests for loopback-only MPD, safe Subsonic HTTP, required credentials, and non-secret validation errors in `backend/tests/unit/test_config.py`
- [X] T005 Write failing mocked HTTP tests for fresh salted-token auth per request, standard response parsing, timeout/error sanitization, and no secret logging in `backend/tests/unit/test_subsonic.py`
- [X] T006 Implement validated MPD and Subsonic `Settings` fields using `SecretStr`, hostname resolution, and safe URL policy in `backend/app/config.py`
- [X] T007 Implement the standard-endpoint, per-request token-auth, timeout-bounded `SubsonicClient` with sanitized domain errors in `backend/app/subsonic.py`
- [X] T008 Write failing lifecycle wiring tests for configured `MpdSource`, `SubsonicClient`, `LocalBrowse`, and safe teardown in `backend/tests/unit/test_main_lifespan.py`
- [X] T009 Wire the new configured services into application lifespan and dependency state in `backend/app/main.py`
- [X] T010 Write failing normalized catalog/cache/context validation tests using mocked `SubsonicClient` and MPD selection collaborator in `backend/tests/unit/test_local_browse.py`
- [X] T011 Implement bounded-TTL catalog normalization, validated opaque IDs, safe DTO construction, and playback-context orchestration in `backend/app/local_browse.py`

---

## Phase 3: User Story 1 - Play Local Subsonic Music (Priority: P1) MVP

**Goal**: Select a local track, replace the MPD queue with its required context, and manage MPD through the unchanged generic controls.

**Independent Test**: Mocked Subsonic stream resolution and MPD commands produce a normalized MPD `NowPlaying`; generic control requests invoke the matching MPD operation with no Hub/control source-name conditional.

### Tests for User Story 1

- [X] T012 [P] [US1] Write failing adapter-contract tests for MPD state mapping, capability publication, command forwarding, tag fallback, reconnect, and unavailable state in `backend/tests/unit/sources/test_mpd.py`
- [X] T013 [P] [US1] Write failing local-play API contract tests for one-track and album/playlist queue replacement, safe 422/503 responses, and asserting the response never includes a stream URL or any proxied/streamed audio payload (FR-013: no audio decoding or media proxying in Python) in `backend/tests/contract/test_local_api.py`
- [X] T014 [P] [US1] Extend generic control contract tests to prove MPD works only through advertised capabilities and unchanged source-agnostic dispatch in `backend/tests/contract/test_control_api.py`
- [X] T015 [US1] Replace the MPD placeholder with a reconnecting loopback protocol adapter that publishes MPD-authoritative transport state through `Source` in `backend/app/sources/mpd.py`
- [X] T016 [US1] Add internal MPD queue replacement and selected-index playback collaboration to `backend/app/local_browse.py`
- [X] T017 [US1] Add `POST /api/local/play` validation, source availability checks, and sanitized error mapping in `backend/app/main.py`
- [ ] T018 [US1] Extend playback-state normalization only for the existing generic `NowPlaying` contract in `backend/web/helpers/playback-helpers.js`
- [ ] T019 [US1] Add a failing then passing browser journey for local selection, generic Now Playing controls, and capability-disabled buttons in `backend/web/tests/now-playing.spec.js`

**Checkpoint**: A mocked local track plays on MPD and all generic controls work without changing Hub semantics.

---

## Phase 4: User Story 2 - Browse and Search a Local Music Library (Priority: P2)

**Goal**: Provide local artist/album/song/playlist browse, search, detail, selection, and same-origin artwork flows.

**Independent Test**: Mocked standard Subsonic responses render local categories, search, detail tracks, artwork, and MPD selection without Spotify identifiers or live network I/O.

### Tests for User Story 2

- [ ] T020 [P] [US2] Write failing local browse/search/detail API contract tests for standard endpoint DTOs, validation, pagination, and sanitization in `backend/tests/contract/test_local_api.py`
- [ ] T021 [P] [US2] Write failing artwork proxy tests for local opaque IDs, allowed MIME/size limits, same-origin paths, and safe failures in `backend/tests/unit/test_artwork.py`
- [ ] T022 [P] [US2] Write failing frontend helper tests for local response normalization, source selection, and Spotify-identifier independence in `backend/web/tests/local-browse-helpers.test.js`
- [ ] T023 [P] [US2] Write failing source-asset UI journeys for local navigation, categories, search, detail, selection, and artwork fallback in `backend/web/tests/now-playing.spec.js`
- [ ] T024 [US2] Add catalog, search, collection-detail, and safe local-artwork FastAPI routes using the documented contract in `backend/app/main.py`
- [ ] T025 [US2] Extend the artwork service with bounded authenticated Subsonic cover-art retrieval and no raw upstream error leakage in `backend/app/artwork.py`
- [ ] T026 [US2] Add provider-neutral local browse normalization helpers without refactoring Spotify behavior in `backend/web/helpers/local-browse-helpers.js`
- [ ] T027 [US2] Add local browse/search/detail state, request retry, and local-play actions in `backend/web/hooks/use-local-browse.js`
- [ ] T028 [US2] Add Local navigation and source-selectable browse routing while retaining Spotify routes in `backend/web/app.js`
- [ ] T029 [US2] Render Local Library categories, search groups, collection tracks, unavailable/retry, and same-origin art placeholders in `backend/web/views/library-view.js`
- [ ] T030 [US2] Render local search results and standalone playback selection in `backend/web/views/search-view.js`
- [ ] T031 [US2] Render local album/playlist detail context and selected-track playback in `backend/web/views/collection-detail-view.js`
- [ ] T032 [US2] Add compact touch-safe Local source/category styling without new runtime dependencies in `backend/web/app.css`

**Checkpoint**: The mocked local catalog is independently browsable/searchable and starts MPD playback, with all browser artwork same-origin.

---

## Phase 5: User Story 3 - Continue Using Other Playback Sources (Priority: P3)

**Goal**: Protect Spotify/AirPlay journeys and verify state-based source arbitration remains generic with MPD added.

**Independent Test**: Mocked Spotify, AirPlay, and MPD playing transitions preserve the expected active source and generic controls without source-specific Hub/UI logic.

### Tests for User Story 3

- [ ] T033 [P] [US3] Write failing mixed-source arbitration and prior-source pause regression tests that include MPD in `backend/tests/unit/test_hub.py`
- [ ] T034 [P] [US3] Write failing Spotify/AirPlay lifecycle and control regression tests with configured MPD present in `backend/tests/unit/test_main_lifespan.py`
- [ ] T035 [P] [US3] Add browser regression coverage that switches Local, Spotify, and AirPlay playback state without transport UI identity branches in `backend/web/tests/now-playing.spec.js`
- [ ] T036 [US3] Keep Hub arbitration source-agnostic and make only additive source-registry corrections required by the new regression tests in `backend/app/hub.py`; `hub.py` is already fully generic, so this task may legitimately be a no-op if T033/T034 pass unmodified — do not introduce source-identity branching to force a change
- [ ] T037 [US3] Preserve existing Spotify/AirPlay initialization and generic health/control behavior while integrating MPD dependencies in `backend/app/main.py`
- [ ] T038 [US3] Preserve source-agnostic control rendering while exposing the added Local browse navigation in `backend/web/app.js`

**Checkpoint**: Spotify and AirPlay behavior remain intact and MPD activates through the established source-state rule.

---

## Phase 6: User Story 4 - Understand Service Failures Safely (Priority: P4)

**Goal**: Render recoverable MPD/local failures without secrets and keep unrelated journeys operational.

**Independent Test**: Mocked disconnects, malformed Subsonic responses, and artwork failure display health/UI fallbacks, recover after retry, and reveal no secret/authenticated URL in logs or browser-visible data.

### Tests for User Story 4

- [ ] T039 [P] [US4] Write failing MPD startup/disconnect/reconnect and failed-command availability tests in `backend/tests/unit/sources/test_mpd.py`
- [ ] T040 [P] [US4] Write failing malformed response, server failure, recovery, and no-secret error/log tests in `backend/tests/unit/test_subsonic.py`
- [ ] T041 [P] [US4] Write failing health and local endpoint unavailable/recovery contract tests in `backend/tests/contract/test_status_and_static_api.py`
- [ ] T042 [P] [US4] Write failing browser unavailable/retry/recovery and artwork-placeholder journeys in `backend/web/tests/now-playing.spec.js`
- [ ] T043 [US4] Track sanitized MPD and local-library dependency health and reconnection state in `backend/app/sources/mpd.py`
- [ ] T044 [US4] Return structured sanitized dependency health and 503 failures without upstream payloads in `backend/app/main.py`
- [ ] T045 [US4] Surface local availability in the shared playback health connection without coupling generic transports to a source name in `backend/web/hooks/use-playback-connection.js`
- [ ] T046 [US4] Render accessible local unavailable/retry states that leave Spotify/AirPlay navigation usable in `backend/web/views/library-view.js`

**Checkpoint**: Optional local dependencies fail and recover safely without affecting existing sources or exposing credentials.

---

## Phase 7: Polish and Cross-Cutting Verification

**Purpose**: Verify quality, security, production output, and documented flows after all user stories are complete.

- [ ] T047 [P] Add regression assertions that source maps are absent and local journeys run from built assets in `backend/web/tests/build-production.test.js`
- [ ] T048 [P] Extend release-size tests to enforce the frozen JavaScript/CSS raw and deterministic gzip limits after local UI changes in `backend/web/tests/verify-release.test.js`
- [ ] T049 [P] Add fixture/log scans proving no Subsonic password, salt, token, authenticated URL, or raw upstream body reaches tests or browser DTOs in `backend/tests/contract/test_local_api.py`
- [ ] T050 Run backend unit/contract suite, ruff, frontend unit/source-asset E2E, and `npm run verify:release` from `backend/` and `backend/web/` per `specs/008-mpd-navidrome-playback/quickstart.md`
- [ ] T051 Record verified production raw/gzip output sizes and acceptance outcomes in `specs/008-mpd-navidrome-playback/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- Phase 1 has no dependency.
- Phase 2 depends on Phase 1 and blocks all stories.
- US1 depends on Phase 2 and is the MVP.
- US2 depends on Phase 2 and consumes US1's local-play API to complete a UI selection journey.
- US3 depends on the MPD source from US1 and can proceed in parallel with late US2 UI work.
- US4 depends on foundational health/client boundaries and should follow US1/US2 so it covers real paths.
- Phase 7 follows all desired stories.

### User Story Dependencies

- **US1 (P1)**: Foundation only; independently validates local MPD playback and generic transport.
- **US2 (P2)**: Foundation plus `POST /api/local/play` from US1; independently validates discovery-to-playback.
- **US3 (P3)**: US1 MPD adapter; independently validates regressions across all source states.
- **US4 (P4)**: Foundation plus source/catalog routes; independently validates safe availability/recovery.

### Parallel Opportunities

- T002-T003, T004-T005, T012-T014, T020-T023, T033-T035, T039-T042, and T047-T049 touch independent test files and may run in parallel.
- After Phase 2, US1 backend adapter work and US2 frontend test preparation may proceed in parallel; do not implement US2 local playback calls before T017.

## Parallel Example: User Story 2

```text
Task: "Write local API contract tests in backend/tests/contract/test_local_api.py"
Task: "Write local artwork tests in backend/tests/unit/test_artwork.py"
Task: "Write local helper tests in backend/web/tests/local-browse-helpers.test.js"
Task: "Write local browser journeys in backend/web/tests/now-playing.spec.js"
```

## Implementation Strategy

### MVP First

1. Complete setup and the secure Subsonic/MPD foundation.
2. Complete US1 with its tests first.
3. Validate mocked one-track/context queue replacement, MPD state, and generic controls.
4. Stop for an MVP demonstration before adding the browse UI.

### Incremental Delivery

1. Foundation -> secure clients/configuration and seams.
2. US1 -> local MPD playback.
3. US2 -> library/search/discovery UI.
4. US3 -> existing source compatibility.
5. US4 -> safe degradation/recovery.
6. Polish -> built assets and frozen release-size verification.

## Format Validation

All 51 tasks use the required checkbox, sequential ID, optional `[P]`, required user-story labels in story phases, and exact file paths.
