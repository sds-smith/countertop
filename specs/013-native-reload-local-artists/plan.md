# Implementation Plan: Native Reload Icon and Local Artist Albums

**Branch**: `013-native-reload-local-artists` | **Date**: 2026-11-18 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/013-native-reload-local-artists/spec.md`

## Summary

Make the existing reload action kiosk-only and icon-only without changing its
`location.reload()` behavior. Add a Local-only artist-albums browse path: the
backend resolves an artist's Subsonic albums through the existing `LocalBrowse`
cache and same-origin API, while the Preact hook and views make the existing
artist card keyboard-operable and reuse existing album detail and playback
paths. Preserve source-agnostic playback, Spotify browse behavior, health
reporting, search, and existing album/playlist flows.

## Technical Context

**Language/Version**: Python >=3.11; modern JavaScript modules targeting Chromium 120
**Primary Dependencies**: FastAPI, Preact 10, esbuild 0.28, Playwright, pytest
**Storage**: In-memory bounded TTL browse cache; no schema or persistent-store change
**Testing**: pytest/pytest-asyncio contract and unit tests; Node test runner; Playwright browser tests
**Target Platform**: Raspberry Pi 3B+ Linux backend and Chromium kiosk; phone-sized responsive view uses the same static app
**Project Type**: Web application with Python API and static Preact frontend
**Performance Goals**: Retain one bounded, cached local-library lookup per artist identity and existing 60-second browse-cache behavior; no new polling or background tasks
**Constraints**: Offline-capable local UI; no new runtime dependency or icon asset; source-agnostic transport; generated, minified frontend assets only; no source maps
**Scale/Scope**: One local API method/route, one local browse screen state, existing frontend views/styles/tests, and production asset verification

**Frontend Build Impact**: esbuild continues to bundle/minify `backend/web/app.js`
and `backend/web/app.css` into `backend/web/dist/{app.js,app.css}` with
`sourcemap: false`; `index.html` and the generated manifest remain the only
other served assets. `npm run verify:release` must run production Playwright
coverage on `dist`, verify byte-identical repeated builds, and enforce the
approved limits: JavaScript <=41,100 raw / <=14,100 deterministic gzip bytes
and CSS <=17,600 raw / <=4,500 deterministic gzip bytes. Record measured
outputs in implementation evidence before review.

## Constitution Check

**Pre-design gate: PASS**

- **Test-first (I)**: Add backend unit/contract tests and frontend Playwright
tests before implementation; mock Subsonic, HTTP, WebSocket, and local API I/O.
Observe the new tests fail before the corresponding change.
- **Source abstraction (II)**: The feature only supplies browse metadata and
routes existing local playback through `LocalBrowse.play` and the hub; it adds
no source-specific transport path or UI source branching.
- **Layering (III)**: `LocalBrowse` owns the Subsonic request/cache; FastAPI
exposes a sanitized same-origin route; the Preact hook owns fetch/state; the
view only renders interactions.
- **DRY/YAGNI (IV)**: Reuse `_cached`, `_items`, `normalizeLocalItems`,
`openDetail`, `localCollectionDetailView`, state panels, and the 600px
responsive breakpoint. Do not add a route/build/display signal, dependency,
image/font asset, or artist-card visual child.
- **Production resources (V)**: Reuse Preact and CSS/Unicode text; expected
idle CPU and memory impact is negligible. Use the existing esbuild release gate
and size budgets stated above.
- **Security/resilience (VI-VII)**: Validate opaque artist IDs before the
upstream request, preserve same-origin payload normalization, sanitize upstream
failures as the existing 503 response, and render loading, empty, and
unavailable artist-albums states with a back action.

**Post-design gate: PASS**. The design introduces no constitution exception.
The new endpoint and client state remain local-library-specific browse metadata,
and all playback, release-build, security, and resilience gates have concrete
test and verification tasks.

## Project Structure

### Documentation (this feature)

```text
specs/013-native-reload-local-artists/
|- plan.md
|- research.md
|- data-model.md
|- quickstart.md
|- contracts/local-artist-albums.md
`- tasks.md
```

### Source Code (repository root)

```text
backend/
|- app/
|  |- local_browse.py                 # Local Subsonic browse service/cache
|  `- main.py                         # FastAPI local-library routes
|- tests/
|  |- contract/test_local_api.py      # API sanitization and route contracts
|  `- unit/test_local_browse.py       # Subsonic transformation/cache tests
`- web/
   |- app.js                          # Preact composition and reload action
   |- app.css                         # Existing responsive breakpoint/styles
   |- hooks/use-local-browse.js       # Local browse navigation and fetch state
   |- views/
   |  |- library-view.js              # Local card and artist-albums rendering
   |  `- collection-detail-view.js    # Reused local album detail/playback
   |- helpers/local-browse-helpers.js
   |- tests/
   |  |- local-browse-helpers.test.js
   |  `- now-playing.spec.js          # Development and production browser flow
   `- scripts/
      |- build-production.mjs
      `- verify-release.mjs
```

**Structure Decision**: Use the repository's existing `backend/` web
application layout. The artist-album route extends the local browse API; the
same Preact bundle serves kiosk and phone-sized viewports. No new project,
mobile route, source adapter, or persistent model is required.

## Complexity Tracking

No constitution violation or exception requires justification.
