# Tasks: Now Playing Touch UI

**Input**: Design documents from `/specs/002-now-playing-touch-ui/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/frontend-api.md`, and `quickstart.md`

**Tests**: Required by the feature specification and Constitution Principle I.
Write each listed test first, observe it fail, then implement only enough to
pass. All browser I/O is mocked; no automated task may use a Pi, Soloist,
Spotify, credentials, or live external service.

**Organization**: Tasks are grouped by user story so each increment is
independently testable.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish deterministic frontend tooling without adding a runtime
build pipeline.

- [X] T001 Create the frontend development manifest, Node 20+ scripts, and package lock in `backend/web/package.json` and `backend/web/package-lock.json`.
- [X] T002 [P] Configure dev-only ESLint and Prettier checks for browser JavaScript in `backend/web/eslint.config.js` and `backend/web/.prettierrc.json`.
- [X] T003 [P] Add a Playwright configuration that starts a local static server and runs headless Chromium in `backend/web/playwright.config.js`.
- [X] T004 Add a reproducible local Preact vendoring script to `backend/web/package.json` that copies production ESM modules into `backend/web/vendor/` without a CDN or bundler.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Define shared client rules and static asset delivery that every
story uses.

**⚠️ CRITICAL**: Complete this phase before user-story implementation.

- [X] T005 Write failing pure-state tests for normalized capabilities, clamped progress, reconnect delays, idle transitions, seek release, and volume throttling in `backend/web/tests/client-core.test.js`.
- [X] T006 Implement the tested source-agnostic client state, time, reconnect, idle, seek, and volume helpers in `backend/web/client-core.js`.
- [X] T007 Write a failing static-asset contract assertion for `/assets/app.css` while preserving the landing-page assertion in `backend/tests/contract/test_status_and_static_api.py`.
- [X] T008 Mount `backend/web` read-only as same-origin `/assets` in `backend/app/main.py` so CSS, modules, and local Preact assets load without affecting API, art, or WebSocket routes.
- [X] T009 Add the accessible document shell and same-origin stylesheet/module references in `backend/web/index.html`.
- [X] T010 Create the shared responsive token, focus, target-size, placeholder, and low-cost transition rules in `backend/web/app.css`.
- [X] T011 Generate and commit only the runtime Preact ESM files required by the page in `backend/web/vendor/preact.module.js` and `backend/web/vendor/hooks.module.js`.

**Checkpoint**: The backend serves the frontend's locally vendored assets, and
pure behavioral rules pass their isolated tests.

---

## Phase 3: User Story 1 - View Current Playback (Priority: P1) 🎯 MVP

**Goal**: Render authoritative live state with safe metadata, artwork, progress,
and source presentation.

**Independent Test**: With a mocked initial state and state change, the page
shows metadata, source badge, fallback artwork, elapsed/total time, and clamped
interpolated progress without reload.

### Tests for User Story 1

- [X] T012 [P] [US1] Write failing Playwright tests for initial WebSocket render (asserting it completes within the 3-second SC-001 budget), authoritative state replacement within the 1-second SC-002 budget, state replacement while a prior control request is still in flight, progress interpolation, missing metadata, and artwork fallback in `backend/web/tests/now-playing.spec.js`.
- [X] T013 [P] [US1] Extend pure helper tests for unknown/zero duration and frozen progress behavior in `backend/web/tests/client-core.test.js`.

### Implementation for User Story 1

- [X] T014 [US1] Build the Preact state subscription and protocol-safe WebSocket message handling in `backend/web/app.js` using `client-core.js` helpers.
- [X] T015 [US1] Render Now Playing metadata, display-only source label, fixed-size lazy artwork, placeholder, elapsed/total time, and progress UI in `backend/web/app.js`.
- [X] T016 [US1] Style the 800x480-first Now Playing artwork, metadata, progress, loading, and unavailable layouts with phone-responsive fallback in `backend/web/app.css`.

**Checkpoint**: User Story 1 renders a current or safe empty playback state and
updates from mocked live messages independently.

---

## Phase 4: User Story 2 - Control Supported Playback (Priority: P1)

**Goal**: Offer large, accessible controls only when the normalized capability
map permits them.

