# Context Snapshot — Esbuild Production Build Specification

**Feature intent:** Install and implement esbuild as the mandated production
bundler/minifier for the Countertop Streamer frontend, per Constitution
v1.1.0 Principle V.

## User Intent

Start a new Spec-Kit feature to add an esbuild production build pipeline for
`backend/web/` (the Preact touch UI). The prior
`005-frontend-separation-concerns` feature is complete and no longer active;
its conversation-specific context has been purged from this file. Its
artifacts remain on disk at `specs/005-frontend-separation-concerns/` as a
historical record (not deleted), per explicit user instruction.

## Current Architecture Snapshot (as of Discovery)

- `backend/web/` is served directly, unbundled, by Starlette's `StaticFiles`
  mount at `/assets` (`backend/app/main.py`), pointed at `backend/web/`. No
  bundler exists today.
- Source layout (post-005 decomposition): `app.js` (thin composition root),
  `hooks/` (stateful concern hooks), `helpers/` (pure per-concern helpers),
  `views/` (screen/shared presentational modules), `app.css`.
- Preact is vendored manually: `package.json`'s `vendor` script copies
  `node_modules/preact/dist/preact.module.js` and
  `node_modules/preact/hooks/dist/hooks.module.js` into `backend/web/vendor/`
  (stripping sourcemap comments and rewriting the hooks import specifier);
  app code imports from `./vendor/*.module.js`.
- Test infra: Node's built-in test runner for colocated `tests/*.test.js`
  (per-concern helper/view unit tests) and Playwright for
  `tests/now-playing.spec.js` (E2E against a live dev-mode server).
  `package.json` scripts: `test:unit`, `test:e2e`, `test`, `lint`, `format`,
  `check`. No build/bundle script exists yet.

## Non-Negotiable Constraints

- Follow `constitution.md` v1.1.0, in particular Principle V: esbuild MUST
  bundle and minify production frontend JS and CSS from documented entry
  points; the deployed server MUST serve only build outputs, never dev source
  modules; production output MUST omit source maps; the build MUST be
  reproducible via a package script and run in CI/pre-deploy; esbuild MUST
  NOT run in the kiosk browser; every change MUST state raw/gzip sizes
  against a baseline/budget and run automated browser verification against
  the built assets.
- Test-first development is mandatory (Principle I); external I/O stays
  mocked.
- Preserve source-agnostic transport controls (Principle II), layering
  (Principle III), and same-origin artwork/secret constraints (Principle VI).
- Keep the Raspberry Pi 3B+/1 GB resource budget in mind.

## Intent Lock (confirmed with user)

1. **Dev mode — unchanged.** `backend/app/main.py` continues serving raw,
   unbundled ES modules directly from `backend/web/*.js` (`app.js`, `hooks/`,
   `helpers/`, `views/`) for local dev and the existing Node/Playwright test
   suites. esbuild output is only used for production deployment.
2. **Output location — `backend/web/dist/`.** esbuild writes bundled/minified
   JS and CSS into a new `backend/web/dist/` directory. `backend/web/` source
   files remain the single source of truth; nothing is overwritten in place.
   The `/assets` `StaticFiles` mount in `backend/app/main.py` switches to
   serve `dist/` instead of `backend/web/` only when a production-style
   env/config flag is set (exact flag name/mechanism deferred to planning).
3. **Preact vendoring — retired in favor of esbuild bundling.** esbuild
   resolves `preact` and `preact/hooks` directly from `node_modules` at
   build time. The manual `vendor` npm script and the `backend/web/vendor/`
   copied files are removed; dev-mode imports are updated accordingly (exact
   dev-mode Preact source — import map, dev-only vendor copy, or other
   mechanism — deferred to planning, but must not require a browser-side
   bundler).
4. **Scope — JS and CSS.** esbuild bundles/minifies both the JS entry point
   (`app.js` and its module graph) and `app.css` into `dist/`. No source maps
   in the production output.
5. **Size budget — approved production-only limits.** Release verification
   measures only generated `dist/app.js` and `dist/app.css` against checked-in
   raw/gzip limits. The first deterministic build establishes the initial
   limits: JavaScript 33,659 raw / 12,365 gzip bytes and CSS 11,512 raw /
   3,271 gzip bytes. Development-source size is not part of this production
   resource gate. Raising a limit requires an explicit source-controlled
   change.
