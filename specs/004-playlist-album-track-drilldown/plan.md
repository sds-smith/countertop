# Implementation Plan: Playlist and Album Track Drill-Down

**Branch**: `004-playlist-album-track-drilldown` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/004-playlist-album-track-drilldown/spec.md`

## Summary

Add a Spotify-only collection-detail API and Preact drill-down view for playlist
and album cards. The backend will normalize bounded 25-entry pages, preserve
upstream ordinals for contextual offsets, and use the existing bounded TTL/LRU
cache and same-origin artwork proxy. The frontend will retain the current
origin browse state in memory while a fresh drill-down visit loads pages, then
will call the existing Spotify playback boundary with a validated optional
offset. Direct card play and source-agnostic transport remain unchanged.

## Technical Context

**Language/Version**: Python 3.11+; JavaScript ES modules on Node 20+  
**Primary Dependencies**: FastAPI, Pydantic, Spotipy, Preact, Playwright  
**Storage**: In-process `BoundedTTLCache` only; no persistent feature storage  
**Testing**: pytest/pytest-asyncio; Node test runner; Playwright with routes/WebSocket mocks  
**Target Platform**: Raspberry Pi 3B+ (1 GB), Linux backend, Chromium kiosk at 800x480  
**Project Type**: Existing static frontend plus Python web service  
**Performance Goals**: At most 25 new rows and one collection image per page request; no duplicate in-flight page request or unbounded collection fetch  
**Constraints**: Mock-only automated external I/O; same-origin artwork only; bounded cache (256 entries); preserve current transport and Now Playing behavior; no new runtime dependency or client-side router  
**Scale/Scope**: Two collection kinds, one drill-down view, four existing source/UI/test modules plus their current test suites

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- **Test-first (I): PASS with enforcement.** Every behavior change is preceded
  by a focused pytest, Node, or Playwright test task. Spotify and Soloist
  calls are represented by in-process fakes/routes only.
- **Pluggable source abstraction (II): PASS.** The feature does not alter
  `Source`, `Hub`, `can.*`, or generic `/api/control`. The Spotify-specific
  browse/play boundary remains behind the existing connected Soloist adapter.
- **Layering and DRY (III-IV): PASS.** `Browse` owns Spotify response
  normalization/caching, `main.py` validates and maps HTTP, `SoloistSource`
  owns its loopback command, and the frontend consumes normalized JSON. Shared
  card rendering gains an explicit open callback instead of duplicated cards.
- **Pi budget (V): PASS.** A fixed 25-entry page, no per-track images, short
  page TTL, current 256-entry LRU, and one active drill-down state bound DOM,
  cache, and request volume. No dependencies or pollers are added.
- **Secrets and artwork (VI): PASS.** The backend returns only proxy paths
  created by `spotify_artwork_path`; browser normalizers reject external art;
  errors stay generic.
- **Resilience (VII): PASS.** Loading, empty, unavailable, later-page retry,
  disabled-entry, artwork fallback, and play-failure states are explicitly
  implemented and exercised with mocks.

**Post-design re-check**: PASS. The research, normalized contract, data model,
and task ordering introduce no dependency, unbounded cache/page, secret
exposure, source-abstraction change, or live-I/O test requirement.

**Post-analysis re-check (Phase 6)**: PASS. `/speckit-analyze` found FR-006
("no Queue action on drill-down rows; existing Search Queue unchanged") had
no corresponding test task, violating Principle I. T009, T013, T014, and T032
were amended to add that coverage and to keep the new `DrillDownState`
naming distinct from the existing generic collection-request helpers in
`client-core.js`. No other constitution violation was found.

## Project Structure

### Documentation (this feature)

```text
specs/004-playlist-album-track-drilldown/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/frontend-api.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── browse.py                 # Normalized, cached collection detail pages
│   ├── main.py                   # Validated HTTP contracts and Spotify playback
│   └── sources/soloist.py        # Loopback contextual-play command
├── tests/
│   ├── unit/test_browse.py       # Pagination/normalization/cache tests
│   ├── unit/sources/test_soloist.py
│   └── contract/test_spotify_api.py
└── web/
    ├── app.js                    # Drill-down navigation and presentation
    ├── client-core.js            # Safe detail-response/state helpers, named
    │                             # apart from the existing generic
    │                             # collection-request helpers (DrillDownState)
    ├── app.css                   # Touch-sized detail/track-row layout
    └── tests/
        ├── client-core.test.js
        └── now-playing.spec.js   # Mocked end-to-end browse drill-down tests,
                                   # including Queue-action absence (FR-006)
```

**Structure Decision**: Extend the existing small FastAPI/Preact application
in place. Do not introduce a router, frontend build system, data store, or
generic source capability because collection browsing and contextual Spotify
playback belong to the existing Spotify boundary.

## Complexity Tracking

No constitution violations require justification.

## Implementation Status

Phases 1-5 and automated verification are complete. The implementation adds
only the modules listed in this manifest, keeps external I/O mocked, and
preserves the generic source/control boundaries. The full Python suite, Ruff,
frontend unit and Playwright suites, ESLint, and Prettier pass. Pi 3B+ resource
and physical layout acceptance remains a target-hardware check.