**Independent Test**: Given all capability flags, each control sends its
contract command; with each flag false or a disconnected client, no request is
sent. AirPlay lacking transport displays only the explanatory hint.

### Tests for User Story 2

- [X] T017 [P] [US2] Write failing Playwright tests for play/pause/previous/next URLs, capability-disabled controls, disconnected controls, a rejected control request (`409`/`422`/network failure) leaving the display on the next authoritative state without surfacing the raw error, AirPlay hint, and named 48px focusable controls in `backend/web/tests/now-playing.spec.js`.
- [X] T018 [P] [US2] Write failing pure tests for capability gating, one seek request on release, and five-per-second volume throttling plus final release in `backend/web/tests/client-core.test.js`.

### Implementation for User Story 2

- [X] T019 [US2] Render semantic previous, play/pause, next, seek, and volume controls from `can.*` data only in `backend/web/app.js`.
- [X] T020 [US2] Implement the shared same-origin POST command helper and connect it to capability-gated transport, seek-preview/release, and bounded volume behavior in `backend/web/app.js`. The helper MUST treat `409`, `422`, and network failures as non-fatal (FR-011): never surface the raw backend error and defer to the next authoritative state.
- [X] T021 [US2] Render the presentation-only AirPlay remote-control hint without source-specific control logic in `backend/web/app.js`.
- [X] T022 [US2] Apply 48px minimum touch targets, visible keyboard focus, AA token contrast, and responsive control layout in `backend/web/app.css`.

**Checkpoint**: User Stories 1 and 2 work with a mocked controllable source,
while unavailable capabilities cannot dispatch requests.

---

## Phase 5: User Story 3 - Recover From Service Interruptions (Priority: P2)

**Goal**: Make degraded Spotify state and dropped live connections visible and
recover automatically.

**Independent Test**: Mock unavailable/recovered health responses and a closed
then reconnected WebSocket; the banner and reconnecting overlay reflect each
state and controls stay disabled until authoritative state returns.

### Tests for User Story 3

- [X] T023 [P] [US3] Write failing Playwright tests for startup/15-second health checks, unavailable-banner recovery, reconnect overlay, frozen controls, immediate retry, capped backoff, and recovery within ten seconds in `backend/web/tests/now-playing.spec.js`.
- [X] T024 [P] [US3] Add failing pure reconnect sequence and disconnected-progress tests in `backend/web/tests/client-core.test.js`.

### Implementation for User Story 3

- [X] T025 [US3] Implement same-origin initial and 15-second health polling with safe availability state in `backend/web/app.js`.
- [X] T026 [US3] Implement immediate then capped-exponential WebSocket reconnection, frozen last-known state, overlay, and control lockout in `backend/web/app.js`.
- [X] T027 [US3] Style the non-secret Spotify-unavailable banner and reconnecting overlay in `backend/web/app.css`.

**Checkpoint**: User Stories 1–3 recover from all mocked health and live-state
interruptions without page reload or backend-specific error leakage.

---

## Phase 6: User Story 4 - Use an Idle, Touch-Friendly Display (Priority: P2)

**Goal**: Make the same page phone-usable and dim safely after five inactive
non-playing minutes.

**Independent Test**: At countertop and phone viewports, no horizontal scroll
occurs; simulated five-minute non-playing inactivity dims the page, and the
first interaction wakes it without emitting a command.

### Tests for User Story 4

- [X] T028 [P] [US4] Write failing Playwright tests for 800x480 and 360-430px-wide phone viewports (no horizontal scrolling, per FR-010), five-minute dim state, and wake-only pointer/keyboard interaction in `backend/web/tests/now-playing.spec.js`.
- [X] T029 [P] [US4] Add failing pure idle reset, non-playing eligibility, playing prevention, and wake-consumption tests in `backend/web/tests/client-core.test.js`.

### Implementation for User Story 4

- [X] T030 [US4] Integrate five-minute non-playing idle scheduling, interaction tracking, and wake-only event consumption in `backend/web/app.js`.
- [X] T031 [US4] Render a low-cost clock/art dim view with an accessible wake prompt in `backend/web/app.js`.
- [X] T032 [US4] Finalize dim presentation and small-screen layout without horizontal scrolling in `backend/web/app.css`.