6. **Build verification — reuse existing Playwright suite.** The existing
   `tests/now-playing.spec.js` E2E suite is run a second time against a
   server instance configured to serve `backend/web/dist/` (production mode),
   in addition to its existing dev-mode run, as part of CI/pre-deploy. No new
   dedicated smoke-test suite is added (YAGNI/DRY — avoids duplicate test
   maintenance).
7. **005 cleanup — keep as history, purge only the live pointers.**
   `specs/005-frontend-separation-concerns/` is NOT deleted; it remains on
   disk as a record of completed work. Only `.specify/memory/` and
   `AGENTS.md` pointers to it as the *active* feature are purged/repointed.

## Explicitly Deferred / Open (NOT decided in Discovery)

- Exact production-flag mechanism for switching the `/assets` mount between
  `backend/web/` (dev) and `backend/web/dist/` (production) — env var,
  config file setting, or CLI flag.
- Exact esbuild invocation/config (CLI flags vs. a small `esbuild.config.*`
  script), and where the npm script(s) live (e.g. `build`, `build:prod`
  names).
- Dev-mode replacement mechanism for Preact now that `vendor/` is retired
  (e.g. an import map, a dev-only copy step, or another approach) — must
  keep dev mode bundler-free per decision 1.
- Exact production size limits (resolved after the first deterministic build;
  see the 2026-11-04 amendment below).
- CI wiring specifics for running the shared release-verification command
  (e.g. a new CI job vs. extending an existing one).

## Phase State

Phase 1 anchor is complete: `constitution.md` (v1.1.0) was read and its
Immutable Laws acknowledged for this feature. Phase 2 Discovery is complete:
intent was explicitly confirmed with the user (see Intent Lock above).

## Phase 3 Definition (complete)

- The canonical feature specification is
  `specs/006-esbuild-production-build/spec.md`.
- The completed specification quality checklist is
  `specs/006-esbuild-production-build/checklists/requirements.md`.
- No Phase 3 clarification markers remain. The intentionally deferred
  implementation choices remain in the specification assumptions and should
  be critically examined during Phase 4.

## Phase 4 Investigation (complete)

Five clarifications were accepted and integrated into
`specs/006-esbuild-production-build/spec.md`:

1. The raw and gzip size limits are enforced for each generated JavaScript and
   CSS output; exceeding any corresponding approved limit fails release
   verification. The original source-relative interpretation was superseded
   by the 2026-11-04 production-only amendment below.
2. A production asset set is valid at startup only when its deterministic
   build-completion manifest and every output declared by that manifest exist.
3. Unchanged inputs must produce byte-for-byte identical generated files,
   including the manifest.
4. One shared release-verification command must run in both CI and the
   documented pre-deployment workflow, enforcing the production build, size
   limits, and built-asset browser checks.
5. Builds use a clean staging location and replace `backend/web/dist/` only
   after successful completion; a failed build preserves the last valid asset
   set and returns a clear failure signal.

Clarification confidence is above 90%. Remaining choices are implementation
details appropriate for planning: production-mode configuration mechanics,
esbuild configuration shape and script names, the unbundled dev-mode Preact
resolution mechanism, concrete production limits, and CI job layout.

## Phase 5 Planning (complete)

- The implementation plan is `specs/006-esbuild-production-build/plan.md`;
  its research, data model, asset-delivery contract, and quickstart are beside
  it.
- A checked-in Node ESM script using esbuild's API creates a deterministic
  manifest and safely stages/replaces `backend/web/dist/`.
- `COUNTERTOP_PRODUCTION_ASSETS` explicitly selects production mode. FastAPI
  validates `manifest.json` and every declared output before it mounts assets,
  and cannot fall back to development modules.
- Development retains raw browser modules through an import map and a
  development-only static mount of installed Preact modules. Production bundles
  Preact and does not expose that mount.
- Planning measured first-party development sources as JavaScript 44,773 raw /
  10,412 gzip bytes and CSS 14,608 raw / 3,487 gzip bytes. These figures are
  retained as historical planning measurements, not release limits.
- No existing CI workflow was found. The plan adds GitHub Actions wiring for
  the shared release-verification command plus backend checks.

## Next Phase

## Phase 5 Task Generation (complete)

- `specs/006-esbuild-production-build/tasks.md` contains 26 dependency-ordered
  tasks: 9 setup/foundation, 5 US1, 4 US2, 5 US3, and 3 cross-cutting tasks.
