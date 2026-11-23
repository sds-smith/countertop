# Quickstart: Playback Accuracy Verification

## Automated checks

1. From `backend`, run `.venv/bin/python -m pytest` after adding the failing adapter, history, hub/API contract tests and again after the implementation.
2. From `backend/web`, run `npm run test:unit`, then `npm run build:production` and record raw plus gzip sizes for `dist/app.js` and `dist/app.css`.
3. Run `npm run test:e2e:production` to exercise the generated assets.
4. Run `npm run check` after the relevant browser tests pass.

## Production asset baseline

Measured before implementation on 2026-11-23:

| Asset | Raw bytes | Gzip bytes |
|---|---:|---:|
| `dist/app.js` | 40,043 | 14,075 |
| `dist/app.css` | 17,651 | 4,479 |

Post-implementation production build measured on 2026-11-23:

| Asset | Raw bytes | Change | Gzip bytes | Change |
|---|---:|---:|---:|---:|
| `dist/app.js` | 40,925 | +2.20% | 14,335 | +1.85% |
| `dist/app.css` | 17,712 | +0.35% | 4,497 | +0.40% |

Both outputs remain below the feature's 5% raw and gzip growth limit.
The checked-in release budgets use that exact 5% ceiling: JavaScript
42,046 raw / 14,779 gzip bytes and CSS 18,534 raw / 4,703 gzip bytes.

## Required scenario coverage

- A Soloist stream with `is_active: false` never becomes live Spotify state or history; a subsequent omitted identity preserves the last explicit state.
- An explicit Countertop Spotify active event is live and can enter history.
- Volume/capability/artwork-only state broadcasts do not reset elapsed time; a newer position event, including a backward seek, does.
- A confirmed track change without position shows zero elapsed time.
- Volume and seek range fills align to thumbs at 0%, 50%, and 100% within two rendered pixels.
- An AirPlay metadata track change clears old art immediately; new artwork emits a changed versioned URL, and unchanged bytes retain the URL.

## Target hardware evidence

Before deployment, document on the target Pi:

1. Start Spotify playback on Countertop, note the displayed elapsed time, adjust
   volume from the UI, and record the value immediately before, during, and
   after the adjustment. Confirm playback continues without a reset or backward
   jump.
2. Repeat the same observation with MPD playback and record the elapsed values
   immediately before, during, and after the volume adjustment.
3. Repeat each source check at least once after a fresh track starts so a stale
   state from the prior track cannot mask a reset.
4. Record whether MPD reveals a source-specific problem after the shared
   frontend anchor correction. Create a follow-up with the observation instead
   of altering MPD volume or mixer behavior without evidence.

**Status**: Pending execution on the target Pi with active Spotify and MPD
playback. Automated verification does not substitute for this observation.
