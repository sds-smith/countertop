# Implementation Plan: Home Redesign and Wake Fix

**Branch**: `009-home-redesign-wake-fix` | **Date**: 2026-11-10 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/009-home-redesign-wake-fix/spec.md`

## Summary

Remove the static pre-mount loading shell from the DOM before Preact mounts, make
Home the default first navigation view, and turn Home into a source-agnostic
overview. A bounded in-memory backend `RecentHistory` service will normalize and
merge Spotify API history with session-observed MPD and AirPlay play events;
`/api/home/recent` will expose safe event DTOs. The Preact UI will render an
active-playback link, source-navigation rows, and attributed/replay-aware recent
cards without altering Hub arbitration or generic transport controls.

## Technical Context

**Language/Version**: Python >=3.11; JavaScript ES modules on Node >=20  
**Primary Dependencies**: FastAPI, Pydantic, Spotipy, httpx, Preact; existing esbuild and Playwright  
**Storage**: Bounded in-memory history only; no persistent application datastore  
**Testing**: pytest + pytest-asyncio with mocked external I/O; Node test runner; Playwright source and production-asset suites  
**Target Platform**: Raspberry Pi 3B+ Linux backend and Chromium kiosk (800x480)  
**Project Type**: FastAPI web service with a Preact single-page touch UI  
**Performance Goals**: At most 30 returned recent events, bounded session memory, no added runtime dependency, and production assets within approved limits  
**Constraints**: Preserve source-agnostic Hub/control behavior; do not persist history; no browser-visible secrets; all external I/O mocked in tests  
**Scale/Scope**: One appliance, Spotify/AirPlay/MPD sources, one Home route, one Home overview surface  

**Frontend Build Impact**: `backend/web/app.js` and `backend/web/app.css` remain
the esbuild entry points. `backend/web/dist/` is the sole production-served
asset root; maps remain disabled. `npm run verify:release` must report output
at or below JavaScript 33,971 raw / 12,455 gzip bytes and CSS 15,622 raw /
4,135 gzip bytes, then run Playwright with `COUNTERTOP_WEB_ASSET_ROOT=dist`.

## Constitution Check

*GATE: Passed before Phase 0 research and re-checked after Phase 1 design.*

- **Test-first**: Every behavior starts with a failing pytest, Node, or
  Playwright test. Tests fake Spotify, MPD, AirPlay metadata, WebSocket, and
  browser I/O; physical kiosk wake remains a documented manual check.
- **Pluggable sources**: `Hub` and `/api/control/{cmd}` stay source-agnostic.
  The event recorder observes normalized `NowPlaying` updates at the app
  composition boundary and never changes source arbitration or capabilities.
- **Layering and safety**: Backend owns event collection and DTO validation;
  FastAPI exposes safe same-origin data; Preact normalizes and renders it.
  Existing authentication and artwork boundaries remain untouched.
- **YAGNI**: Use a bounded session-memory service and one aggregate endpoint,
  not a database, per-source endpoint set, or a new UI framework.
- **Production discipline**: esbuild bundles/minifies only `app.js` and
  `app.css` into `backend/web/dist/`; source maps are absent. Run all automated
  tests before `npm run verify:release`, record raw/gzip measurements, and
  browser-verify built assets.

## Project Structure

### Documentation (this feature)

```text
specs/009-home-redesign-wake-fix/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)
```text
backend/
├── app/
│   ├── browse.py                 # Spotify catalog/history normalization
│   ├── recent_history.py          # New bounded session recent-event service
│   ├── main.py                   # Composition root and HTTP routes
│   ├── hub.py                    # Existing generic source arbitration
│   └── sources/                  # Existing normalized source adapters
├── tests/
│   ├── unit/                     # Service and source/lifecycle tests
│   └── contract/                 # FastAPI DTO and static serving tests
└── web/
    ├── app.js                    # Preact composition and view routing
    ├── app.css                   # Existing visual system and Home styles
    ├── helpers/                  # Safe browser DTO normalization
    ├── hooks/                    # Home collection and connection state
    ├── views/                    # Home/card/shared presentation
    ├── tests/                    # Node and Playwright coverage
    └── scripts/                  # esbuild/release-size verification
```

**Structure Decision**: Retain the existing layered FastAPI/Preact monorepo.
Add only `backend/app/recent_history.py`; extend existing Browse, LocalBrowse,
composition-route, frontend hook/helper/view, and test seams rather than
creating a second Home application or per-source frontend implementations.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |

## Implementation Status

Phase 7 implementation is complete through T040. Backend and frontend unit
checks and source/production Playwright suites pass. T041 remains blocked
because the Phase 6 frozen production budgets were already below the
unmodified branch output. T042 remains a physical Raspberry Pi acceptance
step. Exact measurements and commands are recorded in `quickstart.md`.
