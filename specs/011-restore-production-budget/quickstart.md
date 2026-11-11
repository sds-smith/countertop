# Quickstart: Restore Production Bundle Budget

## Prerequisites

Use Node.js >=20 and the checked-in `backend/web` dependencies. No physical
audio hardware, MPD, PipeWire, Subsonic, Spotify account, or browser network
access is required: tests mock all external I/O.

## Test First

1. In `backend/web/tests/now-playing.spec.js`, replace Search journeys with
   assertions for exactly Home, Now Playing, Spotify, Local; absent main/Local
   Search surfaces; and direct Local library entry.
2. Update helper/view tests so they no longer expect Search-only exports or
   Local `search` state, while retaining all non-Search tests.
3. Run focused suites and observe the changed assertions fail before source
   edits:

   ```bash
   cd backend/web
   npm run test:unit
   npm run test:e2e
   ```

## Implement and Verify

1. Remove only Search-only views/imports/render branches, hook state/actions,
   helper exports, CSS, and obsolete fixtures. Keep the `library` key; relabel
   it Spotify.
2. Run release evidence:

   ```bash
   cd backend/web
   npm run verify:release
   npm run test:e2e:production
   npm run check
   ```

## Measurement Record

| Stage | JavaScript raw/gzip | CSS raw/gzip | Result |
|---|---:|---:|---|
| Pre-change baseline | 45,213 / 15,077 | 18,326 / 4,586 | Over budget |
| Permitted reductions | Not yet measured | Not yet measured | Pending |
| Initial policy | 33,971 / 12,455 | 15,622 / 4,135 | Target |
| Replacement policy | Not adopted | Not adopted | Evidence required |

Do not change `APPROVED_PRODUCTION_LIMITS` merely because the initial target
fails. First record every permitted reduction, exact remaining raw/gzip
overage, and why further changes violate the Search-only/readable-module
constraints. Then, and only after review, update
`scripts/verify-release.mjs` and `tests/verify-release.test.js` together.
