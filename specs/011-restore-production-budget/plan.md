# Implementation Plan: Restore Production Bundle Budget

**Branch**: `011-restore-production-budget` | **Date**: 2026-11-11 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/011-restore-production-budget/spec.md`

## Summary

Remove only the main Spotify Search tab and Local Search sub-screen from the
Preact client while preserving readable module boundaries and all non-Search
behavior. Establish the reduced navigation contract in mocked tests before
deleting Search-only code/styles. Measure the deterministic esbuild output
against the existing release policy; replacement limits are evidence-gated.

## Technical Context

**Language/Version**: JavaScript ESM on Node.js >=20; Python 3.11 backend unchanged  
**Primary Dependencies**: Preact 10.27.2, esbuild 0.28.2, Playwright 1.56.1  
**Storage**: N/A; existing backend services and API contracts remain unchanged  
**Testing**: Node built-in test runner and Playwright with mocked same-origin I/O  
**Target Platform**: Chromium 120 kiosk on Raspberry Pi 3B+; Linux development/CI  
**Project Type**: Preact single-page client served by an existing FastAPI application  
**Performance Goals**: Pass checked-in raw/deterministic-gzip budgets; repeated builds byte-identical  
**Constraints**: No dependencies, bundlers, source maps, runtime CDNs, lazy loading, or splitting added; preserve readable module boundaries  
**Scale/Scope**: One client entry, four remaining primary destinations, and Search-only frontend code/tests/styles

**Frontend Build Impact**: `backend/web/scripts/build-production.mjs` bundles
and minifies `app.js` and `app.css` into `backend/web/dist/{app.js,app.css}`;
`index.html` and `manifest.json` complete the exact generated asset set.
Production serves only this set and excludes source maps. Initial limits are
JavaScript <=33,971 raw / <=12,455 deterministic gzip bytes and CSS <=15,622
raw / <=4,135 deterministic gzip bytes. `npm run verify:release` rebuilds,
measures, and runs Playwright against `dist`.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **I. Test-first / mocked I/O: PASS.** First add/update failing Node and
  Playwright assertions for the four-destination, no-Search surface. Existing
  route/WebSocket mocks remain; no service or hardware is contacted.
- **II. Source abstraction: PASS.** Do not modify adapters, Hub arbitration,
  transport, availability, or Home source-card behavior.
- **III. Layering: PASS.** Work is confined to the frontend/frontend tests;
  backend search routes, handlers, and tests are excluded.
- **IV. DRY / YAGNI: PASS.** Remove only Search-only code proven unreferenced
  after UI removal; retain separate named hooks, views, and helpers.
- **V. Production builds: PASS.** Preserve esbuild entry points, `dist`
  serving boundary, exact manifest, no source maps, deterministic builds, and
  built-asset browser verification. A budget change is never automatic.

**Post-design re-check: PASS.** Research, contracts, quickstart, and task
sequence preserve explicit release policy and prevent backend/playback changes.

## Project Structure

### Documentation (this feature)

```text
specs/011-restore-production-budget/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/frontend-navigation-and-release.md
└── tasks.md
```

### Source Code (repository root)
```text
backend/
├── app/                              # Unchanged API/source layers
├── tests/                            # Unchanged backend tests
└── web/
    ├── app.js                        # Navigation/view composition
    ├── app.css                       # Search-only styles removed
    ├── helpers/
    │   ├── browse-helpers.js         # Spotify Search-only normalizers removed
    │   └── local-browse-helpers.js   # Local Search-only normalizer removed
    ├── hooks/
    │   ├── use-browse-collections.js # Spotify Search-only state removed
    │   └── use-local-browse.js       # Local Search-only state removed
    ├── views/
    │   ├── library-view.js           # Spotify label / Local library-only UI
    │   ├── search-view.js            # Removed
    │   └── collection-detail-view.js # Search back-label branch removed
    ├── scripts/{build-production,verify-release}.mjs
    └── tests/{now-playing.spec,build-production.test,verify-release.test,
              browse-helpers.test,local-browse-helpers.test}.js
```

**Structure Decision**: Use the existing frontend structure. Production-facing
changes stay in `backend/web`; backend code/routes/tests, deployment tooling,
and serving boundary remain unchanged. Delete Search-only tests or replace them
with reduced-surface coverage while retaining every non-Search journey.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |
