# Quickstart: Premium Audiophile UI

## Preconditions

- Use Node >=20 and the checked-in `backend/web/package-lock.json`.
- Do not call real source, artwork, or provider services; existing Playwright
  routes and WebSocket fixtures supply all automated external I/O.

## Test-First Workflow

From `backend/web`, first add the relevant mocked browser assertions in
`tests/now-playing.spec.js` and observe them fail before changing production
markup or CSS.

```bash
npm run test:e2e -- --grep "premium|artwork|reduced motion|kiosk"
```

Then implement the smallest token, markup, and CSS changes that satisfy the
failing test. Run the complete quality suite:

```bash
npm run check
```

## Required Release Verification

Build and verify generated assets rather than testing source modules alone:

```bash
npm run build:production
npm run test:e2e:production
npm run verify:release
```

`verify:release` reports raw and deterministic gzip sizes for
`dist/app.js` and `dist/app.css`, enforces the checked-in approved limits, and
runs the mocked browser suite against built assets. Record measured results if
the implementation requires a deliberate, justified budget update.

### Pre-Implementation Baseline

Measured from a clean `npm run build:production` before presentation changes:

| Asset | Raw bytes | Deterministic gzip bytes | Approved raw limit | Approved gzip limit |
|---|---:|---:|---:|---:|
| `dist/app.js` | 33,659 | 12,358 | 33,659 | 12,365 |
| `dist/app.css` | 11,512 | 3,262 | 11,512 | 3,271 |

The release gate's approved limits remain the implementation budget until the
post-implementation measurement demonstrates and justifies a narrow update.

### Post-Implementation Measurement

`npm run verify:release` measured the final generated assets as:

| Asset | Raw bytes | Deterministic gzip bytes | Change from baseline |
|---|---:|---:|---:|
| `dist/app.js` | 33,971 | 12,448 | +312 raw / +90 gzip |
| `dist/app.css` | 15,622 | 4,126 | +4,110 raw / +864 gzip |

The approved limits are narrowly updated to 33,971 raw / 12,455 gzip bytes for
JavaScript and 15,622 raw / 4,135 gzip bytes for CSS. The JavaScript increase
is the semantic Now Playing wrappers and decorative same-origin image. The CSS
increase is the app-wide token vocabulary, responsive dark presentation,
interaction states, artwork atmosphere, and reduced-motion rules. No package,
runtime polling, cache, source map, or additional generated asset is added.

## Manual Kiosk Review

Using mocked playback data with both very light and very dark artwork, verify
at 800x480, 1024x600, and 1280x800:

1. Now Playing shows art, title, artist, album, scrubber/time values, and
   available controls without clipping or overlap.
2. Missing/failed art and missing metadata retain readable existing fallbacks.
3. Unsupported source capabilities remain unavailable; no new control action
   appears for visual symmetry.
4. Home, Library, Search, Collection Detail, and idle mode share the dark
   visual language while retaining their current workflows.
5. Reduced-motion emulation removes non-essential movement while focus,
   pressed, and disabled states stay clear.
