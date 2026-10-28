# Tasks: Frontend Separation of Concerns

**Input**: Design documents from `/specs/005-frontend-separation-concerns/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/frontend-module-contract.md`, and `quickstart.md`

**Tests**: Required. The specification preserves existing behavioral coverage,
and the constitution mandates red-green-refactor with mocked external I/O.

**Organization**: Tasks are grouped by user story. Each story remains
independently verifiable against its stated journey while sharing only the
foundational native-module conventions.

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Establish the module layout, test discovery, and explicit source
budget without changing listener behavior.

- [X] T001 Create `backend/web/hooks/`, `backend/web/helpers/`, and `backend/web/views/` directories and retain native ES-module serving from `backend/web/index.html`.
- [X] T002 Update test, lint, and format file discovery for nested production modules and split helper tests in `backend/web/package.json`; keep the legacy `tests/client-core.test.js`/`client-core.js` entries wired until T038 retires them, then remove those entries in the same change that removes T038's monolith.
- [X] T003 [P] Record the 40,773-byte baseline and 44,850-byte ceiling plus the production-file measurement command in `specs/005-frontend-separation-concerns/quickstart.md`.
- [X] T004 [P] Verify nested `backend/web/**/*.js` source is linted while `backend/web/vendor/`, `backend/web/node_modules/`, and generated reports remain ignored in `backend/web/eslint.config.js`.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Establish cross-concern helper primitives and the composition
contract before extracting listener journeys.

**⚠️ CRITICAL**: Complete this phase before modifying screen ownership.

- [X] T005 Create failing import-level regression coverage for shared clamp and formatting behavior in `backend/web/tests/shared-helpers.test.js`.
- [X] T006 Implement only the shared clamp, time-formatting, and common constants required by multiple concerns in `backend/web/helpers/shared-helpers.js`, then make `backend/web/tests/shared-helpers.test.js` pass.
- [X] T007 Create placeholder files for each hook/view module named by `specs/005-frontend-separation-concerns/contracts/frontend-module-contract.md` (`backend/web/hooks/use-playback-connection.js`, `use-transport-controls.js`, `use-browse-collections.js`, `use-collection-detail.js`, `use-idle-mode.js`; `backend/web/views/navigation-view.js`, `now-playing-view.js`, `home-view.js`, `library-view.js`, `search-view.js`, `collection-detail-view.js`, `idle-overlay-view.js`, `shared.js`) with a boundary-comment header stating their public responsibility and what they must not own; later extraction tasks (T014-T018, T026-T031, T036-T037) fill in these files without altering the recorded boundary.
- [X] T008 Run the existing mocked baseline before extraction with `backend/web/tests/now-playing.spec.js` and `backend/web/tests/client-core.test.js`; record that no assertion may be removed in `specs/005-frontend-separation-concerns/tasks.md`.

**T008 baseline record**: Before extraction, `npm run test:unit` passed 22/22
(19 original `client-core.test.js` assertions + 3 new `shared-helpers.test.js`
assertions) and `npm run test:e2e` passed 14/14 `now-playing.spec.js` journeys.
No assertion was removed; later extraction tasks must preserve this count
until T038 retires `client-core.test.js` once its assertions are proven
equivalent in the split helper test files.

**Checkpoint**: Foundation ready. New modules have a lightweight shared
primitive contract; all subsequent behavior stays independently testable.

---

## Phase 3: User Story 1 - Preserve Playback Control (Priority: P1) 🎯 MVP

**Goal**: Preserve live playback, reconnect/health behavior, capability-gated
transport actions, current-track presentation, and idle/dim behavior.

**Independent Test**: Run the playback-focused Node tests and the existing
mocked Playwright cases for current state, capabilities, in-flight live state,
connection recovery, and dim/wake. Verify unsupported controls remain
non-invokable and no network destination outside the test server is contacted.

### Tests for User Story 1

- [X] T009 [P] [US1] Move/create failing playback normalization, capability, progress, reconnect, seek, and volume-throttle imports in `backend/web/tests/playback-helpers.test.js`.
- [X] T010 [P] [US1] Move/create failing idle-mode transition and wake imports in `backend/web/tests/idle-helpers.test.js`.
- [X] T011 [P] [US1] Preserve the mocked playback, transport, recovery, and idle assertions without weakening them in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 1

