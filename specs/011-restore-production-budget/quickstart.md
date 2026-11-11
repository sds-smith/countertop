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
| Permitted reductions | 41,037 / 14,041 | 17,536 / 4,434 | Old policy still exceeded |
| Initial policy | 33,971 / 12,455 | 15,622 / 4,135 | Target |
| Replacement policy | 41,100 / 14,100 | 17,600 / 4,500 | Adopted after evidence |

Baseline command (`npm run verify:release`, 2026-11-11) reproduced the
expected release-gate failure: JavaScript exceeded the approved raw limit
first (45,213 > 33,971 bytes); the same report also showed JavaScript gzip and
both CSS measurements above policy.

The permitted frontend-only reduction removed both Search surfaces, their
exclusive hook state and requests, normalizers, view module, test fixtures,
and Search-only CSS. This reduced JavaScript by 4,176 raw / 1,036 gzip bytes
and CSS by 790 raw / 152 gzip bytes. The original policy still had remaining
overages of 7,066 / 1,586 JavaScript bytes and 1,914 / 299 CSS bytes.

Further reduction would require removing preserved non-Search behavior,
merging the required readable hooks/views/helpers, or changing the prohibited
bundling architecture. The reviewed replacement policy therefore uses fixed,
rounded ceilings immediately above the measured reduced client. These values
are checked in explicitly and are not recalculated from future builds.

## Validation Record

Validation on 2026-11-11:

- `npm run test:unit`: PASS (46 tests).
- `npm run test:e2e`: PASS after retrying two timing-sensitive pre-existing
  kiosk tests (30 passed, 1 production-only skip; both retries passed).
- `npm run test:e2e:production`: PASS twice through `npm run verify:release`
  (31 tests each run).
- `npm run lint`: PASS.
- `npm run format`: PASS.
- `npm run verify:release` run 1: PASS at JavaScript 41,037 raw / 14,041 gzip
  and CSS 17,536 raw / 4,434 gzip bytes.
- `npm run verify:release` run 2: PASS with byte-identical measurements.

## Frontend Search Dependency Map

- `app.js`: Search view import, main Search navigation/render branch, and Local
  Search render branch.
- `hooks/`: Spotify Search draft/state/request/submit flow in
  `use-browse-collections.js`; Local Search draft/state/request/submit flow in
  `use-local-browse.js`.
- `helpers/`: `normalizeSearchQuery`, `normalizeSearchResponse`, and
  `normalizeLocalSearch`.
- `views/`: all of `search-view.js`; Local Search trigger in
  `library-view.js`; Search-origin back label in `collection-detail-view.js`;
  shared result rendering remains until callers are removed and then is
  reassessed for reachability.
- `app.css`: Search form/results, Local Search button, and responsive Search
  rules.
- `tests/`: Search helper expectations in `browse-helpers.test.js` and
  `local-browse-helpers.test.js`; main and Local Search fixtures/journeys plus
  navigation labels in `now-playing.spec.js`; generated asset and release
  policy assertions in `build-production.test.js` and
  `verify-release.test.js`.

Do not change `APPROVED_PRODUCTION_LIMITS` merely because the initial target
fails. First record every permitted reduction, exact remaining raw/gzip
overage, and why further changes violate the Search-only/readable-module
constraints. Then, and only after review, update
`scripts/verify-release.mjs` and `tests/verify-release.test.js` together.
