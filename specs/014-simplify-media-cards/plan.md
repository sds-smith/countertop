# Implementation Plan: Simplify Media Cards

**Branch**: `014-simplify-media-cards` | **Date**: 2026-11-19 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/014-simplify-media-cards/spec.md`

## Summary

Render album and playlist browse results as their existing detail-navigation
actions rather than as playback cards: albums become cover-only buttons (with
album/artist text inside missing-art Local fallbacks) and playlists become
cover-and-name buttons. Collection cards use a denser grid with wider gaps.
Preserve the existing card renderer
for tracks, recents, search results, and Local Library artists. Reuse the
same-origin artwork path and approved Spotify image-host validation, explicitly
covering Spotify's supplied `mosaic.scdn.co` playlist collages without
permitting arbitrary URLs. No route, source adapter, dependency, asset, cache,
or transport change is needed.

## Technical Context

**Language/Version**: Python >=3.11; modern JavaScript modules targeting Chromium 120  
**Primary Dependencies**: FastAPI, Preact 10, esbuild 0.28, Playwright, pytest  
**Storage**: Existing bounded in-memory TTL browse/artwork caches; no schema or persistence change  
**Testing**: pytest/pytest-asyncio unit and contract tests; Node test runner; Playwright browser tests  
**Target Platform**: Raspberry Pi 3B+ Linux backend and 800x480 Chromium kiosk  
**Project Type**: Web application with Python API and static Preact frontend  
**Performance Goals**: Retain existing browse response counts, cache lifetimes, and source communication; no new playlist requests, polling, or background work. Verified directly by T013 (browser-level request-count assertion) and T014 (backend cache bound/entry-count assertion) rather than left as an implicit design constraint.  
**Constraints**: No new runtime dependency or asset; source-agnostic transport; approved same-origin artwork only; generated minified assets without source maps  
**Scale/Scope**: Shared card rendering, card CSS, Spotify artwork normalization validation, and existing browser/backend/release tests

**Frontend Build Impact**: esbuild continues to bundle/minify
`backend/web/app.js` and `backend/web/app.css` into
`backend/web/dist/{app.js,app.css}` with `sourcemap: false`; generated
`index.html` and `manifest.json` are the only other served output. The checked
in current baseline is JavaScript 40,109 raw / 14,099 deterministic gzip bytes
and CSS 17,588 raw / 4,455 deterministic gzip bytes. The established release
limits are JavaScript <=41,100 raw / <=14,150 deterministic gzip bytes and CSS
<=17,700 raw / <=4,500 deterministic gzip bytes. The small compressed-JavaScript
and raw-CSS increases cover the missing-art label and compact collection grid
without relaxing the raw JavaScript or compressed CSS limits. Tests run first, then
`npm run verify:release` performs deterministic builds, production-asset
browser verification, source-map/output checks, and budget enforcement.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Pre-design gate: PASS**

- **Test-first (I)**: Add failing backend unit tests for approved playlist
  collage and rejected artwork URLs plus failing browser tests for card-wide
  album/playlist interaction, accessibility, placeholders, and unchanged
  non-collection cards before changing source or view behavior.
- **Source abstraction (II)**: The change keeps existing detail navigation and
  uses the established generic action callback; it adds no source-specific
  transport path.
- **Layering (III)**: `Browse` remains responsible for Spotify payload
  normalization and artwork approval; the Preact shared view renders sanitized
  models; CSS supplies presentation only.
- **DRY/YAGNI (IV)**: Specialize the existing shared card renderer by media
  kind rather than duplicating Spotify/Local views. Reuse existing image proxy,
  open-detail state, and local card rendering. Do not add artwork composition,
  lookups, routes, assets, dependencies, or caches.
- **Production resources (V)**: The production entry points, generated-only
  delivery, source-map exclusion, baseline, limits, and release verification
  are stated in Technical Context. Expected idle memory/CPU impact is
  negligible; this is a rendering change only.
- **Security/resilience (VI-VII)**: Preserve the `https`, approved-host,
  no-credentials, standard `/image/` path, bounded proxy, and failure fallback
  checks. Missing or unavailable art remains an operable local fallback.

**Post-design gate: PASS**. The design has explicit test-first, layering,
release, security, and fallback work; no constitution exception is needed.

## Project Structure

### Documentation (this feature)

```text
specs/014-simplify-media-cards/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/media-card-ui.md
└── tasks.md
```

### Source Code (repository root)
```text
backend/
├── app/
│   ├── artwork.py                    # Spotify artwork allowlist/proxy
│   └── browse.py                     # Spotify collection normalization/cache
├── tests/
│   └── unit/test_browse.py           # Browse and artwork-path unit coverage
└── web/
    ├── app.css                       # Card variants and focus/fallback styling
    ├── views/
    │   ├── library-view.js           # Local Library collection-card use
    │   └── shared.js                 # Shared Spotify/search/recent card rendering
    ├── tests/
    │   └── now-playing.spec.js       # Development and production browser flows
    └── scripts/
        └── verify-release.mjs        # Production release verification
```

**Structure Decision**: Extend the established `backend/` web application.
Shared card rendering is the correct boundary because Spotify library,
Spotify search, and Local Library album/playlist collections use the same
card behavior, while Local artists must retain their dedicated behavior.

## Complexity Tracking

No constitution violation or exception requires justification.

## Implementation Status

Phase 7 completed on 2026-11-19. The implementation follows the planned shared
collection-card boundary, reuses the existing detail callbacks, and leaves the
artwork allowlist and transport layers unchanged. Final validation and asset
measurements are recorded in `quickstart.md`; all release gates pass.
