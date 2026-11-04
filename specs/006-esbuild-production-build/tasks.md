# Tasks: Esbuild Production Build

**Input**: Design documents from `/specs/006-esbuild-production-build/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/production-assets.md`, and `quickstart.md`

**Tests**: Tests are required for every behavior and deployment change. Write
each test or automated verification first, observe it fail, then implement the
smallest change that makes it pass. All browser external I/O remains mocked.

## Phase 1: Setup

**Purpose**: Install the reproducible production build tool without changing
the existing development asset path.

- [X] T001 Add the pinned `esbuild` development dependency and production/release script placeholders in `backend/web/package.json` and `backend/web/package-lock.json`
- [X] T002 [P] Add the planned production-build and release-verification script file placeholders (`build-production.mjs`, `verify-release.mjs`) in `backend/web/scripts/`

---

## Phase 2: Foundational Build Infrastructure

**Purpose**: Establish the staged, deterministic production asset set required
by production serving and release verification.

**Checkpoint**: A build can create a valid `dist/` asset set while preserving
the prior set after a failed build.

- [X] T003 [P] Write failing deterministic-build, manifest, no-source-map, and failed-rebuild-preservation tests in `backend/web/tests/build-production.test.js`
- [X] T004 [P] Write failing development-import-map and production-bundle browser asset assertions in `backend/web/tests/now-playing.spec.js`
- [X] T005 Implement the staged esbuild build, canonical manifest validation, and rollback-safe `dist/` replacement in `backend/web/scripts/build-production.mjs`
- [X] T006 Update Preact imports and add the development-only import map in `backend/web/app.js`, `backend/web/hooks/*.js`, `backend/web/views/*.js`, and `backend/web/index.html`
- [X] T007 Parameterize raw-source versus `dist/` static hosting and add the production E2E script in `backend/web/playwright.config.js` and `backend/web/package.json`
- [X] T008 Remove the manual vendor script and retired files in `backend/web/package.json` and `backend/web/vendor/`
- [X] T009 Run and record the initially failing then passing build and browser checks from `backend/web/tests/build-production.test.js` and `backend/web/tests/now-playing.spec.js`

---

## Phase 3: User Story 1 - Use the Production Interface (Priority: P1) MVP

**Goal**: Run the existing touch interface safely from validated built assets,
without exposing development modules in production.

**Independent Test**: Construct the FastAPI app in production mode with a
valid temporary manifest/output set; confirm `/` and `/assets/app.js` resolve
from that set, source modules do not resolve, and incomplete output prevents
startup. Run the shared Playwright journey against `dist/`.

- [X] T010 [P] [US1] Write failing production-mode, missing/invalid-manifest, and dev-source-non-serving contract tests in `backend/tests/contract/test_status_and_static_api.py`
- [X] T011 [P] [US1] Write failing boolean environment-setting coverage for `COUNTERTOP_PRODUCTION_ASSETS` in `backend/tests/unit/test_config.py`
- [X] T012 [US1] Add the `COUNTERTOP_PRODUCTION_ASSETS` Pydantic setting in `backend/app/config.py`
- [X] T013 [US1] Implement strict production manifest/output validation, production landing-page selection, and development-only Preact module mounting in `backend/app/main.py`
- [X] T014 [US1] Run the production server contract tests and `npm run test:e2e:production`, retaining only mocked Playwright API and WebSocket traffic; this run is also the FR-009 regression check, since the unmodified existing journey exercises transport controls, artwork, and secret handling against the production asset set

---

## Phase 4: User Story 2 - Produce a Repeatable Release Asset Set (Priority: P1)

**Goal**: Let maintainers create the complete optimized frontend set through
one documented command with byte-identical results for unchanged inputs.

**Independent Test**: From a clean frontend install, run
`npm run build:production` twice; compare every generated file byte-for-byte,
verify the manifest declares all outputs, and verify no source map or raw
source module is produced.

