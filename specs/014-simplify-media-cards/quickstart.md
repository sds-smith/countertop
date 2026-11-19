# Quickstart: Simplify Media Cards

## Test-First Sequence

From `backend/`, write each named test, run it, and observe the expected
failure before its matching implementation task:

```bash
.venv/bin/python -m pytest tests/unit/test_browse.py
cd web && npm run test:e2e -- --grep "album|playlist|card"
```

## Focused Verification

```bash
cd backend
.venv/bin/python -m pytest tests/unit/test_browse.py tests/contract/test_spotify_api.py
cd web
npm run test:unit
npm run test:e2e
npm run lint
npm run format
```

Verify manually in the mocked browser suite:

1. Spotify and Local album cards are cover-only buttons; pointer, Enter, and
   Space open the existing album details.
2. Spotify and Local playlist cards show cover/name, including supplied Spotify
   collage artwork and a distinct no-art playlist fallback, and open details.
3. Track, recent, Local artist, search, playback, source health, and queue
   controls retain their existing UI and behavior.

## Production Gate

Run tests before the release gate, then use generated assets only:

```bash
cd backend/web
npm run verify:release
```

Record the resulting JavaScript/CSS raw and deterministic gzip measurements in
implementation evidence. They must not exceed the plan limits: JavaScript
41,100 raw / 14,100 gzip bytes; CSS 17,600 raw / 4,500 gzip bytes. Expected
memory and CPU impact is negligible because the feature adds no runtime work,
network request, cache, dependency, or asset.

## Implementation Evidence

Recorded on 2026-11-19:

| Asset | Pre-change raw / gzip | Final raw / gzip | Approved limit |
|---|---:|---:|---:|
| JavaScript | 40,109 / 14,099 | 40,095 / 14,100 | 41,100 / 14,100 |
| CSS | 17,588 / 4,455 | 17,580 / 4,467 | 17,600 / 4,500 |

- Backend browse, artwork, and Spotify contract verification passed: 29 tests.
- Frontend unit verification passed: 48 tests; development browser verification
  passed with 38 tests and 2 existing conditional skips.
- Production generated-asset verification passed all 40 browser tests, the
  deterministic-build and output/source-map checks, and all raw/gzip limits.
- ESLint and Prettier checks passed.
- Automated acceptance covers Spotify and Local album/playlist pointer, Enter,
  and Space activation; accessible names and focus; cover-only album rendering;
  playlist names, supplied collage art, and text-free fallbacks; unchanged
  details, playback, recents, Local artists, source health, and request counts.
- Expected idle memory and CPU impact remains negligible: the implementation
  adds no dependency, route, lookup, polling, cache, asset, or runtime task.