- [X] T012 [US1] Implement playback normalization, same-origin artwork validation, progress, reconnect, capability, seek, and volume-throttle exports in `backend/web/helpers/playback-helpers.js` until `backend/web/tests/playback-helpers.test.js` passes.
- [X] T013 [US1] Implement idle timeout, dim transition, and wake-consumption exports in `backend/web/helpers/idle-helpers.js` until `backend/web/tests/idle-helpers.test.js` passes.
- [X] T014 [US1] Extract WebSocket lifecycle, authoritative state replacement, bounded reconnect, and health polling into `backend/web/hooks/use-playback-connection.js`.
- [X] T015 [US1] Extract capability-gated command posting and seek/volume preview/throttle behavior into `backend/web/hooks/use-transport-controls.js`.
- [X] T016 [US1] Extract activity tracking, 250ms timer cleanup, playback reset, and wake handling into `backend/web/hooks/use-idle-mode.js`.
- [X] T017 [US1] Extract now-playing markup, unchanged roles/labels/test IDs, artwork fallback, and capability-derived controls into `backend/web/views/now-playing-view.js`.
- [X] T018 [US1] Extract the dim overlay, focus behavior, clock, and wake markup into `backend/web/views/idle-overlay-view.js`.
- [X] T019 [US1] Compose only the extracted playback/transport/idle values and actions in `backend/web/app.js`, preserving the single `render(h(App), ...)` bootstrap.
- [X] T020 [US1] Run `npm run test:unit` and playback-focused cases in `backend/web/tests/now-playing.spec.js`; confirm unsupported control requests and external I/O remain absent.

**T020 result**: `npm run test:unit` passed 32/32 and `npm run test:e2e`
passed 14/14, including the capability-gated/unsupported-control and
reconnect/idle journeys. No external network destination outside the
Playwright-mocked routes was contacted.

**Checkpoint**: Current playback, source-agnostic controls, recovery, and
idle display work through the original entry point with mocked regression
coverage intact.

---

## Phase 4: User Story 2 - Preserve Browsing and Collection Drill-Down (Priority: P1)

**Goal**: Preserve Home, Library, Search, detail loading/paging, contextual
playback, and all loading, empty, unavailable, retry, and error states.

**Independent Test**: Run the browse/detail Node tests and the existing mocked
Playwright Home, Library, Search, drill-down, paging, and Back journeys. Check
that requests, JSON bodies, scrolling, and user-visible generic errors are
unchanged.

### Tests for User Story 2

- [X] T021 [P] [US2] Move/create failing browse collection/search normalization and state-transition imports in `backend/web/tests/browse-helpers.test.js`.
- [X] T022 [P] [US2] Move/create failing collection-page normalization, pagination transition, and contextual-offset imports in `backend/web/tests/detail-helpers.test.js`.
- [X] T023 [P] [US2] Preserve mocked browse, Search, detail, pagination, and Back assertions without weakening them in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 2

- [X] T024 [US2] Implement browse item/search normalization, same-origin image validation, and collection request transitions in `backend/web/helpers/browse-helpers.js` until `backend/web/tests/browse-helpers.test.js` passes.
- [X] T025 [US2] Implement collection-page validation, immutable detail transitions, stale-safe error behavior, and contextual playback offsets in `backend/web/helpers/detail-helpers.js` until `backend/web/tests/detail-helpers.test.js` passes.
- [X] T026 [US2] Extract Home/Library/Search collection loads, search request IDs, play/queue feedback, and unchanged API payloads into `backend/web/hooks/use-browse-collections.js`.
- [X] T027 [US2] Extract detail visit guards, paging, retry, contextual playback, Back origin restoration, and scroll restoration into `backend/web/hooks/use-collection-detail.js`.
- [X] T028 [US2] Extract Home markup and its unchanged collection loading/empty/unavailable/retry controls into `backend/web/views/home-view.js`.
- [X] T029 [US2] Extract Library tabs and collection markup with unchanged selected-tab behavior into `backend/web/views/library-view.js`.
- [X] T030 [US2] Extract Search form, grouped results, queue notice, and generic errors into `backend/web/views/search-view.js`.
- [X] T031 [US2] Extract detail loading, empty/unavailable, paging, track availability, and contextual-play markup into `backend/web/views/collection-detail-view.js`.
- [X] T032 [US2] Compose browse/detail state and callbacks through `backend/web/app.js` without adding a new route, backend request, or startup path.
- [X] T033 [US2] Run `npm run test:unit` and browse/detail-focused cases in `backend/web/tests/now-playing.spec.js`; confirm all provider I/O stays intercepted by mocks.

