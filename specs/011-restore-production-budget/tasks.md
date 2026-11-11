# Tasks: Restore Production Bundle Budget

**Input**: Design documents from `/specs/011-restore-production-budget/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/frontend-navigation-and-release.md`, and `quickstart.md`

**Tests**: Required. Write the updated frontend assertions first and observe
them fail before removing Search code. All application I/O remains mocked;
production browser checks run against generated `dist` assets.

**Organization**: Tasks are grouped by user story so each deliverable remains
independently testable.

**Phase 6 Analyze**: Complete on 2026-11-11 (Claude Sonnet 5). Confidence score: **96% (GO)**. Zero CRITICAL/HIGH findings; three LOW findings remediated directly in this file and in `plan.md`/`spec.md` (test-file listing completeness in `plan.md`, FR-008 readability criterion made measurable via existing lint/format gates, T024 scope widened to confirm FR-008/FR-007/SC-005 explicitly). See `.specify/memory/context_snapshot.md` Phase 6 section for the full record. Phase 7 (`/speckit.implement`) entry gate is satisfied.

## Phase 1: Setup

**Purpose**: Capture the release baseline and existing Search-only dependency
boundaries without changing behavior.

- [X] T001 [P] Record the current raw/deterministic-gzip output and release-gate failure from `backend/web/scripts/verify-release.mjs` in `specs/011-restore-production-budget/quickstart.md`
- [X] T002 [P] Map every frontend-only Search import, render branch, API caller, helper export, CSS selector, and test fixture in `backend/web/app.js`, `backend/web/hooks/`, `backend/web/views/`, `backend/web/helpers/`, `backend/web/app.css`, and `backend/web/tests/`

---

## Phase 2: Foundational

**Purpose**: Establish the reduced-surface and generated-production test seams
that all feature behavior relies on.

**Checkpoint**: The intended navigation and release-policy contracts fail in
mocked tests before implementation begins.

- [X] T003 [P] Add failing mocked navigation assertions for exactly Home, Now Playing, Spotify, Local; no main Search destination; and no Local Search control/screen in `backend/web/tests/now-playing.spec.js`
- [X] T004 [P] Add failing generated-asset assertions for the Spotify navigation label and absent Search surface in `backend/web/tests/build-production.test.js`
- [X] T005 [P] Add a release-policy regression assertion that approved limits remain explicit and deterministic in `backend/web/tests/verify-release.test.js`

---

## Phase 3: User Story 1 - Release a Budget-Compliant Client (Priority: P1) MVP

**Goal**: Restore a passing, explicit production release gate by removing only
the approved Search UI surface and measuring the result.

**Independent Test**: Run `npm run verify:release` in `backend/web/`; it builds
the deterministic client, checks source-map/asset boundaries, measures raw and
gzip output, and passes the checked-in policy or an evidence-gated replacement.

### Tests for User Story 1

- [X] T006 [P] [US1] Update Search-only helper tests to assert only retained browse behavior and remove obsolete Search normalizer expectations in `backend/web/tests/browse-helpers.test.js`
- [X] T007 [P] [US1] Update Local helper tests to remove obsolete Local Search normalizer expectations while retaining category/detail/play validation in `backend/web/tests/local-browse-helpers.test.js`

### Implementation for User Story 1

- [X] T008 [US1] Remove Spotify Search-only state, requests, normalizer imports, and returned props while preserving Home and library state/actions in `backend/web/hooks/use-browse-collections.js`
- [X] T009 [US1] Remove Local Search-only state, request, normalizer import, and returned props while preserving library/detail/play behavior in `backend/web/hooks/use-local-browse.js`
- [X] T010 [US1] Remove Search-only normalizer exports and their now-unused dependencies in `backend/web/helpers/browse-helpers.js` and `backend/web/helpers/local-browse-helpers.js`
- [X] T011 [US1] Delete the unused Search view module after callers are removed in `backend/web/views/search-view.js`
- [X] T012 [US1] Remove Search-only form/results/local-button styles and responsive rules without changing retained styles in `backend/web/app.css`
- [X] T013 [US1] Measure the reduced client with `npm run verify:release` and record every attempted permitted reduction plus raw/gzip results in `specs/011-restore-production-budget/quickstart.md`
- [X] T014 [US1] If T013 still exceeds the policy, document remaining overage/blocking constraints and update reviewed replacement limits plus assertions in `backend/web/scripts/verify-release.mjs`, `backend/web/tests/verify-release.test.js`, and `specs/011-restore-production-budget/quickstart.md`

**Checkpoint**: Release verification is passing under the original policy or
the explicit, documented fallback policy; no budget is silently relaxed.

---

## Phase 4: User Story 2 - Navigate the Reduced Music Surface (Priority: P2)

**Goal**: Present exactly Home, Now Playing, Spotify, Local and remove every
reachable main or Local Search UI path.

**Independent Test**: With the existing mocked browser fixture, verify the
four labels/order, Spotify library journey, direct Local library journey, and
absence of both Search surfaces.