**Checkpoint**: All four stories remain independently verifiable using only
mocked browser I/O, and the dim overlay never leaks its wake event to controls.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validate the complete feature against contracts, performance, and
deployment guidance.

- [X] T033 Run the Python static-route contract suite and update `backend/tests/contract/test_status_and_static_api.py` only for intentional contract failures.
- [X] T034 Run `npm run check`, resolve lint/format/test failures, and confirm no test accesses real services in `backend/web/`.
- [X] T035 Verify the final static imports and client paths against `specs/002-now-playing-touch-ui/contracts/frontend-api.md`.
- [ ] T036 Perform and record the Pi manual smoke/performance checks from `specs/002-now-playing-touch-ui/quickstart.md`; update `countertop_streamer_build_guide_option_b_soloist.md` only if implementation changes its operational instructions.

---

## Phase 8: Post-Deployment Remediation

**Purpose**: Resolve capability and artwork contract mismatches observed during
the physical Pi acceptance pass without weakening source-agnostic controls or
same-origin browser I/O.

- [X] T037 Add a failing Soloist regression test and derive `can.volume` from valid volume telemetry for the adapter's implemented volume command in `backend/tests/unit/sources/test_soloist.py` and `backend/app/sources/soloist.py`.
- [X] T038 Add mocked tests and a bounded Spotify artwork proxy restricted to approved HTTPS image hosts, image media types, a five-second timeout, a 2 MiB response limit, and a 16-entry/8 MiB cache in `backend/tests/unit/test_artwork.py` and `backend/app/artwork.py`.
- [X] T039 Add contract coverage and the same-origin `/art/spotify` route in `backend/tests/contract/test_status_and_static_api.py` and `backend/app/main.py`, then rewrite Soloist artwork references to that route in `backend/app/sources/soloist.py`.
- [X] T040 Run the complete backend and frontend test, lint, and format gates after the Pi remediation.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately.
- **Foundational (Phase 2)**: Depends on setup; it blocks all story work.
- **US1 and US2 (P1)**: Depend on foundational work. Implement US1 before US2
  in one-person execution because both extend `app.js`, `app.css`, and shared
  Playwright coverage.
- **US3 and US4 (P2)**: Depend on US1's subscription/render shell and should
  follow US2 in a single worktree for the same shared-file reason.
- **Polish (Phase 7)**: Depends on all desired story phases.

### User Story Dependencies

- **US1**: Requires the asset route and pure client helpers; has no product
  dependency on other stories.
- **US2**: Reuses US1's rendered state and shared client helpers.
- **US3**: Reuses US1's WebSocket lifecycle and can be tested independently
  with mocked closures and health responses.
- **US4**: Reuses US1's state/render shell and can be tested independently with
  fake timers and input events.

### Parallel Opportunities

- T002, T003, and T004 touch separate setup files.
- Within each story, the listed pure and Playwright test tasks can be written
  in parallel, but merge changes to the shared test files deliberately.
- A separate worker can execute the Pi-only T036 after automated work passes;
  it must not substitute for T005–T035.

## Parallel Example: User Story 3

```text
Task: "Write mocked health/reconnect browser tests in backend/web/tests/now-playing.spec.js"
Task: "Add pure reconnect/frozen-progress tests in backend/web/tests/client-core.test.js"
```

## Implementation Strategy

### MVP First

1. Complete setup and the foundational static route/client helpers.
2. Complete US1, then run its Node and Playwright tests against mocked I/O.
3. Demonstrate the view-only Now Playing page before adding controls.

### Incremental Delivery

1. Add US2 for safe capability-gated local control.
2. Add US3 for unattended-service resilience.
3. Add US4 for idle and mobile usability.
4. Run the full automated suite before manual Pi acceptance checks.

## Notes

- Every task uses the required checklist format, has an ID, and identifies its
  exact target file(s).
- `[P]` marks work that can occur independently without an incomplete file
  dependency; story labels appear only on user-story tasks.
- Do not add browse/search, keyboard, queues, authentication, hardware
  backlight control, or kiosk provisioning during implementation.