- Tasks require tests to fail before every build, server, or release-gate
  implementation; they keep the existing browser suite mock-only in both
  asset modes.
- The planned MVP is Phases 1-3: staged production build plus validated
  production asset serving and browser coverage.

## Phase 6 Verification (complete)

- `/speckit-analyze` (repo-local, read-only) cross-referenced `spec.md`,
  `plan.md`, and `tasks.md` against `constitution.md` v1.1.0. Result: 0
  CRITICAL, 0 HIGH, 3 LOW findings; no constitution violations; 19/19
  functional/production-asset/buildable-success-criteria requirements map to
  at least one task (18 directly, FR-009 indirectly via the reused Playwright
  suite).
- Remediation applied directly to `tasks.md` for all three LOW findings
  (Phase 6 owns remediation per the spec-kit lifecycle; the sub-skill itself
  stays read-only and only reports):
  1. T002 reworded from "script directories" to name the two concrete script
     file placeholders (`build-production.mjs`, `verify-release.mjs`), matching
     the Project Structure tree in `plan.md`.
  2. T025 now explicitly directs verifying `backend/web/dist/` is already
     covered by the existing pathless `dist/` `.gitignore` pattern (e.g. via
     `git check-ignore`) instead of assuming a new `.gitignore` line is
     needed.
  3. T014 now explicitly notes it doubles as the FR-009 (preserved transport
     controls/artwork/secret-handling behavior) regression check, since it
     reruns the existing, unmodified Playwright/contract suites against the
     production asset set.
- No edits were needed in `spec.md`, `plan.md`, `data-model.md`,
  `contracts/production-assets.md`, `research.md`, or `quickstart.md`; the
  LOW findings were tasks.md wording/traceability gaps only.
- **Confidence: 97%** (post-remediation at that time). This score is
  superseded and no longer authorizes implementation after the 2026-11-04
  requirement amendment below.

## Phase 7 Discovery and Production-Budget Amendment (2026-11-04)

- Implementation produced deterministic assets measuring JavaScript 33,659
  raw / 12,365 gzip bytes and CSS 11,512 raw / 3,271 gzip bytes.
- The source-relative JavaScript gate failed because the production bundle
  embeds Preact while the first-party development-source baseline excluded it:
  12,365 gzip bytes versus the 10,497-byte source measurement observed during
  implementation.
- The user clarified that the resource gate is concerned only with production.
  `spec.md`, `plan.md`, `research.md`, `data-model.md`, the production-assets
  contract, `quickstart.md`, and `tasks.md` now consistently define checked-in
  approved production limits rather than development-source comparisons.
- T019, T020, and T022 are reopened because their implementation/tests/docs
  still reflect the superseded source-baseline model. T023 and T026 remain
  pending. No implementation code was changed as part of this amendment.

## Phase 6 Re-Verification (2026-11-04, fresh session, post-amendment)

A new session ran `/speckit-analyze` fresh against the amended artifacts
(`spec.md`, `plan.md`, `tasks.md`, `data-model.md`, `research.md`,
`contracts/production-assets.md`, `quickstart.md`, `constitution.md` v1.1.0),
not resuming the invalidated 97% Phase 6 result. Findings:

- **0 CRITICAL.** No constitution violations: Principle V permits comparing
  production output against "the prior approved baseline or a declared
  budget," so the in-flight migration to checked-in fixed limits was never a
  MUST violation.
- **1 HIGH (F1, resolved).** `quickstart.md`/`backend/README.md` already
  documented the checked-in fixed approved limits (JS 33,659/12,365; CSS
  11,512/3,271 bytes), but `backend/web/scripts/verify-release.mjs` (T020)
  still measured a dynamic source-concatenation "baseline" instead — the
  shipped gate did not match documented behavior. **Remediated**: rewrote
  `verify-release.mjs` and `verify-release.test.js` (T019/T020) to use
  `APPROVED_PRODUCTION_LIMITS` exclusively; a live `npm run build:production`
  now measures exactly 33,659/12,365 (JS) and 11,512/3,271 (CSS), matching the
  checked-in numbers precisely.
- **1 MEDIUM (F2, resolved).** T021's CI wiring (`verify:release` in
  `.github/workflows/verify.yml`) was checked off before the gate logic it
  invoked (T020) was spec-compliant. Resolved as a consequence of the F1 fix;
  `npm run verify:release` now runs the real checked-in-limit gate in CI.
