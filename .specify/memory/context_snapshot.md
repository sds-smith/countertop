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
5. **Size budget — baseline from current combined size.** The baseline is
   the current combined byte size of first-party `backend/web` JS and CSS
   (`app.js`, `hooks/*.js`, `helpers/*.js`, `views/*.js`, `app.css`),
   excluding vendored Preact and test files, measured fresh during planning.
   The esbuild production bundle's raw and gzip sizes MUST be reported and
   compared against this baseline (expected well under it, since minification
   removes whitespace/comments and tree-shakes unused code).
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
- Exact freshly-measured baseline byte figures (to be measured against the
  current `backend/web` tree during planning, not assumed from the prior
  005 baseline of 44,850 bytes, since the tree has changed since then).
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

1. The raw and gzip size baselines are enforced release limits for each
   generated JavaScript and CSS output; exceeding any corresponding baseline
   fails release verification.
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
resolution mechanism, concrete baseline measurements, and CI job layout.

## Next Phase

Phase 4 Investigation is complete. Begin Phase 5 planning only in a new
session with GPT-5.6 (Terra) by confirming that you want to proceed to
`/speckit.plan`.
