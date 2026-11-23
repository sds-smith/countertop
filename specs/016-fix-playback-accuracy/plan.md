# Implementation Plan: Fix Playback Accuracy

**Branch**: `016-fix-playback-accuracy` | **Date**: 2026-11-23 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/016-fix-playback-accuracy/spec.md`

## Summary

Make Spotify live state and history Countertop-device-only, preserve frontend elapsed-time extrapolation across non-position state broadcasts, align range track fills with their thumbs, and version AirPlay artwork URLs. The backend will expose source-neutral playback freshness and track-identity metadata through the existing WebSocket state contract; source adapters retain source-specific identity detection. Preact will use the metadata to preserve or replace its elapsed-time anchor deterministically.

## Technical Context

**Language/Version**: Python 3.11 backend; JavaScript ES modules with Preact 10 frontend
**Primary Dependencies**: FastAPI, websockets, python-mpd2, Spotipy; Preact, esbuild, Playwright
**Storage**: In-memory bounded recent history; AirPlay artwork file; no schema migration
**Testing**: pytest/pytest-asyncio, Node built-in test runner, Playwright
**Target Platform**: Linux/Raspberry Pi 3B+ backend and Chromium 120 kiosk
**Project Type**: Web application (FastAPI WebSocket/API plus Preact kiosk UI)
**Performance Goals**: Smooth client-side elapsed extrapolation between source updates; artwork refresh within one published state update
**Constraints**: No new runtime dependency; source-agnostic hub transport; mocked CI tests; manual target-Pi evidence required for Spotify and MPD volume behavior
**Scale/Scope**: Three source adapters, one state WebSocket, bounded 30-entry session history, two range controls

**Frontend Build Impact**: Bundle `backend/web/app.js` and `backend/web/app.css` with `backend/web/scripts/build-production.mjs` to `backend/web/dist/`. The production manifest permits only `index.html`, `app.js`, and `app.css`, without source maps. Record raw and gzip sizes before and after the change; neither JavaScript nor CSS may grow more than 5% without an approved exception. Run Playwright against `COUNTERTOP_WEB_ASSET_ROOT=dist`.

## Constitution Check

*GATE: Passed before research and rechecked after design.*

- **I. Test-first development**: Tasks require failing pytest, Node, and Playwright coverage before implementation; external Soloist, AirPlay, MPD, and browser I/O remain mocked. A separate target-hardware check documents the MPD/Spotify volume symptom.
- **II. Pluggable source abstraction**: Spotify `is_active` interpretation remains in `SoloistSource`; AirPlay artwork generation remains in `AirPlaySource`; the hub consumes only `NowPlaying` and does not branch on source identity.
- **III. Layering**: Adapters publish state, the shared state DTO crosses the WebSocket, and the hook/view presents it. No frontend wire-format parsing or direct adapter coupling is introduced.
- **IV. DRY/YAGNI**: Add only shared playback freshness/track metadata needed by the existing state flow. Do not add persistence, new sources, or mixer behavior.
- **V. Production builds**: Existing esbuild entry points and generated asset-only serving remain unchanged. Build-size evidence and built-asset browser coverage are mandatory.

## Project Structure

### Documentation (this feature)

```text
specs/016-fix-playback-accuracy/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/playback-state.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── main.py
│   ├── recent_history.py
│   └── sources/
│       ├── base.py
│       ├── soloist.py
│       ├── airplay.py
│       └── mpd.py
├── tests/
│   ├── contract/
│   └── unit/
└── web/
    ├── hooks/use-playback-connection.js
    ├── helpers/playback-helpers.js
    ├── views/now-playing-view.js
    ├── app.css
    ├── scripts/build-production.mjs
    └── tests/
```

**Structure Decision**: Preserve the existing FastAPI adapter -> hub -> API -> Preact layering. The feature changes only state DTOs, relevant adapters, history/API composition, frontend playback presentation, and their existing test suites.

## Complexity Tracking

No constitution violations or exceptions.