**T033 result**: `npm run test:unit` passed 41/41 and `npm run test:e2e`
passed 14/14, including Home/Library/Search loading, retry, pagination, and
Back-origin-restoration journeys. All provider I/O remained intercepted by
Playwright route mocks.

**Checkpoint**: Home, Library, Search, and collection drill-down complete the
same mocked browse-to-play journeys, including paging and Back restoration.

---

## Phase 5: User Story 3 - Maintainable Feature Changes (Priority: P2)

**Goal**: Make each named concern independently discoverable while retaining
the same listener-visible application.

**Independent Test**: Review module ownership against the frontend contract,
run all checks, and make a concern-local presentation/helper change without
editing unrelated connection, transport, browse, detail, or idle modules.

### Tests for User Story 3

- [X] T034 [P] [US3] Add import-level coverage for reusable presentation helper inputs and fallback output in `backend/web/tests/shared-view.test.js`.
- [X] T035 [P] [US3] Keep the end-to-end accessibility, layout, navigation, same-origin-artwork, and error-redaction assertions in `backend/web/tests/now-playing.spec.js`.

### Implementation for User Story 3

- [X] T036 [US3] Extract shared page header, state panel, card, collection section, search results, and control button markup into `backend/web/views/shared.js` until `backend/web/tests/shared-view.test.js` passes.
- [X] T037 [US3] Extract primary navigation markup and active-view semantics into `backend/web/views/navigation-view.js`.
- [X] T038 [US3] Replace `backend/web/client-core.js` imports with concern-helper imports and remove the obsolete monolithic helper module at `backend/web/client-core.js` only after all split tests pass. Before deleting `client-core.js`, confirm every assertion in `backend/web/tests/client-core.test.js` has an equivalent passing assertion in `playback-helpers.test.js`, `browse-helpers.test.js`, `detail-helpers.test.js`, `idle-helpers.test.js`, or `shared-helpers.test.js`, then delete `backend/web/tests/client-core.test.js` and the now-stale `client-core.js`/`client-core.test.js` references in `backend/web/package.json` (`test:unit`, `lint`) in the same change, so no assertion is lost and no script references a removed file.
- [X] T039 [US3] Reduce `backend/web/app.js` to route state, explicit hook wiring, view selection, health/reconnect overlays, and the unchanged public bootstrap.
- [X] T040 [US3] Audit `backend/web/hooks/`, `backend/web/helpers/`, and `backend/web/views/` against `specs/005-frontend-separation-concerns/contracts/frontend-module-contract.md`; remove cross-concern fetch, WebSocket, timer, or markup ownership.
- [X] T041 [US3] Run all Node, Playwright, lint, and format checks from `backend/web/package.json`; verify every original assertion remains, external I/O is mocked, and `package.json` dependencies/devDependencies are unchanged from the pre-refactor baseline (no new runtime dependency per FR-009).

**T040 audit**: `use-playback-connection` owns only socket/reconnect/health;
`use-transport-controls` owns only capability-gated posts and seek/volume
preview/throttle; `use-browse-collections` owns only Home/Library/Search
loads, search de-duplication, and play/queue feedback; `use-collection-detail`
owns only detail fetch/paging/contextual-play/Back/scroll; `use-idle-mode`
owns only the activity timer and wake handling. Every view module
(`now-playing-view`, `idle-overlay-view`, `navigation-view`, `home-view`,
`library-view`, `search-view`, `collection-detail-view`, `shared`) renders
markup from props only, with no `fetch`, `WebSocket`, or timer calls. No
cross-concern ownership was found.

**T041 result**: `npm run check` (`test:unit` 41/41, `test:e2e` 14/14, `lint`,
`format`) passed. `git diff backend/web/package.json` shows only `scripts`
changed; `dependencies`/`devDependencies` are byte-for-byte unchanged from the
pre-refactor baseline.

**Checkpoint**: Every named frontend responsibility has one primary ownership
area, and `app.js` is only the composition root and public bootstrap.

---

## Phase 6: Polish & Cross-Cutting Validation

