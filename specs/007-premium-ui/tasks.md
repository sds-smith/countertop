# Tasks: Premium Audiophile UI

**Input**: Design documents from `specs/007-premium-ui/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/ui-rendering.md`, and `quickstart.md`

**Tests**: Browser verification is required by the specification and
Constitution. Write each listed test first, observe it fail for the intended
reason, then implement the smallest change that makes it pass. All automated
routes, WebSockets, and artwork fixtures remain mocked/same-origin.

**Organization**: Tasks are grouped by user story so every increment remains
independently testable.

## Phase 1: Setup

**Purpose**: Establish a measured test baseline and the mocked fixtures needed
for the visual refresh before production presentation changes.

- [ ] T001 Record the current generated JavaScript/CSS raw and deterministic gzip measurements and approved limits in `specs/007-premium-ui/quickstart.md`
- [ ] T002 [P] Add deterministic light- and dark-artwork fixture routes plus reusable layout/contrast assertions to `backend/web/tests/now-playing.spec.js`
- [ ] T003 [P] Add a Playwright test that confirms the source and production asset modes use only mocked health, control, provider, WebSocket, and same-origin artwork I/O in `backend/web/tests/now-playing.spec.js`

---

## Phase 2: Foundational Token System

**Purpose**: Establish the shared token and accessibility foundation that
blocks all visual user stories.

- [ ] T004 Add failing browser assertions for the approved dark token vocabulary, system sans/mono typography, visible keyboard focus, and reduced-motion override in `backend/web/tests/now-playing.spec.js`
- [ ] T005 Define semantic root CSS variables for dark/frosted surfaces, text, borders, cool-blue accent/glow, approved system font stacks, spacing, radii, touch geometry, and motion in `backend/web/app.css`
- [ ] T006 Apply the token vocabulary and `prefers-reduced-motion: reduce` rules to the app shell, navigation, shared buttons, form controls, health/reconnect states, and idle overlay in `backend/web/app.css`

**Checkpoint**: Shared tokens, focus feedback, and motion policy are in place
without changing backend contracts or transport behavior.

---

## Phase 3: User Story 1 - View a Focused Now Playing Screen (Priority: P1)

**Goal**: Deliver the premium split Now Playing screen while keeping real
metadata, seek semantics, same-origin artwork behavior, and capability-gated
transport controls unchanged.

**Independent Test**: With a mocked track that has artwork and all capabilities,
verify at 800x480, 1024x600, and 1280x800 that artwork, metadata, time,
scrubber, and transport controls are visible without overlap; exercise seek
and transport URLs as before.

### Tests for User Story 1

- [ ] T007 [US1] Add failing source-asset Playwright assertions for the asymmetric Now Playing layout, existing seek/control behaviors, 44x44 targets, and supported kiosk resolutions in `backend/web/tests/now-playing.spec.js`
- [ ] T008 [P] [US1] Add failing source-asset Playwright assertions for same-origin decorative ambient art, missing/failed-art fallback, and WCAG-AA contrast over light/dark artwork fixtures in `backend/web/tests/now-playing.spec.js`
- [ ] T009 [P] [US1] Add failing built-asset Playwright coverage for the User Story 1 journey in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 1

- [ ] T010 [US1] Preserve existing labels, fallbacks, test ids, handlers, and capability gates while adding semantic Now Playing layout wrappers, an `aria-hidden` small ambient-art image, and a center timeline label in `backend/web/views/now-playing-view.js`
- [ ] T011 [US1] Implement the asymmetric landscape grid, square/vignetted artwork panel, dark overlay stack, low-cost ambient-art treatment, stable mono time row, gradient scrubber, and touch-safe primary/secondary control treatment in `backend/web/app.css`
- [ ] T012 [US1] Run the focused source-asset User Story 1 tests from `backend/web/tests/now-playing.spec.js` and fix only regressions in `backend/web/views/now-playing-view.js` and `backend/web/app.css`

**Checkpoint**: Now Playing is independently usable and visually refreshed
without invented metadata, source-specific behavior, or broken fallback paths.

---

## Phase 4: User Story 2 - Browse the App in One Coherent Theme (Priority: P2)

**Goal**: Apply the shared dark visual language to all existing browse/detail
views and idle mode without restructuring their information architecture.

**Independent Test**: Navigate mocked Home, Library, Search, Collection Detail,
loading, empty, unavailable, and dimmed states; verify their content and
existing interactions stay readable and present.

### Tests for User Story 2

- [ ] T013 [US2] Add failing Playwright coverage for dark-theme readability and preserved interaction across Home, Library, Search, Collection Detail, loading, empty, unavailable, and idle states in `backend/web/tests/now-playing.spec.js`
- [ ] T013a [US2] Apply the reusable contrast assertions from T002 to each main view's normal, loading, empty, and unavailable states (Home, Library, Search, Collection Detail, idle) to satisfy SC-003's WCAG AA coverage beyond Now Playing in `backend/web/tests/now-playing.spec.js`
- [ ] T014 [P] [US2] Add failing Playwright focus/selected/disabled state and 44x44 touch-target assertions for browse, detail, and idle controls in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 2

