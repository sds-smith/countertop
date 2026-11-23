# Quickstart: Playback Accuracy Verification

## Automated checks

1. From `backend`, run `../.venv/bin/python -m pytest` after adding the failing adapter, history, hub/API contract tests and again after the implementation.
2. From `backend/web`, run `npm run test:unit`, then `npm run build:production` and record raw plus gzip sizes for `dist/app.js` and `dist/app.css`.
3. Run `npm run test:e2e:production` to exercise the generated assets.
4. Run `npm run check` after the relevant browser tests pass.

## Required scenario coverage

- A Soloist stream with `is_active: false` never becomes live Spotify state or history; a subsequent omitted identity preserves the last explicit state.
- An explicit Countertop Spotify active event is live and can enter history.
- Volume/capability/artwork-only state broadcasts do not reset elapsed time; a newer position event, including a backward seek, does.
- A confirmed track change without position shows zero elapsed time.
- Volume and seek range fills align to thumbs at 0%, 50%, and 100% within two rendered pixels.
- An AirPlay metadata track change clears old art immediately; new artwork emits a changed versioned URL, and unchanged bytes retain the URL.

## Target hardware evidence

Before deployment, document on the target Pi:

1. Spotify elapsed time before, during, and after a volume adjustment.
2. MPD elapsed time before, during, and after a volume adjustment.
3. Whether MPD reveals a source-specific problem after the shared frontend anchor correction. Do not alter MPD volume/mixer behavior without that evidence.
