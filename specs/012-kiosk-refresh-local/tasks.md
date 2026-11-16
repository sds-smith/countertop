# Tasks: Kiosk Refresh and Local Label

**Input**: Design documents from `/specs/012-kiosk-refresh-local/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/frontend-refresh-and-kiosk.md`, and `quickstart.md`

**Tests**: Required. Write each listed test first, observe it fail, then implement the task that makes it pass. Mock all external I/O; do not use a live Pi, Spotify, MPD, Subsonic, or browser WebSocket server.

## Phase 1: Setup

**Purpose**: Capture the current production artifact measurement and establish the implementation contract before code changes.

- [X] T001 Record the pre-change `npm run verify:release` raw/gzip report and the four-file `dist` inventory in `specs/012-kiosk-refresh-local/quickstart.md`
- [X] T002 Review the release identity, WebSocket envelope, reload-deduplication, and tty switching decisions in `specs/012-kiosk-refresh-local/contracts/frontend-refresh-and-kiosk.md`

---

## Phase 2: Foundational Release Contract

**Purpose**: Establish deterministic release identity creation and strict production validation. This phase blocks the automatic-refresh story.

**⚠️ CRITICAL**: Complete and prove this phase before wiring browser or Hub refresh behavior.

- [X] T003 [P] Add failing deterministic identity, generated-HTML/manifest agreement, mismatch rejection, and byte-identical rebuild coverage in `backend/web/tests/build-production.test.js`
- [X] T004 [P] Add failing production static-asset schema, embedded identity, and canonical-hash rejection coverage in `backend/tests/contract/test_status_and_static_api.py`
- [X] T005 Implement canonical asset hashing, release-ID placeholder injection into the staged `index.html` (meta element added during the build, not in the checked-in source file), replacement with the computed identity, manifest schema v2, and output validation, entirely in `backend/web/scripts/build-production.mjs`
- [X] T006 Update the production manifest schema validation and store the validated current release identity for WebSocket use in `backend/app/main.py`
- [X] T007 Add release-ID determinism and manifest-schema assertions without changing checked-in size policy in `backend/web/tests/verify-release.test.js`

**Checkpoint**: A production build publishes only the canonical asset set; generated HTML, manifest, and backend validation agree on a deterministic release ID.

---

## Phase 3: User Story 1 - Stay Current After a Release (Priority: P1) 🎯 MVP

**Goal**: A stale, valid kiosk client receives one refresh instruction through the existing WebSocket on each connect/reconnect, while a current or invalid client keeps normal playback state without a forced reload.

**Independent Test**: With fake clients and a mocked browser WebSocket, verify stale and rollback identities receive `refresh`, current/invalid identities do not, state delivery survives a refresh-send failure, and one target reload is attempted at most once per browser session.

### Tests for User Story 1

- [X] T008 [P] [US1] Add failing generic-Hub tests for current, stale, rollback, missing/malformed identities and isolated refresh-send failure in `backend/tests/unit/test_hub.py`
- [X] T009 [P] [US1] Add failing `/ws` contract tests for valid release handshakes, invalid input fallback, refresh/state ordering, and backend restart with unchanged identity in `backend/tests/contract/test_websocket_api.py`
- [X] T010 [P] [US1] Extend mock WebSocket support and add failing browser tests for handshake emission, stale/current behavior, refresh failure, and one-reload-per-target/session in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 1

- [X] T011 [US1] Extend source-agnostic message delivery to evaluate valid loaded/current release identities, emit a typed refresh instruction, and preserve independent state delivery in `backend/app/hub.py`
- [X] T012 [US1] Parse and validate the first release handshake, pass connection metadata to the Hub, and retain existing WebSocket disconnect handling in `backend/app/main.py`
- [X] T013 [US1] Read the generated release identity, send the typed handshake on each socket open/reconnect, ignore malformed messages, and enforce session-scoped automatic reload deduplication in `backend/web/hooks/use-playback-connection.js`
- [X] T014 [US1] Run the focused Hub, WebSocket contract, build, and Playwright refresh tests and repair only regressions in `backend/tests/unit/test_hub.py`, `backend/tests/contract/test_websocket_api.py`, `backend/web/tests/build-production.test.js`, and `backend/web/tests/now-playing.spec.js`

**Checkpoint**: Deploy/reconnect behavior is automatic for a stale valid display, silent for a current/invalid display, rollback-safe, and non-disruptive to Now Playing.

---

## Phase 4: User Story 2 - Refresh the Display On Demand (Priority: P1)

**Goal**: A listener can reload from every normal application view without depending on automatic signaling.

**Independent Test**: In browser tests with the refresh signal omitted, `Reload display` is visible on Home, Now Playing, Spotify, and Local and invokes the browser reload API.

### Tests for User Story 2

- [X] T015 [US2] Add failing Playwright coverage that stubs reload and activates the shared manual control from every normal view without a refresh message in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 2

- [X] T016 [US2] Render an accessible persistent `Reload display` control in the application shell and wire it directly to browser reload in `backend/web/app.js`
- [X] T017 [US2] Add compact, touch-target-safe shared reload-control styling without changing navigation layout behavior in `backend/web/app.css`

**Checkpoint**: Manual reload works with no WebSocket delivery and no new application destination.

---

## Phase 5: User Story 3 - Use a Clean, Understandable Kiosk (Priority: P2)

**Goal**: The cursor is hidden across the kiosk surface and every listener-visible local source label is `Local`, while internal `mpd` routing is unchanged.

