# Implementation Plan: Premium Audiophile UI

**Branch**: `007-premium-ui` | **Date**: 2026-11-05 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/007-premium-ui/spec.md`

## Summary

Replace the frontend's paper-light presentation with an app-wide, token-driven
dark visual system. Keep the existing Preact views, playback data contract, and
capability-gated controls intact; revise the Now Playing markup only where
needed for a low-cost artwork atmosphere and precise scrubber/control
semantics. CSS custom properties, existing system font stacks, and responsive
grid/flex layouts provide the visual refresh without new packages, assets,
endpoints, or source-adapter behavior.

## Technical Context

**Language/Version**: JavaScript ES modules on Node >=20; Python >=3.11 host
**Primary Dependencies**: Preact 10, FastAPI/Starlette host, esbuild 0.28.2, Playwright
**Storage**: N/A; existing WebSocket/API playback and browse state only
**Testing**: Node built-in test runner, Playwright, ESLint, Prettier; existing pytest suite remains unchanged
**Target Platform**: Chromium kiosk on Raspberry Pi 3B+/1 GB RAM; Linux CI
**Project Type**: Web application (Preact frontend served by Python backend)
**Performance Goals**: Keep all essential Now Playing content visible at 800x480, 1024x600, and 1280x800; avoid an expensive viewport-scale blur; retain responsive control feedback
**Constraints**: CSS/visual scope only; system fonts only; no runtime CDN, new dependency, backend data, endpoint, or transport behavior; same-origin artwork; WCAG AA foreground contrast; 44x44 CSS-pixel minimum touch targets; mock-only automated I/O
**Scale/Scope**: One application stylesheet, one Now Playing view, existing view markup and mocked browser journeys; no new persistence or service layer

**Expected Memory/CPU Impact (Principle V)**: Negligible. The only new rendered
element is one additional small (~64px) `<img>` duplicate of the existing
same-origin `art_url` with a modest (~20-24px) CSS blur and a `transform:
scale()`, replacing no large-radius/full-viewport filter; it is compositor/CSS
work equivalent in cost to the existing artwork `<img>` already rendered. All
other changes are CSS custom-property/selector edits with no new network
requests, polling, timers, or in-memory caches. No `free -m`/`pw-top`
validation beyond the existing manual kiosk review (see `quickstart.md`) is
expected to be necessary; if `npm run verify:release` or manual kiosk review
surfaces a measurable regression, it must be recorded here and justified
before merging, per Principle V.

**Frontend Build Impact**: `npm run build:production` bundles
`backend/web/app.js` and `backend/web/app.css` through esbuild into
`backend/web/dist/app.js` and `backend/web/dist/app.css`, alongside generated
`index.html` and `manifest.json`; source maps are excluded. The
pre-implementation limits were JavaScript 33,659 raw / 12,365 gzip bytes and
CSS 11,512 raw / 3,271 gzip bytes. Final measured output is JavaScript 33,971
raw / 12,448 gzip and CSS 15,622 raw / 4,126 gzip. The narrowly updated limits
are 33,971 raw / 12,455 gzip for JavaScript and 15,622 raw / 4,135 gzip for
CSS; the increase covers only the planned semantic Now Playing markup and
token-driven app-wide presentation. `npm run verify:release` rebuilds, reports
and enforces these limits, then runs mocked production Playwright checks.

## Constitution Check

**Pre-design gate: PASS**

- Tests are planned before CSS/markup changes: Playwright will exercise mocked
  playback, seek, capability-gated controls, fallback artwork/metadata,
  supported kiosk resolutions, touch targets, contrast fixtures, and reduced
  motion. No external I/O will be introduced.
- The plan preserves the existing `useTransportControls`, `maySend`, control
  endpoints, and `playback.can` gating. It adds neither source-specific logic
  nor controls unsupported by the active source.
- The existing Preact view/hooks/helpers structure remains the boundary:
  `now-playing-view.js` owns presentation markup, `app.css` owns tokens and
  presentation, and no backend/source adapter changes are planned.
- The artwork atmosphere uses a small duplicate `<img>` in the Now Playing
  presentation, modestly blurred before scaling behind opaque/darkened
  foreground layers. It retains the current same-origin `art_url`, hides on
  missing or failed art, and does not fetch, proxy, or expose new data.
- Production output remains the esbuild-generated `backend/web/dist/` asset
  set with no source maps. The release gate retains the approved raw/gzip
  limits and runs browser checks against built assets.

**Post-design gate: PASS**

`research.md`, `data-model.md`, `contracts/ui-rendering.md`, and
`quickstart.md` define the token boundary, rendering contract, test fixtures,
and build/size verification. No Constitution exception is needed.

## Project Structure

### Documentation (this feature)

```text
specs/007-premium-ui/
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   └── ui-rendering.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   └── main.py                       # Existing static-asset host; unchanged
└── web/
    ├── app.css                       # Shared visual tokens and all view styling
    ├── views/
    │   └── now-playing-view.js       # Existing-data split layout and ambience markup
    ├── tests/
    │   └── now-playing.spec.js       # Mocked visual/layout/accessibility browser checks
    ├── scripts/
    │   └── verify-release.mjs        # Existing approved size gate; amend only if measured
    ├── package.json                  # Existing build/verification commands; unchanged
    └── dist/                         # Generated production assets; never hand-edited
```

**Structure Decision**: Keep the monolithic first-party Preact application and
its single stylesheet. A token layer in `app.css` supplies app-wide consistency;
the targeted Now Playing view adds only semantic wrappers/attributes required
for the planned visual treatment. Browser assertions remain in the existing
mocked Playwright suite, while the established esbuild release scripts remain
the delivery and size-policy boundary.

**Terminology note**: "idle display" (spec.md) and "idle overlay"/"dim-overlay"
(this plan, tasks.md, and `idle-overlay-view.js`) refer to the same component;
both terms are used interchangeably across these artifacts.

## Complexity Tracking

No Constitution violations.
