# Context Snapshot: Restore Production Bundle Budget

**Status**: Phase 6 Verification complete (2026-11-11, Claude Sonnet 5).
Confidence score **96% (GO)**. Phase 7 (`/speckit.implement`) entry gate is
satisfied.

## Superseded feature

Feature `010-provision-local-mpd-daemon` is complete, merged, and shipped
(MPD provisioning documented in the build guide; `deriveHomeSources` already
reorders to Spotify, Local, AirPlay in production). It is no longer the
active feature. This snapshot replaces all 010-specific context; refer to
`specs/010-provision-local-mpd-daemon/` only as historical record, not as
active guidance.

## Current measured baseline (as of this snapshot)

Running `node scripts/build-production.mjs` + measuring
`backend/web/dist/{app.js,app.css}` against the checked-in
`APPROVED_PRODUCTION_LIMITS` in `backend/web/scripts/verify-release.mjs`:

- JavaScript: **45,213 raw / 15,077 gzip** vs approved **33,971 raw / 12,455
  gzip** (33% over raw, 21% over gzip).
- CSS: **18,326 raw / 4,586 gzip** vs approved **15,622 raw / 4,135 gzip**
  (17% over raw, 11% over gzip).

`npm run verify:release` in `backend/web/` currently fails on the size-budget
assertions in `assertWithinApprovedLimits`. The overage reflects real feature
growth across specs 007 (premium UI), 008 (MPD/Navidrome playback), and 009
(Home redesign/wake fix), not a build misconfiguration — esbuild is already
bundling/minifying with no source maps per `build-production.mjs`.

## Locked feature intent

**Goal**: Restore `npm run verify:release` to passing, first targeting the
existing production budgets (JS 33,971 raw / 12,455 gzip; CSS 15,622 raw /
4,135 gzip) in `backend/web/scripts/verify-release.mjs`.

**Primary strategy**: Reduce bundle size first. Raising
`APPROVED_PRODUCTION_LIMITS` is an explicit fallback only, to be invoked if
reduction cannot close the remaining gap without removing user-facing
behavior (beyond the one named exception below). Before a budget increase may
be adopted, all allowed reductions must have been attempted and the remaining
measured overage and blocking constraints documented. Any replacement limits
must be an explicit, justified, reviewed, source-controlled change to
`verify-release.mjs` (and its test assertions), not a silent loosening.

**Reduction scope — cosmetic/structural only, with one named exception**:
- **In scope** (everywhere except the named exception): dead code
  elimination, CSS custom-property deduplication, esbuild config tuning,
  minor non-architectural refactors, removing truly unused exports.
- **Explicitly out of scope / hard constraint**: preserve source-level
  readability and maintainability. Existing custom hooks, components, and
  view/helper module structure MUST remain as separate, named, readable
  units even if that costs bundle bytes. Do not swap Preact for something
  else. Do not merge hooks/views into mega-files purely to save bytes. Do
  not lazy-load/code-split views as a reduction technique (that would be an
  architectural change, not cosmetic/structural).
- **Named exception — Search removal (frontend only)**: Remove the main
  Search tab/view and the Local tab's search sub-screen entirely. This
  includes:
  - `views/search-view.js` (`searchView`, `localSearchView`) and its usage in
    `app.js`.
  - The `["search", "Search"]` entry in `app.js`'s `VIEWS` array and all
    `view === "search"` branches.
  - Search-related state/handlers in `hooks/use-browse-collections.js`
    (`searchDraft`, `searchState`, `submitSearch`, `normalizeSearchQuery`,
    `normalizeSearchResponse`, `searchRequestRef`, etc.) if they are only
    used by the removed search view — confirm no other consumer before
    deleting.
  - The `"search"` screen in `hooks/use-local-browse.js`'s local screen
    state; the Local tab's `screen` enum must no longer include `"search"`
    — Local goes straight to `"library"` (and `"detail"` as already
    supported).
  - Associated CSS (`.search-view`, `.search-form`, `.search-results`,
    `.local-search`, and any selectors used only by search) in `app.css`.
  - Associated unit tests and Playwright specs covering search behavior must
    be removed or updated to assert the new, smaller surface (test-first:
    write/update failing tests asserting search is gone before removing the
    code).
  - **Backend is NOT touched**: `/api/spotify/search` and any local search
    backend endpoint stay exactly as they are — no backend route, handler,
    or backend test changes. This is a frontend-only removal.
  - This is the one explicit, named exception to "cosmetic/structural only."
    No other feature/view/hook removal is in scope.

**Navigation changes (part of the same named exception)**:
- Main nav becomes, in order: Home, Now Playing, **Spotify** (renamed from
  "Library"), Local. This is a label-only rename: the underlying view key
  (`"library"`), routing, and `libraryView`/`localLibraryView` functions keep
  their current identifiers/structure — only the display text users see
  changes from "Library" to "Spotify". Update tests that assert the visible
  label; do not change the `view` key naming internally unless strictly
  necessary for the label text itself.
- The Search tab is dropped from the nav entirely (was previously between
  Library and Local in `VIEWS`).

**Preserved exactly** (no behavior change):
- Home redesign card order (Spotify, Local, AirPlay) and all Home
  behavior/recent-history workflow (`/api/home/recent`).
- Source-agnostic Hub/generic-transport architecture; no source-identity
  branching introduced or removed.
- All non-search production Playwright coverage.
- Test-first development; all application tests mock external I/O.
- esbuild as the production bundler; no source maps in production output;
  `backend/web/dist/` remains the only thing the server serves in
  production.

**Out of scope** (per constitution/AGENTS.md boundaries, unchanged):
- MPD, Subsonic, backend health, and playback application behavior.
- Any backend route/handler changes, including backend search endpoints.
- Deployment tooling.