- [ ] T015 [US2] Restyle browse cards, collection sections, state panels, tabs, search, action notices, and placeholder artwork with shared dark tokens in `backend/web/app.css`
- [ ] T016 [US2] Restyle collection-detail headers, track rows, unavailable/loading/error states, and retained navigation controls with shared dark tokens in `backend/web/app.css`
- [ ] T017 [US2] Refine navigation and dim-overlay ("idle display") styling for the dark visual language while retaining existing view selection and wake behavior in `backend/web/app.css`
- [ ] T018 [US2] Run the focused User Story 2 browser tests (including T013a contrast assertions) from `backend/web/tests/now-playing.spec.js` and fix only styling regressions in `backend/web/app.css`

**Checkpoint**: Every existing listener-facing view follows the same dark
vocabulary while preserving workflows and state handling.

---

## Phase 5: User Story 3 - Read Stable Metadata and Interact Clearly (Priority: P3)

**Goal**: Confirm stable numeric playback values and perceptible interaction
feedback, including reduced-motion behavior.

**Independent Test**: Drive mocked position updates from single- to
double-digit minutes, then compare surrounding layout positions and inspect
hover/focus/pressed/disabled/reduced-motion states in the browser.

### Tests for User Story 3

- [ ] T019 [US3] Add failing Playwright assertions that time updates retain stable adjacent layout positions and real numeric values use the mono token in `backend/web/tests/now-playing.spec.js`
- [ ] T020 [P] [US3] Add failing Playwright assertions for prominent primary play/pause, distinguishable enabled/focus/pressed/disabled states, and reduced-motion behavior in `backend/web/tests/now-playing.spec.js`

### Implementation for User Story 3

- [ ] T021 [US3] Adjust Now Playing time/control layout and interaction-state CSS to satisfy stable metadata and primary-action hierarchy assertions in `backend/web/app.css`
- [ ] T022 [US3] Run the focused User Story 3 browser tests from `backend/web/tests/now-playing.spec.js` and fix only presentation regressions in `backend/web/app.css`

**Checkpoint**: Numeric values remain stable and every control state is clear
without introducing non-essential motion for reduced-motion users.

---

## Phase 6: Polish and Cross-Cutting Release Verification

**Purpose**: Validate every requirement through the existing quality and
generated-asset gates, preserve same-origin safety, and document measurements.

- [ ] T023 [P] Run the full unit, Playwright, lint, and format suite with `npm run check` from `backend/web/package.json`
- [ ] T024 Run `npm run test:e2e:production` from `backend/web/package.json` and resolve built-asset-only browser failures in `backend/web/tests/now-playing.spec.js`
- [ ] T025 Run `npm run verify:release`, record the generated raw/gzip results in `specs/007-premium-ui/quickstart.md`, and retain the approved limits or make a measured, justified update in `backend/web/scripts/verify-release.mjs` and `backend/web/tests/verify-release.test.js`
- [ ] T026 Inspect the generated asset set for source-map exclusion and production-only files using `backend/web/scripts/build-production.mjs` and `backend/web/tests/build-production.test.js`

---

## Dependencies and Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: Starts immediately.
- **Foundational (Phase 2)**: Depends on T001-T003 and blocks all stories.
- **US1 (Phase 3)**: Depends on T004-T006; is the MVP and should complete first.
- **US2 (Phase 4)**: Depends on the token system; it can proceed after Phase 2
  but should merge after US1 because both update `app.css`.
- **US3 (Phase 5)**: Depends on the token system and uses the final Now Playing
  CSS from US1; complete after US1.
- **Polish (Phase 6)**: Depends on all desired stories.

### User Story Dependencies

- **US1 (P1)**: Uses only the shared token foundation; no backend or source
  change.
- **US2 (P2)**: Uses only the shared token foundation; it preserves existing
  view DOM and workflows.
- **US3 (P3)**: Validates/refines the Now Playing outcome of US1.

### Parallel Opportunities

- T002 and T003 can proceed in parallel because they add independent test
  coverage.
- T008 and T009 can proceed in parallel after shared test fixtures exist.
- T013a can proceed alongside T013/T014; T020 can proceed alongside T019.
- Do not concurrently implement T011, T015-T017, and T021: each modifies the
  shared `backend/web/app.css`.
- Tasks marked `[P]` that share a file (e.g. T002/T003, T008/T009,
  T013/T013a/T014, T019/T020, all against `backend/web/tests/now-playing.spec.js`)
  are safe to parallelize only because each adds an independent, non-overlapping
  test block (new `test(...)`/`describe(...)` section) rather than editing the
  same lines; sequence them instead if that non-overlap can't be kept.

## Parallel Example: User Story 1

```text
Task: "T008 Add artwork/contrast browser assertions in backend/web/tests/now-playing.spec.js"
Task: "T009 Add built-asset browser coverage in backend/web/tests/now-playing.spec.js"
```

## Implementation Strategy

### MVP First

1. Complete T001-T006 to establish the token/accessibility foundation.
2. Complete T007-T012 for the independently testable Now Playing refresh.
3. Run the User Story 1 source and production browser checks before expanding
   the visual scope.

### Incremental Delivery

1. Deliver the foundation and Now Playing MVP.
2. Apply the dark system to existing browse/detail/idle screens.
3. Verify time stability, interaction clarity, and reduced motion.
4. Finish with the production build, raw/gzip gate, and full mocked suite.

## Notes

- `[P]` tasks can proceed in parallel only when their prerequisite tasks and
  files permit it.
- `[US#]` maps a task to the corresponding specification user story.
- `backend/web/dist/` is generated only; never edit it directly.
- No task introduces a new backend field, endpoint, source adapter, real
  external I/O, font asset, package, CDN, or secret handling path.