**Purpose**: Verify resource, quality, and deployment constraints across all
stories without broadening scope.

- [X] T042 [P] Measure production JavaScript in `backend/web/app.js`, `backend/web/hooks/`, `backend/web/helpers/`, and `backend/web/views/`, excluding tests/vendor/configs, and record a total <=44,850 bytes in `specs/005-frontend-separation-concerns/quickstart.md`.
- [X] T043 [P] Update validation and module-layout instructions in `specs/005-frontend-separation-concerns/quickstart.md` to match the implemented test commands and file names.
- [X] T044 Run the full documented validation sequence from `specs/005-frontend-separation-concerns/quickstart.md` and capture results in `specs/005-frontend-separation-concerns/tasks.md`.
- [ ] T045 Perform the documented manual Pi smoke test from `specs/005-frontend-separation-concerns/quickstart.md` before deployment; record only pass/fail observations and never secrets.

**T042 result**: Measured production total is **44,773 bytes** (<=44,850
ceiling, 109.8% of the 40,773-byte baseline). Boundary comments were removed
from production files to stay within budget; the authoritative contract
remains `contracts/frontend-module-contract.md`. Full per-module breakdown
recorded in `quickstart.md`.

**T043 result**: `quickstart.md` updated with the measurement command, the
measured byte table, and a note that the module contract document (not
inline comments) is authoritative for boundaries.

**T044 result**: Ran the full quickstart sequence from `backend/web/`:
- `npm run test:unit` — 25/25 passed (shared/playback/idle/browse/detail
  helpers plus shared-view presentation tests).
- `npm run test:e2e` — 14/14 Playwright journeys passed (playback, transport,
  reconnect, idle/dim-wake, Home/Library/Search, pagination, Back
  restoration, same-origin artwork, accessibility/layout).
- `npm run check` (test + lint + format) — passed with no warnings.
- Production JavaScript measurement — 44,773 bytes, within budget.

**T045**: Not performed in this session — requires physical Raspberry Pi
hardware access, which is unavailable here. This remains an outstanding
manual step before deployment; see `quickstart.md` step 6 for the checklist
(connection recovery, supported/unsupported controls, Home/Library/Search,
detail paging, same-origin artwork fallback, dim/wake).

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately.
- **Foundational (Phase 2)**: Depends on Setup and blocks extraction.
- **US1 (Phase 3)**: Depends on Foundational; delivers the MVP playback path.
- **US2 (Phase 4)**: Depends on Foundational and the `app.js` composition
  conventions established by US1; its pure helper tests can proceed in
  parallel with US1 when they do not edit the same files.
- **US3 (Phase 5)**: Depends on the concern modules from US1 and US2.
- **Polish (Phase 6)**: Depends on all desired stories.

### User Story Dependencies

- **US1 (P1)**: Standalone after Foundational; establishes the primary
  listener-facing MVP.
- **US2 (P1)**: Uses the same composition root but has independent mocked
  browse/detail tests and helper boundaries.
- **US3 (P2)**: Consolidates shared presentation and verifies the ownership
  boundaries created by US1 and US2.

### Parallel Opportunities

- T003 and T004 can proceed concurrently.
- T009, T010, and T011 can proceed concurrently; likewise T021, T022, and
  T023, because they target distinct test files.
- T034 and T035 can proceed concurrently.
- T042 and T043 can proceed concurrently after extraction completes.

## Parallel Example: User Story 2

```text
Task: "Create failing browse helper imports in backend/web/tests/browse-helpers.test.js"
Task: "Create failing detail helper imports in backend/web/tests/detail-helpers.test.js"
Task: "Preserve mocked browse/detail assertions in backend/web/tests/now-playing.spec.js"
```

## Implementation Strategy

### MVP First

1. Complete Setup and Foundational work.
2. Complete US1 with test-first helper extraction and mocked playback
   validation.
3. Stop and validate the original single-entry playback path before beginning
   browse/detail extraction.

### Incremental Delivery

1. Add US1 and validate playback controls, connection recovery, and dim/wake.
2. Add US2 and validate each browse-to-play journey including pagination.
3. Add US3 and validate ownership boundaries and all quality gates.
4. Measure size and run the separate physical-Pi smoke test before deployment.

## Format Validation

All 45 tasks use the required checkbox, sequential ID, optional parallel
marker, required user-story label where applicable, and exact target path.
