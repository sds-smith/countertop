# Implementation Plan: Library View and Browse

**Branch**: `003-library-view-and-browse` | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/003-library-view-and-browse/spec.md`

## Summary

Extend the existing Preact kiosk UI with persistent in-memory navigation for
Now Playing, Home, Library, and Search. Home, Library, and Search use the
already established same-origin Spotify browse contracts with explicit,
bounded fetches and distinct loading, empty, unavailable, and populated
states. Selecting an item plays it; track results can also queue.

Normalize Spotify browse artwork in the backend before it reaches the UI,
converting only approved CDN URLs into existing same-origin `/art/spotify`
proxy paths. Preserve the established WebSocket, health polling,
connection/reconnect overlay, idle/dim behavior, and capability-gated
source-agnostic transport behavior above the view switch.

## Technical Context

**Language/Version**: Python >=3.11; modern ECMAScript modules for the browser  
**Primary Dependencies**: FastAPI, httpx, Spotipy; vendored Preact 10; no new dependencies  
**Storage**: In-memory bounded TTL browse cache and artwork cache; no persistent storage  
**Testing**: pytest/pytest-asyncio, Node built-in test runner, Playwright, ESLint, Prettier  
**Target Platform**: Raspberry Pi 3B+ (1 GB) running Linux/Chromium kiosk; desktop CI  
**Project Type**: FastAPI web service with a static Preact single-page touch UI  
**Performance Goals**: Bounded results (50 collections, 30 recent, 10 per search group), no continuous browse polling, usable at 800x480 without horizontal scrolling  
**Constraints**: Same-origin artwork only; mock all automated external I/O; no credentials/error bodies in UI; preserve loopback/backend boundaries; 48px controls and WCAG AA contrast  
**Scale/Scope**: Four UI views, three browse collections plus explicit search, five existing Spotify endpoints; no router, on-screen keyboard, track drill-down, source behavior, or contract-shape change

## Constitution Check

| Principle | Gate | Status |
|---|---|---|
| I. Test-first development | Add failing backend unit and mocked browser/Node tests before implementation; no real Spotify, Soloist, Pi, or network I/O in automated tests. | Pass |
| II. Pluggable source abstraction | Browse is explicitly Spotify-content specific; playback transport remains capability-gated and source-agnostic. No source interface changes. | Pass |
| III. Separation of concerns | Spotify wire data remains normalized in `app/browse.py`; browser consumes established JSON only. | Pass |
| IV. DRY and YAGNI | Reusable client-core helpers and shared browse card/state rendering prevent per-view copies; no router or speculative drill-down/keyboard. | Pass |
| V. Resource conscious | Reuse vendored Preact; lazy-load bounded images; no dependencies, polling, or unbounded DOM/cache additions. | Pass |
| VI. Secrets and security | Browser receives only same-origin artwork paths; never tokens, remote artwork URLs, or raw provider failures. | Pass |
| VII. Resilience | Independent unavailable states and manual retries preserve usable navigation/playback; live state continues above view changes. | Pass |

**Post-design re-check**: Pass. The design retains all gates; contract and test
plans explicitly cover artwork URL allowlisting, bounded/manual request
lifecycle, and failure-safe display.

## Project Structure

### Documentation (this feature)

```text
specs/003-library-view-and-browse/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── frontend-api.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   ├── artwork.py           # Existing approved-artwork proxy helpers
│   ├── browse.py            # Browse normalization and bounded caches
│   └── main.py              # Existing API contract routes
├── tests/
│   ├── contract/
│   │   └── test_spotify_api.py
│   └── unit/
│       └── test_browse.py
└── web/
    ├── app.js               # Root Preact app and view renderers
    ├── app.css              # Kiosk-responsive visual/accessibility styles
    ├── client-core.js       # Framework-independent browse/request helpers
    ├── tests/
    │   ├── client-core.test.js
    │   └── now-playing.spec.js
    └── vendor/              # Existing vendored Preact modules
```

**Structure Decision**: Extend the established backend/static-frontend layout.
Do not create a separate SPA, router, component runtime, endpoint, or source
adapter. Keep root lifecycle effects in `web/app.js`; put deterministic
request/query/state normalization in `web/client-core.js`; retain external
Spotify data normalization in `app/browse.py`.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| None | N/A | N/A |

## Implementation Status

Implemented on 2026-10-27 within the planned files. The backend now rewrites
approved browse artwork through the same-origin proxy. The static Preact app
now provides persistent Now Playing, Home, Library, and Search views with
bounded explicit requests, safe retries and failures, direct play, track
queueing, and responsive accessible controls. Automated backend and frontend
checks pass with mocked external I/O; physical Raspberry Pi resource
validation recorded healthy load, memory headroom, temperature, disk use, and
no firmware throttling after approximately 29 minutes of uptime. Interactive
UI/recovery checks and `pw-top` audio-xrun confirmation remain deployment-time
manual checks.