### Implementation for User Story 2

- [X] T015 [US2] Remove Search imports, the Search entry/render branch, and the Local Search render branch; relabel only the visible `library` navigation item to Spotify in `backend/web/app.js`
- [X] T016 [US2] Remove the Local Search trigger while retaining Local category and collection behavior in `backend/web/views/library-view.js`
- [X] T017 [US2] Remove the obsolete Search detail-origin fallback while preserving Library and Home detail back behavior in `backend/web/views/collection-detail-view.js`
- [X] T018 [US2] Replace mocked main/Local Search browser journeys and Search fixtures with reduced-surface assertions while preserving Spotify/Local library coverage in `backend/web/tests/now-playing.spec.js`

**Checkpoint**: The primary navigation is exactly ordered and no Search UI state
is renderable or selectable.

---

## Phase 5: User Story 3 - Preserve Existing Playback Experiences (Priority: P3)

**Goal**: Retain all non-Search Home, transport, source availability, Spotify,
and Local journeys while the client is reduced.

**Independent Test**: Run the existing mocked non-Search unit and browser
coverage plus the production-asset suite; Home remains Spotify, Local, AirPlay
and browse/playback behavior remains unchanged.

### Tests for User Story 3

- [X] T019 [P] [US3] Retain and strengthen mocked Home source-card order, navigation, disabled-AirPlay, and recent-history assertions in `backend/web/tests/now-playing.spec.js`
- [X] T020 [P] [US3] Retain the Spotify, Local library/detail, transport, and availability unit coverage after removed Search helpers are deleted in `backend/web/tests/*.test.js`
- [X] T021 [P] [US3] Verify generated assets retain Home source order and non-Search boot workflows while excluding Search text/controls in `backend/web/tests/build-production.test.js`

**Checkpoint**: All retained frontend behavior has mocked regression coverage
without modifying backend APIs or playback application behavior.

---

## Phase 6: Polish and Cross-Cutting Verification

**Purpose**: Run all release checks, record reproducible evidence, and inspect
scope boundaries.

- [X] T022 Run `npm run test:unit`, `npm run test:e2e`, `npm run test:e2e:production`, `npm run lint`, and `npm run format` in `backend/web/package.json`, recording results in `specs/011-restore-production-budget/quickstart.md`
- [X] T023 Run `npm run verify:release` twice and record deterministic asset measurements and pass/fail status in `specs/011-restore-production-budget/quickstart.md`
- [X] T024 Review the implementation against the scope contract in `specs/011-restore-production-budget/contracts/frontend-navigation-and-release.md`, confirm `npm run lint`/`npm run format` pass with no merged view/hook/helper units (FR-008), and confirm no backend route/handler/test changes were made or needed re-running (FR-007, SC-005), and no deployment, MPD, Subsonic, health, Hub, or transport changes

---

## Dependencies and Execution Order

### Phase Dependencies

- Phase 1 has no dependencies.
- Phase 2 depends on the baseline/dependency map and blocks all implementation.
- US1 starts after Phase 2; it provides the measurable release result.
- US2 depends on T008-T012 only where it removes callers of Search-only code;
  its navigation test work begins at Phase 2.
- US3 follows reduced-surface changes and can prepare retained-journey tests in
  parallel with US1/US2 where files do not overlap.
- Phase 6 follows all desired user stories.

### User Story Dependencies

- **US1 (P1)**: Delivers the MVP release gate; T014 is conditional and must
  not run unless T013 documents an unmet original policy.
- **US2 (P2)**: Depends on the established absence contract and removal of
  Search-only hook/view dependencies.
- **US3 (P3)**: Depends on the reduced surface but does not change backend or
  playback behavior.

### Parallel Opportunities

- T001 and T002 can run in parallel.
- T003-T005 target independent test files.
- T006 and T007 can run in parallel before their corresponding hook/helper
  removals.
- T019-T021 are independent retention checks when their respective source work
  is complete.

## Parallel Example: User Story 1

```text
Task: "Update retained Spotify helper coverage in backend/web/tests/browse-helpers.test.js"
Task: "Update retained Local helper coverage in backend/web/tests/local-browse-helpers.test.js"
```

## Implementation Strategy

### MVP First

1. Complete the baseline and failing reduced-surface tests.
2. Remove Search-only client code and styles without changing backend APIs.
3. Measure with `npm run verify:release`.
4. Adopt replacement limits only if the evidence gate is met.

### Incremental Delivery

1. Deliver US1 to restore an explicit passing release gate.
2. Deliver US2 to make the reduced navigation user-visible and unreachable
   Search states impossible.
3. Deliver US3 retention checks and the complete built-asset verification.

## Notes

- Every task has a checklist ID, path, and story label where applicable.
- `[P]` tasks affect independent files and may run concurrently.
- Do not implement T014 as an automatic follow-up; it is a conditional,
  reviewed fallback, not a target-size recalculation.
