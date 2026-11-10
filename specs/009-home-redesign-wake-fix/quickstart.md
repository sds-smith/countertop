# Quickstart: Home Redesign and Wake Fix

## Test-first implementation sequence

1. From `backend/`, add and run failing unit/contract tests:

   ```bash
   .venv/bin/pytest tests/unit/test_recent_history.py tests/unit/test_browse.py tests/unit/test_main_lifespan.py tests/contract/test_spotify_api.py
   ```

2. From `backend/web/`, add and run failing normalization/view tests:

   ```bash
   npm run test:unit
   npm run test:e2e
   ```

3. Implement only after the tests demonstrate the missing behavior. Keep
   Spotify/AirPlay/MPD external interactions mocked.

## Required automated verification

```bash
cd backend
.venv/bin/pytest
.venv/bin/ruff check app tests

cd ../backend/web
npm run check
npm run verify:release
```

`npm run verify:release` rebuilds `dist/`, rejects source maps or undeclared
assets, enforces these approved limits, and browser-tests built assets:

| Asset | Raw maximum | Gzip maximum | Verified output |
|---|---:|---:|---|
| JavaScript | 33,971 bytes | 12,455 bytes | Record after implementation |
| CSS | 15,622 bytes | 4,135 bytes | Record after implementation |

## Acceptance smoke checks

With Playwright mocks:

- Verify Preact has one `#app` child after boot and `.loading-shell` has zero
  matches; test the existing idle wake path still consumes its first input.
- Verify Home is first and selected at startup, its summary mirrors each
  normalized active source, and selecting it opens Now Playing.
- Verify Spotify and Local Home rows navigate only while healthy and never send
  a control request; AirPlay is visible, playback-only, and disabled.
- Verify repeated Spotify/MPD/AirPlay events merge newest-first to 30 entries,
  display a source badge, replay Spotify/Local through their established
  routes, and leave AirPlay read-only.
- Execute the same startup/Home flows with
  `COUNTERTOP_WEB_ASSET_ROOT=dist`.

## Physical kiosk acceptance

On the Raspberry Pi after deployment, allow the display to enter the existing
idle state and touch it once. Confirm the live application wakes and no boot
placeholder exists below the rendered interface. This is manual acceptance
only; it does not replace the mocked automated suite.
