# Contract: Frontend Navigation and Production Release

## Navigation

The generated client presents exactly these primary labels in order: Home, Now
Playing, Spotify, Local. Spotify retains the internal `library` key and its
existing playlists, albums, details, playback, and queue behavior.

Main Search does not exist. Local has no Search control or Search sub-screen;
it opens its existing library and may open an existing detail screen. No removed
Search state may remain in a render branch or navigation control.

## Preserved Behavior

- Home retains Spotify, Local, AirPlay ordering; availability; disabled
  controls; destinations; and recent history.
- Existing non-Search Spotify/Local browse, detail, and play journeys remain.
- Hub arbitration, transport, availability, MPD, Subsonic, and backend health
  behavior remain unchanged.
- `/api/spotify/search` and `/api/local/search` remain unchanged APIs; only
  their client callers are removed.

## Production Release

`npm run verify:release` produces only `index.html`, `app.js`, `app.css`, and
`manifest.json` in `backend/web/dist/`, excludes source maps, produces
byte-identical unchanged builds, measures raw/deterministic-gzip bytes, runs
mocked Playwright against generated assets, and enforces the checked-in policy.
A replacement policy requires documented permitted reductions, remaining
overage, blocking constraints, and a source-controlled review.
