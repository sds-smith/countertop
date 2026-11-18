# Quickstart: Native Reload Icon and Local Artist Albums

## Test-first implementation sequence

1. In `backend/`, add failing `pytest` unit and contract coverage for a
   normalized, cached `artist_albums` result (backed by the Subsonic
   `getArtist` endpoint), invalid IDs, and sanitized upstream failure.
2. In `backend/web/`, add failing Playwright coverage for kiosk reload
   visibility/name/icon/activation, phone reload absence, pointer and keyboard
   artist activation, artist albums/detail/back/empty/unavailable states, and
   unchanged Local/Spotify/playback behavior.
3. Run the added tests and observe their expected failure before implementation.
4. Implement the service/route, hook/view state, and responsive button style.
   Do not add a route, library, asset, source transport branch, or artist-card
   child control.

## Validation

```bash
cd /workspaces/countertop/backend
.venv/bin/pytest tests/unit/test_local_browse.py tests/contract/test_local_api.py

cd /workspaces/countertop/backend/web
npm run test:unit
npm run test:e2e
npm run check
npm run verify:release
```

`verify:release` reports JavaScript and CSS raw/gzip measurements, validates
generated files and source-map exclusion, verifies deterministic builds, and
runs the browser suite against `dist`. Confirm final measurements remain within
the approved limits recorded in `plan.md`.

## Implementation evidence

Completed on 2026-11-18:

- Focused backend verification passed: 15 tests covering Local browse
  normalization, caching, opaque-ID validation, API routing, and sanitized
  failures.
- Frontend unit verification passed: 48 tests. Development Playwright feature
  verification passed for kiosk reload presentation, Local artist albums, and
  Local/Spotify isolation.
- The production release gate passed all 38 generated-asset browser tests,
  deterministic repeated-build checks, manifest/output checks, and source-map
  exclusion checks.
- Final JavaScript is 40,109 raw / 14,099 deterministic gzip bytes, within the
  41,100 raw / 14,100 gzip limits. The pre-feature baseline was 40,268 raw /
  14,072 gzip bytes.
- Final CSS is 17,588 raw / 4,455 deterministic gzip bytes, within the 17,600
  raw / 4,500 gzip limits. The pre-feature baseline was 17,505 raw / 4,435
  gzip bytes.
- Expected idle memory and CPU impact remains negligible: the feature adds no
  polling, background task, dependency, persistent state, or unbounded cache.
  Artist albums reuse the existing bounded 60-second Local browse cache and
  perform work only after explicit artist activation.