- **1 MEDIUM (F3, resolved).** Terminology drift ("baseline" in code/tests vs.
  "checked-in approved production limit" in spec/plan/data-model). Renamed to
  `approvedLimit`/`assertWithinApprovedLimits`/`APPROVED_PRODUCTION_LIMITS`
  throughout `verify-release.mjs` and its test file; no "baseline" references
  remain under `backend/web/`.
- **1 LOW (F4, no action).** FR-008/PAR-002 overlap is the intended
  general-FR/specific-PAR template split, not true duplication.
- **1 LOW (F5, resolved).** T019's rewritten test file fully replaces the old
  source-baseline assertions rather than extending them alongside the new
  fixed-limit assertions.

Coverage: 19/19 functional/production-asset/success-criteria requirements map
to at least one task (100%). All 26 tasks in `tasks.md` are now checked
complete, including the four reopened by the 2026-11-04 amendment (T019,
T020, T022, T023) and the previously-pending cross-cutting tasks (T024, T025,
T026).

Verification performed after remediation (all green):
- `backend`: `make check` — 88/88 pytest, ruff lint/format clean.
- `backend/web`: `npm run test:unit` — 33/33 (node test runner).
- `backend/web`: `npm run test:e2e` (development source assets) — 15/15.
- `backend/web`: `npm run build:production` — deterministic staged build,
  canonical manifest, no source maps.
- `backend/web`: `npm run test:e2e:production` (built `dist/` assets) —
  15/15.
- `backend/web`: `npm run verify:release` — build + checked-in-limit size
  gate (JS 33,659/12,365, CSS 11,512/3,271, exactly at the approved limits) +
  production E2E, all passing.
- `backend/web`: `npm run lint` / `npm run format` — clean, including the new
  Node-global declarations added to `eslint.config.js` for `scripts/*.mjs`.
- `git check-ignore -v backend/web/dist/{app.js,app.css,index.html,manifest.json}`
  confirms the existing pathless `dist/` `.gitignore` pattern already covers
  generated output (no new `.gitignore` entry needed); `git ls-files` contains
  no tracked `*.map` files; retired `backend/web/vendor/*.js` is removed from
  the working tree.
- Final recorded quickstart results are in
  `specs/006-esbuild-production-build/quickstart.md` under "Recorded
  Quickstart Run."

**Confidence: 98%.** This supersedes and replaces the invalidated 97% score.
It is higher than the pre-amendment score because the gate is now verified
by passing, executed tests end-to-end (build, dual-mode browser suite,
release gate) rather than by static task/requirement mapping alone, and the
single HIGH finding that caused the invalidation (checked-in-limit
enforcement) is confirmed fixed and exercised. The residual 2% reflects that
physical-Pi hardware acceptance (Principle V's resource-budget validation
against real memory/CPU, per the Development Workflow gates) has not been run
in this session and remains a separate, required activity before deployment.

## Phase 7 Re-validation (2026-11-04)

- Re-ran the backend suite through the repository virtual environment:
  88/88 pytest tests passed and Ruff lint/format checks were clean.
- Re-ran `npm run check`: 33/33 unit tests and 15/15 development-asset
  Playwright tests passed; ESLint and Prettier checks were clean.
- Re-ran `npm run verify:release`: the 15/15 production-asset Playwright tests
  passed and generated sizes remained exactly 33,659/12,365 bytes for
  JavaScript and 11,512/3,271 bytes for CSS (raw/gzip).
- Added missing Python generated-artifact exclusions to `.gitignore` and
  removed previously tracked `__pycache__` and package `*.egg-info` output
  from the working tree.

## Next Phase

The Phase 7 mandatory entry gate is cleared: a fresh `/speckit-analyze`
session has run post-amendment, all findings (1 HIGH, 2 MEDIUM, 2 LOW) are
remediated and verified, and the new confidence score (98%) exceeds the
required 90% threshold. Implementation work for `006-esbuild-production-build`
is complete (26/26 tasks). Remaining before this feature is considered
deployed: physical Raspberry Pi 3B+ acceptance testing (Principle V budget
validation against `free -m`/`pw-top`) and committing the working-tree
changes (left uncommitted per the git-operation protocol; the user must
stage and commit).