**Independent Test**: Browser and view tests prove app-shell cursor suppression and `Local` badges for `mpd` playback/recent history; helper and Hub tests retain the `mpd` source ID.

### Tests for User Story 3

- [X] T018 [P] [US3] Add failing unit coverage for listener-facing `mpd` source labels while asserting the source payload remains `mpd` in `backend/web/tests/shared-view.test.js`
- [X] T019 [P] [US3] Add failing Playwright coverage for computed kiosk cursor hiding and the Now Playing `Local` badge in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 3

- [X] T020 [US3] Replace Now Playing's capitalization-only source formatter with the shared listener label mapping while preserving `mpd` data flow in `backend/web/views/now-playing-view.js`
- [X] T021 [US3] Hide the pointer across the complete application shell with CSS only in `backend/web/app.css`
- [X] T022 [US3] Confirm no internal source identifier, arbitration, transport, browse, or recent-history behavior changed in `backend/web/helpers/playback-helpers.js` and `backend/app/hub.py`

**Checkpoint**: The kiosk is cursor-free and consistently says Local without a source-contract or playback regression.

---

## Phase 6: User Story 4 - Reach a Terminal With a Keyboard (Priority: P3)

**Goal**: A maintainer with a physical keyboard can reach a terminal and return to the tty1 kiosk using documented VT switching.

**Independent Test**: A maintainer follows the guide's explicit physical-keyboard prerequisite and `Ctrl`+`Alt`+`F2` / `Ctrl`+`Alt`+`F1` sequence without changing tracked provisioning or runtime files.

- [X] T023 [US4] Add concise physical-keyboard terminal and kiosk-return instructions beside the tty1/Cage startup guidance in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T024 [US4] Verify the guide's tty references match the existing tty1 Cage launch condition and make no touchscreen-only access or provisioning claim in `countertop_streamer_build_guide_option_b_soloist.md`

**Checkpoint**: Terminal access is operational documentation only and remains outside application behavior.

---

## Phase 7: Polish and Cross-Cutting Verification

**Purpose**: Validate production output, quality gates, scope boundaries, and Pi acceptance evidence.

- [X] T025 [P] Verify generated production assets have no source maps, contain only the manifest-declared files, retain the approved raw/gzip limits, and exercise built assets in `backend/web/scripts/verify-release.mjs`
- [X] T026 [P] Run and resolve lint/format regressions through the configured frontend paths in `backend/web/package.json`
- [X] T027 Run the complete frontend unit, browser-production, lint, format, and release gates from `backend/web/package.json`, and record the resulting post-change raw/gzip output in `specs/012-kiosk-refresh-local/quickstart.md` alongside the T001 pre-change baseline to close the before/after comparison required by Constitution Principle V
- [X] T028 Run the complete targeted backend unit/contract suite and confirm search endpoints, source adapters, health, and playback behavior remain unchanged in `backend/tests/unit/test_hub.py` and `backend/tests/contract/test_websocket_api.py`
- [ ] T029 Perform and record the Pi manual acceptance sequence, including first-deploy fallback, stale/current reconnect, manual reload, cursor, Local labels, and physical-keyboard VT switching in `specs/012-kiosk-refresh-local/quickstart.md`
- [X] T030 [US3] Add full-document cursor coverage and suppress the cursor across the complete Chromium document after the Pi exposed an app-shell boundary gap in `backend/web/tests/now-playing.spec.js` and `backend/web/app.css`
- [X] T031 [US4] Enable Cage VT-switch key bindings with `-s` and document tty2 diagnostics after physical-keyboard acceptance failed in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T032 [US3] Document a non-destructive per-user transparent Xcursor theme and Cage 0.3.1 environment after reload was proven to recreate the compositor cursor in `countertop_streamer_build_guide_option_b_soloist.md`

---

## Dependencies and Execution Order

- Phase 1 has no dependencies.
- Phase 2 depends on Phase 1 and blocks US1 because the backend must validate a trustworthy current release ID.
- US1 depends on Phase 2. US2 and US3 may start after Phase 2, but integrate after US1's shared WebSocket/frontend changes to avoid conflicts in `app.js`, `app.css`, and Playwright coverage.
- US4 is independent after Phase 1 because it changes only the guide.
- Phase 7 depends on all selected stories.

### User Story Dependencies

- **US1 (P1)**: Depends on Phase 2; delivers the MVP automatic refresh.
- **US2 (P1)**: Independent of automatic signaling behavior but shares application-shell files with US1/US3.
- **US3 (P2)**: Preserves shared labels and presentation; no backend-source dependency.
- **US4 (P3)**: Documentation-only and independent.

## Parallel Opportunities

- T003 and T004 can be written in parallel; T005 then T006 are sequential implementation.
- T008, T009, and T010 are independent test files and can be written in parallel before T011-T013.
- T018/T019 and US4's T023 can proceed alongside the US1 backend work.
- T025/T026 can run in parallel after implementation; T027/T028 provide final gates.

## Implementation Strategy

### MVP First

1. Complete T001-T007 to establish deterministic, validated release identity.
2. Complete T008-T014 to make stale-client refresh reliable and non-disruptive.
3. Stop and verify the US1 independent test before adding UI polish.

### Incremental Delivery

1. Add US2 manual reload as a safe recovery path.
2. Add US3 cursor and Local presentation improvements without touching source contracts.
3. Add US4 operational documentation.
4. Complete full generated-asset and Pi validation.