## Grounded constraints

- `backend/web/scripts/verify-release.mjs` defines
  `APPROVED_PRODUCTION_LIMITS` as a checked-in release-policy constant,
  explicitly documented as not recalculated from the build under test;
  raising it requires an explicit, reviewed, source-controlled edit to that
  file (and the limits asserted in `tests/verify-release.test.js`).
- `backend/web/tests/build-production.test.js` has a production-bundle
  content assertion (`assert.match(javascript, /id:"spotify".*id:"local".*id:"airplay"/)`)
  that must continue to pass — Home source order is untouched by this
  feature.
- `backend/web/scripts/build-production.mjs` is the canonical reproducible
  build; it must keep emitting exactly `app.css`, `app.js`, `index.html`,
  `manifest.json` with no source maps, byte-identical across repeated runs.
- Any reduction technique must be verified against real measured output
  (re-run `build-production.mjs` and measure via `verify-release.mjs`'s
  `measureReleaseSizes`/`formatSizeReport`), not estimated.

## Phase 4 clarification

- Active feature directory: `specs/011-restore-production-budget`.
- Active specification: `specs/011-restore-production-budget/spec.md`;
  `.specify/memory/spec.md` points to it for session restoration.
- The specification formalizes three independently testable outcomes:
  first targeting the existing production asset budget; removing only the main
  and Local Search UI surfaces while presenting Home, Now Playing, Spotify,
  Local in that order; and preserving all non-Search generated-client
  journeys.
- Its 11 functional requirements retain the existing limits as the primary
  target, require test-first mocked verification, prohibit changes to
  backend/search endpoint behavior and application playback behavior, and
  permit reviewed replacement limits only as an evidence-gated fallback.
- The specification quality checklist at
  `specs/011-restore-production-budget/checklists/requirements.md` passed
  all content, completeness, and readiness checks. No clarification markers
  remain.
- Phase 4 asked and integrated two clarifications: replacement budgets remain
  allowed within this feature, and they may be adopted only after all allowed
  reductions are attempted with the remaining measured overage and blocking
  constraints documented.
- Clarification confidence is >90%; no other implementation-material ambiguity
  remains. Planning must preserve the fallback approval/evidence gate rather
  than treating current measured output as an automatic new baseline.

## Next step

## Phase 5 Planning Decisions

- Design artifacts in `specs/011-restore-production-budget/` prescribe
  frontend-only removal of the two Search surfaces and exclusive dependencies.
- `library` remains the internal Spotify key; only its visible label changes.
- Tests establish four-item navigation and absent Search through existing
  same-origin mock fixtures. Production Playwright remains against `dist`.
- Existing limits are the initial gate. Replacement policy needs recorded
  permitted reductions, measurements, remaining overage, blocking constraints,
  and an explicit source-controlled review.
- Backend code/tests/routes, deployment tooling, MPD, Subsonic, backend health,
  adapters, Hub arbitration, and transport behavior are out of scope.

## Phase 6 Verification (/speckit.analyze)

- Ran the repo-local `speckit-analyze` skill (read-only) against `spec.md`,
  `plan.md`, `tasks.md`, `research.md`, `data-model.md`,
  `contracts/frontend-navigation-and-release.md`, `quickstart.md`, and
  `constitution.md` (v1.1.0). Cross-checked referenced source files
  (`app.js`, `views/search-view.js`, `views/library-view.js`,
  `hooks/use-browse-collections.js`, `hooks/use-local-browse.js`,
  `helpers/browse-helpers.js`, `helpers/local-browse-helpers.js`,
  `scripts/verify-release.mjs`, and all `tests/*`) against the plan/tasks
  descriptions; all exist and match.
- **Findings**: Zero CRITICAL, zero HIGH. Three LOW findings:
  1. `plan.md`'s Source Code tree omitted `browse-helpers.test.js` and
     `local-browse-helpers.test.js`, which T006/T007 modify.
  2. `spec.md` FR-008 ("readable and maintainable") lacked a measurable
     acceptance check.
  3. `tasks.md` T024 did not explicitly tie its scope review to FR-008
     (lint/format) or to FR-007/SC-005 (no backend test suite changes).
- **Remediation applied** (Phase 6 edit authority, directly in `plan.md` and
  `tasks.md`, plus `spec.md` for the FR-008 wording):
  1. `plan.md` Source Code tree now lists all five affected test files.
  2. `spec.md` FR-008 now requires passing `npm run lint` / `npm run format`
     and scope review confirming no merged units, as the measurable backing
     for "readable and maintainable."
  3. `tasks.md` T024 now explicitly confirms the FR-008 lint/format gates and
     that no backend route/handler/test changes were made or needed
     re-running (FR-007, SC-005), in addition to its existing scope-contract
     review.
- Coverage: 100% of functional requirements (FR-001–FR-011), production asset
  requirements (PAR-001–PAR-004), and success criteria (SC-001–SC-005) map to
  at least one task. No ghost tasks (every task maps to Setup/Foundational
  scaffolding or a requirement). No constitution (MUST) violations; Principles
  I–V remain satisfied as stated in `plan.md`'s Constitution Check.
- **GO/NO-GO**: **96% confidence, GO.** Rationale: zero CRITICAL/HIGH
  findings, full requirement-to-task coverage, no architectural or
  constitutional conflicts, and all LOW findings were remediated and
  reverified in this same phase. The residual 4% reflects ordinary
  implementation-time risk (e.g., the real measured bundle reduction from
  Search removal may still require the evidence-gated T014 fallback), not an
  unresolved planning defect.

## Next Step

Phase 6 is complete and the confidence threshold (>=90%) is met. Start a new
session, select **GPT-5.6 (Sol)**, and run `/speckit.implement`.
