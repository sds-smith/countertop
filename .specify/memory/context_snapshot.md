# Context Snapshot — New Feature Initialization

**Feature intent:** Separate the current monolithic `app.js` into cohesive
modules with clear responsibilities while preserving existing behavior.

## User Intent

Start a new Spec-Kit chore for decomposing the current 1000+ line frontend
application into maintainable units using separation of concerns. The prior
`004-playlist-album-track-drilldown` feature is no longer active and its
conversation-specific context has been purged from `.specify/memory/`.

## Initial Scope Anchor

The new feature should identify the responsibilities currently combined in
`app.js`, define appropriate module boundaries, and migrate the application
without changing user-visible behavior except where required to preserve
existing contracts. The exact decomposition, file boundaries, migration
sequence, compatibility constraints, and acceptance coverage must be resolved
through Discovery and the subsequent Spec-Kit artifacts.

## Non-Negotiable Constraints

- Follow `constitution.md`; test-first development is mandatory.
- Preserve the existing frontend architecture and avoid speculative
  dependencies or a heavy build pipeline.
- Preserve source-agnostic transport controls, existing backend/API behavior,
  and same-origin artwork and secret constraints.
- Automated external I/O remains mocked; tests must not contact Spotify,
  Soloist, the Pi, or external artwork hosts.
- Keep the Raspberry Pi 3B+/1 GB resource budget in mind, including bundle
  size, runtime memory, DOM weight, and startup behavior.

## Current Architecture Snapshot (as of Discovery)

- `backend/web/app.js` (1022 lines): a single `App()` Preact component holding
  ~15 `useState`/`useRef` hooks and ~10 `useEffect`s covering: WebSocket
  connection/reconnect + health polling ("live state"), now-playing transport
  (seek/volume/play-pause/next/prev), idle/dim-screen timing, browse data
  loading for Home/Library/Search, the collection drill-down ("detail")
  request/paginate/play flow, and all view-rendering (`h()` markup) for every
  screen (now-playing, home, library, search, detail) plus shared view
  helpers (`browseCard`, `collectionSection`, `statePanel`, `detailView`,
  etc.). `index.html` loads it as the sole ES module entry point
  (`<script type="module" src="/assets/app.js">`), served statically by
  Starlette's `StaticFiles` mount at `/assets` (`backend/app/main.py`) — no
  bundler/build step.