- [X] T015 [P] [US2] Extend reproducibility and output-content failure coverage for two clean builds in `backend/web/tests/build-production.test.js`
- [X] T016 [US2] Finalize deterministic esbuild flags, fixed output names, canonical manifest serialization, and complete stale-output replacement in `backend/web/scripts/build-production.mjs`
- [X] T017 [US2] Document the build command, output location, production environment switch, and invalid-output recovery in `backend/README.md` and `specs/006-esbuild-production-build/quickstart.md`
- [X] T018 [US2] Run the clean-install repeat-build and byte-comparison verification using `backend/web/package.json`

---

## Phase 5: User Story 3 - Guard the Pi Resource Budget (Priority: P2)

**Goal**: Enforce approved production-only raw/gzip limits and require the
built-asset browser journey before deployment.

**Independent Test**: Run the release command; inspect generated JS/CSS raw and
gzip sizes against their checked-in approved production limits, then
intentionally exceed each limit in its test fixture to confirm the command
fails.

- [X] T019 [P] [US3] Rewrite per-kind raw/gzip reporting and limit-failure tests for checked-in approved production limits in `backend/web/tests/verify-release.test.js`
- [X] T020 [US3] Replace source-baseline measurement with checked-in production limits, deterministic output/gzip measurement, size-limit failures, and production E2E orchestration in `backend/web/scripts/verify-release.mjs`
- [X] T021 [US3] Wire the shared release command into the frontend scripts and a CI workflow in `backend/web/package.json` and `.github/workflows/verify.yml`
- [X] T022 [US3] Document the mandatory local pre-deployment release gate, approved production limits and review policy, and CI behavior in `backend/README.md` and `specs/006-esbuild-production-build/quickstart.md`
- [X] T023 [US3] Run `npm run verify:release` and the CI-equivalent backend/frontend checks, reporting the raw/gzip results and preserving mock-only external I/O

---

## Phase 6: Polish and Cross-Cutting Validation

**Purpose**: Confirm all delivery paths remain clean, reproducible, and within
the documented appliance constraints.

- [X] T024 [P] Add the new build/verification scripts and tests to lint/format coverage in `backend/web/package.json` and `backend/web/eslint.config.js`
- [X] T025 [P] Verify ignored generated output and absence of tracked source maps or retired vendor artifacts using `.gitignore` and `backend/web/`, confirming `backend/web/dist/` is already covered by the existing pathless `dist/` pattern (e.g. via `git check-ignore backend/web/dist/app.js`) rather than assuming a new `.gitignore` entry is required
- [X] T026 Run the documented quickstart end-to-end and record final JS/CSS raw/gzip results in `specs/006-esbuild-production-build/quickstart.md`

## Dependencies and Execution Order

- **Setup (Phase 1)**: Starts immediately.
- **Foundational (Phase 2)**: Depends on setup and blocks all stories because
  every production behavior needs a reproducible asset set.
- **US1 (Phase 3)**: Depends on foundational output; establishes safe server
  selection and is the MVP production experience.
- **US2 (Phase 4)**: Depends on foundational output; finalizes the maintainer
  repeatability contract and documentation.
- **US3 (Phase 5)**: Depends on the production build/E2E path from Phases 2-4.
- **Polish (Phase 6)**: Depends on all stories.

### Parallel Opportunities

- T001 and T002 can proceed independently.
- T003 and T004 are separate test files and can be written in parallel.
- T010 and T011 are separate backend test files and can be written in parallel.
- T015 can be prepared while US1 server work completes.
- T019 and later lint/format coverage work are separate from application code.

## Parallel Example: User Story 1

```text
Task: "Write production static-serving contract failures in backend/tests/contract/test_status_and_static_api.py"
Task: "Write production setting failures in backend/tests/unit/test_config.py"
```

## Implementation Strategy

1. Complete setup and the staged build foundation first.
2. Deliver US1 and verify production serving plus the existing mocked browser
   journey before relying on it for deployment.
3. Complete US2's repeatability proof and maintainer documentation.
4. Add US3's release gate and CI wiring; only then is the build deployable.
5. Finish lint/format, ignored-artifact, and full quickstart validation.

All 26 tasks use the required checkbox, sequential ID, optional parallel, and
user-story label format. The MVP is Phases 1-3: the built interface safely
served by the backend and proven by existing browser coverage.
