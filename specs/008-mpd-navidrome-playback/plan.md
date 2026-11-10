# Implementation Plan: MPD + Subsonic (Navidrome) Playback

**Branch**: `008-mpd-navidrome-playback` | **Date**: 2026-11-10 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/008-mpd-navidrome-playback/spec.md`

## Summary

Replace the MPD placeholder with a loopback-only MPD adapter and add a standard-Subsonic library client for catalog browsing, MPD stream resolution, and same-origin artwork. The existing generic `Source`/`Hub` transport path remains unchanged. A parallel `/api/local/*` surface and source-selectable browse UI add local artists, albums, songs, playlists, detail views, search, and playback selection without changing Spotify or AirPlay behavior.

## Technical Context

**Language/Version**: Python >=3.11; JavaScript ES modules on Node >=20  
**Primary Dependencies**: FastAPI, httpx, pydantic-settings, websockets, Preact; add `python-mpd2` for the standard MPD protocol; existing esbuild/Playwright  
**Storage**: In-memory bounded TTL caches only; no persistent application store  
**Testing**: pytest + pytest-asyncio with mocked MPD/httpx I/O; Node test runner; Playwright source-asset and production-asset suites  
**Target Platform**: Raspberry Pi 3B+ Linux backend and Chromium kiosk (800x480)  
**Project Type**: FastAPI web service with a Preact single-page touch UI  
**Performance Goals**: Bounded catalog/artwork caching, non-blocking adapter monitoring, approved frontend size limits  
**Constraints**: Loopback-only MPD; backend-only credentials/authenticated URLs; HTTP only to loopback/private Subsonic targets; no Python audio decoding or media proxying; mock-only external I/O  
**Scale/Scope**: One appliance, three sources, standard Subsonic catalog browse/search/detail, and MPD queue replacement for selected local tracks

**Frontend Build Impact**: Keep `backend/web/app.js` and `backend/web/app.css` as esbuild entry points and `backend/web/dist/` as the sole production-served root. Source maps remain disabled. `npm run verify:release` must report JavaScript <=33,971 raw / 12,455 deterministic gzip bytes and CSS <=15,622 raw / 4,135 deterministic gzip bytes, then run Playwright with `COUNTERTOP_WEB_ASSET_ROOT=dist`.

## Constitution Check

*GATE: Passed before Phase 0 research and re-checked after Phase 1 design.*

- **Test-first**: Every task begins with a failing pytest, Node, or Playwright test. MPD sockets, Subsonic HTTP, artwork, and browser calls are fake/mocked; no hardware, credentials, or live servers are used.
- **Pluggable source**: `MpdSource` implements existing `Source` and publishes normalized `NowPlaying`; `Hub` and `/api/control/{cmd}` are not changed for MPD-specific control.
- **Layering/security**: `SubsonicClient` owns authenticated HTTP, `LocalBrowse` owns cache/selection, routes return safe DTOs, and Preact renders them. Artwork is fetched only through `/art/local/{cover_art_id}`.
- **YAGNI**: Preserve Spotify's provider-specific browse layer rather than redesign it. Reuse UI primitives only where shapes genuinely match. `python-mpd2` is the sole new dependency because custom MPD framing is more complex and less reliable.
- **Pi build discipline**: Add no runtime frontend dependency; bundle/minify through existing esbuild and run the frozen size gate plus built-asset verification.
- **Resiliency**: Validate both endpoint types before connecting; generate a per-request Subsonic token/salt; sanitize failures; bound cache/timeouts/backoff; expose dependency availability.

## Project Structure

### Documentation (this feature)

```text
specs/008-mpd-navidrome-playback/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ui-rendering.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── config.py
│   ├── main.py
│   ├── local_browse.py          # New local-library orchestration/cache
│   ├── subsonic.py              # New standard-Subsonic HTTP client
│   ├── artwork.py
│   └── sources/mpd.py
├── tests/
│   ├── contract/test_local_api.py
│   └── unit/
│       ├── sources/test_mpd.py
│       ├── test_config.py
│       ├── test_local_browse.py
│       ├── test_subsonic.py
│       └── test_artwork.py
└── web/
    ├── app.js
    ├── app.css
    ├── helpers/
    ├── hooks/
    ├── views/
    └── tests/
```

**Structure Decision**: Extend the existing backend/web application. `MpdSource` is the sole MPD protocol boundary. `SubsonicClient` and `LocalBrowse` form a separate backend-only library plane. Existing Spotify modules remain intact to avoid a risky provider abstraction.

## Complexity Tracking

No constitution violations require justification.
