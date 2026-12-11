# Tasks: Collection Play Button

**Branch**: `017-add-collection-play-button` · **Spec**: `spec.md` · **Plan**: `plan.md`

Convention: failing test first, then implementation. All external I/O
(Soloist, Subsonic/MPD, network) is mocked. Task IDs are `TT-nn` in
dependency order.

## Tests — helpers (write first)

- [x] **TT-01** Extend `backend/web/tests/detail-helpers.test.js` with failing
  tests for `firstPlayableEntry` (leading unavailable rows → first available;
  all unavailable → `null`; empty → `null`), `collectionPlayState`
  (`"hidden"` only for loading/unavailable/no collection; `"ready"` only when
  a playable item is confirmed in loaded items; `"disabled"` for empty,
  all-unavailable-fully-scanned, **and** all-unavailable-with-unscanned-pages
  — `nextOffset !== null` does not make it ready), and
  `collectionPlaybackOffset` (0 for first playable; matches
  `contextPlaybackOffset` semantics).
- [x] **TT-02** Extend `backend/web/tests/local-browse-helpers.test.js` with a
  failing test for `localCollectionPlayable` (`status === "success"` and
  non-empty items → true; empty/loading/unavailable → false).

## Tests — hooks and views

- [x] **TT-03** Add failing hook tests (new
  `backend/web/tests/use-collection-detail.test.js` or per existing hook-test
  style) covering the proactive scan and `playDetailCollection`: playable
  first page → state `"ready"`, press issues single POST `/api/spotify/play`
  with `{uri, offset: 0}`; first page all "Unavailable" with `next_offset`
  set → hook fetches subsequent pages in the background until an available
  item appears, state transitions disabled → `"ready"` without any press;
  all-unavailable collection fully scanned → stays `"disabled"`, zero play
  requests; empty collection → `"disabled"`, not hidden; scan aborted on
  navigation (visit token); failed POST → `playbackError` set and retry
  reissues; second press while pending → no duplicate request.
- [x] **TT-04** Add failing view tests (extend
  `backend/web/tests/shared-view.test.js` or new detail-view test): Spotify
  and Local detail headers render a button with
  `aria-label="Play <collection name>"`; `disabled` whenever no playable
  track is confirmed — including empty collections on both tabs and
  all-"Unavailable" Spotify pages with unscanned pages remaining; absent
  only in loading/unavailable states.
- [x] **TT-05** Add failing backend tests in
  `backend/tests/unit/test_local_browse.py`: `LocalBrowse.play` with context
  spanning more than one page (PAGE_SIZE 25) queues all songs in order and
  selects the correct `selected_index` for `track_id`; extend
  `backend/tests/contract/test_local_api.py` so `/api/local/play` with context
  returns `{"ok": true}` and queues the full collection. Mocks only.

## Implementation — helpers

- [x] **TT-06** Implement `firstPlayableEntry`, `collectionPlayState`, and
  `collectionPlaybackOffset` in `backend/web/helpers/detail-helpers.js` until
  TT-01 passes. Pure functions; no I/O.
- [x] **TT-07** Implement `localCollectionPlayable` in
  `backend/web/helpers/local-browse-helpers.js` until TT-02 passes.

## Implementation — hooks

- [x] **TT-08** In `backend/web/hooks/use-collection-detail.js`:
  (a) add the proactive playable-scan — after each successful page load, when
  `firstPlayableEntry(items)` is `null` and `nextOffset !== null`,
  sequentially fetch subsequent
  `/api/spotify/collections/{kind}/{id}?offset=` pages (reusing
  `normalizeCollectionPage`, `completeDetailRequest`, `visitRef`/`pendingRef`
  guards) until an available item is found or the collection is exhausted;
  merge scanned items into `detail.items`; a failed scan page leaves the
  button disabled via the existing `pageStatus === "error"` path;
  (b) add `playDetailCollection()` with a `playPendingRef` guard that only
  runs in the `"ready"` state and POSTs `/api/spotify/play` with
  `{uri, offset: collectionPlaybackOffset(items)}`, setting
  `withPlaybackError(current, "Could not start playback. Try again.")` on
  failure — no scanning on press. Expose `collectionPlayState`,
  `collectionPlayPending` (mirroring Local's `playPending`), and
  `playDetailCollection`. TT-03 passes.
- [x] **TT-09** In `backend/web/hooks/use-local-browse.js` add a `playPending`
  guard around `play` so a second press during an in-flight request is a
  no-op; expose `playPending`.

## Implementation — views and composer

- [x] **TT-10** In `backend/web/views/collection-detail-view.js` render the
  collection Play button inside `detail-header` for both
  `collectionDetailView` and `localCollectionDetailView`:
  `type="button"`, `class="collection-play"`,
  `aria-label={\`Play ${collection.name}\`}`, rendered whenever the header
  is on screen and `disabled` unless a playable track is confirmed and no
  play request is in flight (`collectionPlayState === "ready"` and not
  `collectionPlayPending` on Spotify; `localCollectionPlayable` and not
  `playPending` on Local — empty collections disabled, never hidden,
  consistent across tabs); hidden only in loading/unavailable states. Add a
  minimal
  `.collection-play` style (≥44px
  touch target). Wire new props through `app.js`. TT-04 passes.

## Implementation — backend

- [x] **TT-11** In `backend/app/local_browse.py`, make the context branch of
  `LocalBrowse.play` iterate all collection pages (`next_offset` loop with a
  hard page cap) before computing `selected_index`, so the MPD queue contains
  the complete collection in order. No new endpoint or payload change.
  TT-05 passes. Contract doc already updated
  (`specs/008-mpd-navidrome-playback/contracts/ui-rendering.md`).

## End-to-end and release

- [x] **TT-12** Extend `backend/web/tests/now-playing.spec.js` (Playwright):
  press collection Play on a mocked Spotify detail view (POST observed, list
  stays usable on failure with the inline `role="alert"` error) and on a
  Local detail view — success navigates to now-playing, and a failed
  `local.play` shows `local.message` while the track list remains usable
  (US-3 failure path on both tabs).
- [x] **TT-13** Run `cd backend && make check`, then `cd backend/web &&
  npm run check` and `npm run verify:release`. Report raw + gzip bundle sizes
  vs baseline; budgets unchanged (spec 011). Run
  `node scripts/spec/check-index.mjs` from the repo root.

## Notes

- FR-009: no already-playing special-casing; every press reissues the same
  command.
- FR-010: no grid-card play controls, no shuffle/repeat/queue UI.
- No `.env`/secret access; all external services mocked (FR-012).
- Do not edit `backend/web/dist/`; it is regenerated by the build.
