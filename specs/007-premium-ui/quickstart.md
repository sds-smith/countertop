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