- `backend/web/client-core.js` (338 lines): framework-free pure helpers and
  normalizers (playback/collection/search normalization, idle-mode timing,
  volume throttling, detail-request reducers, formatting) consumed by
  `app.js`. Has its own colocated unit test file,
  `backend/web/tests/client-core.test.js` (Node's built-in test runner).
- Also present: `backend/web/tests/now-playing.spec.js` (Playwright E2E),
  `app.css`, `eslint.config.js`, `.prettierrc.json`, `playwright.config.js`,
  `package.json` (`test:unit`, `test:e2e`, `test`, `lint`, `format`, `check`
  scripts — no build/bundle script besides a one-time `vendor` step that
  copies Preact into `vendor/`).

## Intent Lock (confirmed with user)

1. **Split axis — Hybrid.** Split the data/state layer by concern into
   separate hook modules: connection/live-state (WebSocket + health +
   reconnect), transport (seek/volume/play-pause/next/prev/capability gating),
   browse/collections (Home/Library/Search data loading), detail/drill-down
   (collection paging + contextual play), and idle/dim-screen timing. Pair
   this with view modules split by screen/route: now-playing, home, library,
   search, and detail views, plus a shared view-helpers module for markup
   reused across screens (`browseCard`, `collectionSection`, `statePanel`,
   `pageHeader`, `controlButton`, `searchResults`). `app.js` becomes a thin
   composition root: it instantiates the concern hooks and renders the
   current screen's view component, passing down state/actions as props.
2. **State pattern — Custom Preact hooks.** Each concern area above becomes a
   custom hook (e.g. `usePlaybackConnection`, `useTransportControls`,
   `useBrowseCollections`, `useDrillDown`, `useIdleMode`) returning
   `{ state..., actions... }`, composed inside `App()`. No state moves outside
   Preact's hook model; this matches the app's existing idiom.
3. **client-core.js — Split by concern, recommended and accepted.**
   `client-core.js` is split into per-concern pure-helper modules that mirror
   the new hook/view boundaries (e.g. `playback-helpers.js`,
   `collection-helpers.js`, `detail-helpers.js`, plus any genuinely
   cross-cutting primitives like `formatTime`/`clamp` kept in a small shared
   `format-helpers.js` or similar if more than one concern needs them —
   exact file names/boundaries are a planning-phase detail). Each new helper
   module gets its own colocated test file split out of
   `tests/client-core.test.js`, preserving all existing assertions/coverage
   under the new file(s).
4. **Refactor bounds — Pure, behavior-preserving refactor.**
   - No new build tooling, bundler, or TypeScript; no change to the
     `vendor/` Preact copy mechanism.
   - `index.html` keeps a single `<script type="module" src="/assets/app.js">`
     bootstrap entry; `app.js` imports the new modules via native ES module
     `import` statements (already supported — Starlette serves the whole
     `backend/web` directory, so new sibling files are reachable at
     `/assets/<name>.js` with no server-side change required).
   - No user-visible behavior change and no backend/API contract change.
   - Existing Playwright (`tests/now-playing.spec.js`) and Node
     (`tests/client-core.test.js`) test suites keep the same assertions and
     total coverage. Import paths may be updated for moved helpers, and the
     Node test file may be split into multiple colocated files per (3) above,
     but no test's expected behavior changes and no coverage is dropped.
   - `eslint.config.js`'s `files: ["**/*.js"]` glob and `package.json`'s
     `lint`/`format` script file lists already generalize or will need a
     trivial update (e.g. `lint` currently names `app.js client-core.js
     tests/*.js` explicitly) once new files exist — tracked as a
     planning-phase task, not a product decision.

## Explicitly Deferred / Open (NOT decided in Discovery)

- Exact file/directory layout and naming for the new hook, view, and helper
  modules (e.g. a `hooks/`, `views/`, and `helpers/` subdirectory under
  `backend/web/` vs. flat sibling files).
- Exact boundary for any residual cross-cutting pure helpers (e.g.
  `formatTime`, `clamp`) that more than one new helper module needs.
- Exact prop/interface shape each hook exposes to its consuming view
  component(s).
- Migration sequencing (e.g. extract client-core.js helpers first vs.
  extract hooks first vs. extract views first) and whether it lands as one
  change or several incremental, independently-testable steps.
- Whether `package.json`'s `lint`/`format` script file-glob arguments need
  updating to pick up the new files, and exact mechanics of that update.

These are implementation-detail decisions intentionally deferred to
`/speckit-specify` and `/speckit-plan` against the real codebase structure,
not unresolved product behavior.

## Phase State

Phase 1 anchor is complete: `constitution.md` was read and its Immutable Laws
are acknowledged for this feature. Phase 2 Discovery is complete: intent was
explicitly confirmed with the user (see Intent Lock above).

## Phase 3 Definition Outcome

- Specification created at
  `specs/005-frontend-separation-concerns/spec.md`; its quality checklist is
  complete at
  `specs/005-frontend-separation-concerns/checklists/requirements.md`.
- Feature directory resolution is persisted in `.specify/feature.json`.
- The specification converts the intent lock into nine testable functional
  requirements. It preserves playback, capability-gated transport, live
  recovery, all browse areas, collection drill-down/paging/contextual play,
  idle behavior, backend/provider contracts, mocked external I/O, same-origin
  artwork/secrets, and the Pi resource budget.
- The specification intentionally leaves module names, directory layout,
  exact hook/view/helper interfaces, shared-helper ownership, migration
  ordering, and lint/format command mechanics to planning, as these do not
  change product behavior.

## Phase State

Phase 3 Definition is complete. The specification has no open clarification
markers and passed its requirements-quality validation. Next phase: Phase 4
Investigation. Start a **new session**, switch to the model your environment
maps to GPT-5.6 (Sol), and confirm that you want to proceed to Clarify.

## Phase 4 Clarification Outcome

- Clarification completed on 2026-10-28 with one question answered.
- The Raspberry Pi resource constraint is now measurable: the combined size
  of first-party JavaScript served to the browser after decomposition must be
  no more than 110% of the pre-refactor combined `app.js` and
  `client-core.js` byte size. Unchanged vendored dependencies and test files
  are excluded.
- The clarification was integrated into `FR-009` and new success criterion
  `SC-006` in `specs/005-frontend-separation-concerns/spec.md`.
- No other high-impact product or architecture ambiguities remain. Exact
  module layout, interfaces, shared-helper placement, and extraction sequence
  remain intentionally deferred to planning.

## Current Phase State

Phase 4 Investigation is complete with greater than 90% clarification
confidence. Next phase: Phase 5 planning in a new session using GPT-5.6
(Terra), beginning with `/speckit.plan`.

## Phase 5 Planning Outcome

- Planning selected native ES modules under the existing `backend/web/` static
  asset root: `hooks/` for stateful concerns, `helpers/` for pure rules, and
  `views/` for presentational screens/shared markup. `app.js` remains the one
  public browser bootstrap and thin composition root.
- The plan preserves existing Preact, Node test runner, Playwright mocks,
  Starlette static serving, backend/API contracts, source-agnostic capability
  handling, same-origin artwork, and generic error behavior. It adds no
  dependency, bundler, user-facing startup step, or backend change.
- Browser runtime source baseline is 40,773 bytes (`app.js` 31,338 plus
  `client-core.js` 9,435); the post-refactor maximum is 44,850 bytes.
- Design artifacts are `plan.md`, `research.md`, `data-model.md`,
  `contracts/frontend-module-contract.md`, and `quickstart.md` in
  `specs/005-frontend-separation-concerns/`. AGENTS.md now references the
  plan.
- Next phase in this session: generate `tasks.md` from these artifacts, with
  test-first ordering and work grouped by the three specification user
  stories.

## Phase 5 Task Generation Outcome

- `specs/005-frontend-separation-concerns/tasks.md` contains 45 executable
  tasks: 8 setup/foundational tasks, 12 US1 playback tasks, 13 US2 browse and
  drill-down tasks, 8 US3 maintainability tasks, and 4 cross-cutting
  validation tasks.
- Tasks are ordered test-first for split pure helpers and retain the mocked
  Playwright journeys. They explicitly preserve roles, labels, test IDs,
  same-origin artwork, generic errors, source-agnostic capabilities, and
  existing API contracts.
- The MVP is US1 after setup/foundation. US2 follows with independently
  testable browse/detail coverage; US3 consolidates the module ownership
  audit. Final validation includes the <=44,850-byte runtime JavaScript cap.
- Phase 5 is complete. Phase 6 must cold-review the spec, plan, tasks, and
  constitution before implementation. No production code has been changed.

## Phase 6 Verification Outcome

- Ran the repo-local `speckit-analyze` sub-skill (read-only) against
  `spec.md`, `plan.md`, `tasks.md`, and `constitution.md`. It found zero
  constitution conflicts, 0 duplications, 1 ordering ambiguity, and one
  HIGH-severity coverage gap; full requirement/success-criteria coverage was
  otherwise 14/15 (93%) before remediation.
- **Remediated directly in `tasks.md` (this phase, not the sub-skill):**
  1. **T038** (HIGH) — now explicitly requires confirming every assertion in
     `backend/web/tests/client-core.test.js` has an equivalent in the new
     per-concern test files, then deleting that file and its
     `package.json` (`test:unit`, `lint`) references in the same change that
     removes `client-core.js`, so no assertion is silently dropped
     (FR-008/SC-001 risk resolved).
  2. **T002** — now explicitly keeps the legacy script entries wired until
     T038 retires them, instead of silently diverging from T038's cleanup.
  3. **T007** — reworded to explicitly create named placeholder hook/view
     files with boundary-comment headers in Phase 2, resolving the ordering
     ambiguity against Phase 3-5 extraction tasks.
  4. **T041** — now also verifies `package.json` dependencies are unchanged
     (closes the FR-009 "no new runtime dependency" validation gap).
- **Not remediated (ADVISORY, left for the user):** using `tasks.md` itself
  as a run-log destination in T008/T044 is unconventional but not a logic
  gap; recommend redirecting those records to `quickstart.md` in a future
  edit if desired.
- Post-remediation coverage: 15/15 requirements/success-criteria have task
  coverage; 0 CRITICAL issues remain. Confidence: 96%.
- Phase 6 is complete. Next phase: Phase 7 Execution in a **new session**
  using the model mapped to GPT-5.6 (Sol), starting with `/speckit.implement`.
