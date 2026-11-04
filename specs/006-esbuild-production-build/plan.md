# Implementation Plan: Esbuild Production Build

**Branch**: `006-esbuild` | **Date**: 2026-10-31 | **Amended**: 2026-11-04 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/006-esbuild-production-build/spec.md`

## Summary

Add a deterministic esbuild production pipeline for the unbundled Preact
frontend. A Node build script bundles and minifies `app.js` and `app.css` into
a staged `backend/web/dist/`, copies the production HTML entry point, writes a
deterministic manifest, and replaces the prior output only after all steps
succeed. FastAPI selects that directory only when
`COUNTERTOP_PRODUCTION_ASSETS=true`, validating its manifest before serving it.
Development continues serving raw modules and resolves Preact with an import
map plus a development-only `node_modules` static mount.

## Technical Context

**Language/Version**: Python >=3.11; Node >=20; ES modules  
**Primary Dependencies**: FastAPI/Starlette, Preact 10, esbuild (new pinned dev dependency), Node standard library  
**Storage**: Filesystem-only production assets and JSON manifest; no database  
**Testing**: pytest/httpx TestClient, Node built-in test runner, Playwright, ESLint, Prettier, Ruff  
**Target Platform**: Linux Raspberry Pi 3B+ (1 GB RAM) and Chromium kiosk; Linux CI  
**Project Type**: Web application with a Python API/static server and browser frontend  
**Performance Goals**: Preserve current interaction behavior; emit smaller minified assets without runtime network dependency loading  
**Constraints**: Offline production UI; no source maps; byte-identical unchanged output; mock-only external I/O; no fallback to dev assets  
**Scale/Scope**: One frontend JS entry, one stylesheet, 19 first-party JS modules, three generated static files, existing browser journey reused twice  

**Frontend Build Impact**: esbuild bundles `backend/web/app.js` and
`backend/web/app.css` to `backend/web/dist/app.js` and
`backend/web/dist/app.css`; `index.html` and `manifest.json` complete the
generated set. Historical planning source measurements were JS 44,773 raw /
10,412 gzip bytes and CSS 14,608 raw / 3,487 gzip bytes. They are not release
limits because the production JavaScript embeds Preact while the first-party
source measurement excludes it. The initial approved production limits are
instead the first deterministic output: JS 33,659 raw / 12,365 gzip bytes and
CSS 11,512 raw / 3,271 gzip bytes. Raising any checked-in limit requires an
explicit source-controlled change.

## Constitution Check

**Pre-design gate: PASS**

- Tests for invalid/missing production assets, deterministic staged builds,
  absent maps/dev artifacts, and production Playwright execution are written
  and observed failing before their implementation.
- The change is limited to frontend delivery, settings, and static serving; it
  does not alter source adapters, transport capability decisions, control
  contracts, or same-origin artwork routes.
- `COUNTERTOP_PRODUCTION_ASSETS` selects an explicitly validated generated
  directory. Missing, malformed, or incomplete production output raises a
  clear startup error and never selects development output.
- esbuild runs at release build time, not in Chromium. The release command
  records output sizes and enforces checked-in production-only raw/gzip limits;
  production includes no source maps or manually copied Preact modules.
- Existing Playwright request and WebSocket mocks remain the only automated
  external I/O.

**Post-design gate: PASS**

The linked research, data model, asset-delivery contract, and quickstart define
the entry points, manifest validation, staged swap, size measurement, and dual
browser checks. No Constitution exception is needed.

## Project Structure

### Documentation (this feature)

```text
specs/006-esbuild-production-build/
├── plan.md
├── research.md
├── data-model.md
├── contracts/production-assets.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── config.py                 # Production-assets setting
│   └── main.py                   # Validated static root and mounts
├── tests/contract/
│   └── test_status_and_static_api.py
└── web/
    ├── app.js                    # JS esbuild entry point
    ├── app.css                   # CSS esbuild entry point
    ├── index.html                # Development HTML / production copy source
    ├── scripts/
    │   ├── build-production.mjs  # Staged deterministic build and manifest
    │   └── verify-release.mjs    # Approved production limits and production E2E
    ├── tests/
    │   ├── build-production.test.js
    │   └── now-playing.spec.js
    ├── playwright.config.js      # Dev/prod asset-root parameterization
    ├── package.json
    └── dist/                     # Ignored generated production assets

.github/workflows/
└── verify.yml                    # Backend checks plus required release gate
```

**Structure Decision**: Retain the existing `backend/` web application layout.
Build and verification orchestration stays in `backend/web/`; server-side mode
selection stays in `backend/app/`. No new service, framework, or persistence
layer is needed.

## Complexity Tracking

No Constitution violations.
