# Implementation Plan: Collection Play Button

**Branch**: `017-add-collection-play-button` · **Spec**: `specs/017-add-collection-play-button/spec.md`

## Summary

Add a "Play <collection name>" button to the album/playlist detail-view
header on both the Spotify and Local tabs. It reissues the existing
contextual-play commands — `POST /api/spotify/play` with the collection URI
and an offset, `POST /api/local/play` with `track_id` + context — starting at
the first playable track. One additive backend fix is required:
`LocalBrowse.play` currently queues only page 0 of a context; it must walk
all pages so the full server-side collection is queued (FR-003, FR-004).

## Current state

- `views/collection-detail-view.js` renders two detail views:
  - `collectionDetailView` (Spotify): header (art + eyebrow/name/count),
    `<ol class="track-list">` rows with per-track Play buttons, inline
    `detail-error` (`role="alert"`), paging controls. Loading/unavailable/
    empty states already return early or branch.
  - `localCollectionDetailView` (Local): same header shape, per-track Play
    calls `local.play(track, collection)`, errors via `local.message`.
- `hooks/use-collection-detail.js` (Spotify) owns detail fetch/paging and
  `playDetailEntry` (POST `/api/spotify/play` with
  `contextPlaybackOffset(items, entry)`; failure sets `playbackError` via
  `withPlaybackError`, keeping the view usable). No in-flight play guard.
- `hooks/use-local-browse.js` (Local) owns `openDetail` (fetches only
  `offset=0`, ignores `next_offset`) and `play(track, context)` (POST
  `/api/local/play`, navigates to `now-playing` on success, sets `message`
  on failure).
- `helpers/detail-helpers.js`: `EMPTY_DRILL_DOWN`, `contextPlaybackOffset`
  (counts available items before an entry — for the first playable track
  this is `0`), `withPlaybackError`.
- `helpers/local-browse-helpers.js`: `localPlayPayload(track, context)`;
  local songs are always `available: true`, so the first playable local
  track is `items[0]`.
- Backend: `POST /api/spotify/play` → `SoloistSource.play_context(uri,
  offset)` (activate, shuffle off, play context, `offset` ordered skips —
  unavailable tracks are skipped by Spotify itself). `POST /api/local/play`
  → `LocalBrowse.play`, whose context path calls
  `self.collection(..., offset=0)` and uses only `page["items"]` — **this is
  the paged-collection gap** (PAGE_SIZE = 25).

## Design decisions

- **First playable, Spotify**: reuse `contextPlaybackOffset` semantics —
  the offset counts available tracks before the target, so the first
  playable track's offset is `0`. Per revised FR-006/FR-006a, the button
  must never be enabled before a playable track is confirmed. Decision:
  the button is `"ready"` only when a loaded item is available;
  `"disabled"` otherwise once the header renders — covering empty
  collections, fully-scanned all-unavailable collections, **and** the
  not-yet-confirmed case where loaded pages are all "Unavailable" but
  `nextOffset !== null`. To resolve the not-yet-confirmed case the hook
  **proactively scans** remaining collection pages in the background after
  the first page renders (same
  `/api/spotify/collections/{kind}/{id}?offset=` endpoint used by
  `loadMoreDetail`, sequential requests, visit-token guard) until it finds
  an available item — then the button enables — or exhausts the
  collection, leaving it permanently disabled for that visit. There is no
  scan-on-press path: a press is only possible in the `"ready"` state and
  always issues exactly one POST. This satisfies FR-003's
  full-server-side requirement and FR-006a's confirm-before-enable rule
  without a new endpoint (spec Assumption 1).
- **Empty and all-unavailable mean disabled, not hidden** (revised
  FR-005/FR-006): `"hidden"` applies only while the view is in its loading
  or unavailable state, i.e. before the header renders — both detail views
  already return early for those states. Once the header exists, the
  button is always present, disabled until a playable track is confirmed.
- **First playable, Local**: all normalized local songs are playable;
  the button plays `detail.items[0]` with `collection` context via the
  existing `local.play`. `localCollectionPlayable` returns false for an
  empty collection, and the view renders the button **disabled** (not
  hidden) whenever the header is on screen — same rule as Spotify.
- **Scan network cost**: proactive scanning can fetch up to all remaining
  pages of a large all-unavailable collection (25 items/page — e.g. a
  500-track collection is ≤20 sequential GETs). This is bounded by the
  existing paged endpoint, runs only while the detail view is open, is
  aborted on navigation via `visitRef`, and merges scanned items into
  `detail.items` so no work is wasted if the listener then presses "Load
  more". No hard page cap is imposed — a cap could wrongly leave a
  playable collection permanently disabled, violating FR-006a; the
  sequential, abortable scan keeps worst-case cost equal to what "Load
  more" presses would already produce (consistent with spec 004's bounded
  paging). Idle memory impact is the additional loaded track rows only.
- **Pending guard**: an in-flight collection-play request ignores further
  presses until it settles (edge case: no duplicate in-flight play
  requests). Both hooks expose a pending flag — `collectionPlayPending`
  (Spotify) and `playPending` (Local) — and both views render the button
  `disabled` while pending, keeping the two tabs visually consistent:
  enabled only when `state === "ready"` **and** not pending.
- **No already-playing special-casing** (FR-009): every press issues the
  same command.
- **Pure logic in helpers**: `firstPlayableEntry(items)` and
  `collectionPlayState(detail)` (returns
  `"hidden" | "disabled" | "ready"`) live in `detail-helpers.js` /
  `local-browse-helpers.js`, unit-tested; views stay markup-only per spec
  005 module contract.

## Changes

### Helpers (pure, test-first)

1. `helpers/detail-helpers.js`
   - `firstPlayableEntry(items)` → first `entry.available` item or `null`.
   - `collectionPlayState(detail)` → `"hidden"` only while the header has
     not rendered (`status` `loading`/`unavailable` or no `collection`);
     `"ready"` only when `firstPlayableEntry(items)` is non-null (a
     playable track is confirmed); `"disabled"` otherwise — empty,
     all-unavailable, and all-unavailable-with-unscanned-pages alike. The
     helper stays synchronous; the proactive scan lives in the hook.
   - `collectionPlaybackOffset(items)` → `contextPlaybackOffset(items,
     firstPlayableEntry(items))`, i.e. `0` when a playable item exists.
2. `helpers/local-browse-helpers.js`
   - `localCollectionPlayable(detail)` → `status === "success" &&
     items.length > 0` (all local songs are playable). `false` maps to the
     button's disabled state — including empty collections — never to
     hidden.

### Hooks

3. `hooks/use-collection-detail.js`
   - Add a proactive playable-scan: after each successful page load, if
     `firstPlayableEntry(items)` is `null` and `nextOffset !== null`,
     sequentially fetch the next
     `/api/spotify/collections/{kind}/{id}?offset=` page (reusing
     `normalizeCollectionPage`, `completeDetailRequest`, and the
     `visitRef`/`pendingRef` guards) until an available item appears or the
     collection is exhausted. Scanned items are merged into `detail.items`
     so the button enables as soon as a playable track is confirmed; if
     the scan exhausts the collection with none found, the button stays
     disabled for the rest of the visit. A failed scan page leaves the
     button disabled and surfaces through the existing
     `pageStatus === "error"` / retry path.
   - Add `playDetailCollection()`: guard on a new `playPendingRef`
     (surfaced to the view as `collectionPlayPending` so the button shows
     disabled during an in-flight request); only callable in the `"ready"`
     state; POST `/api/spotify/play` with
     `{ uri: collection.uri, offset: collectionPlaybackOffset(items) }`;
     on any failure set
     `withPlaybackError(current, "Could not start playback. Try again.")`.
     No scanning happens on press.
   - Expose `collectionPlayState` (from helper), `collectionPlayPending`,
     and `playDetailCollection`.
4. `hooks/use-local-browse.js`
   - No signature change needed: the view calls
     `local.play(detail.items[0], detail.collection)`; the pending guard is
     a `playPending` boolean in the hook, disabling reentry.

### Views

5. `views/collection-detail-view.js`
   - `collectionDetailView`: accept new `collectionPlay` +
     `collectionPlayState` + `collectionPlayPending` props; inside
     `detail-header`, after the text
     block, render `<button type="button" class="collection-play"
     aria-label={\`Play ${collection.name}\`} disabled={state !== "ready" ||
     collectionPlayPending}
     onClick={collectionPlay}>Play</button>` only when state !== `"hidden"`.
     Hidden in loading/unavailable (those branches return before the
     header, so no extra work) and per FR-005.
   - `localCollectionDetailView`: same button in the `status === "success"`
     header, `disabled` when `items.length === 0` or `local.playPending`,
     `aria-label={\`Play ${collection.name}\`}`, onClick →
     `local.play(detail.items[0], collection)`.
   - Styling: add a minimal `.collection-play` rule wherever
     `.track-play`/`.detail-header` styles live (check `index.html` /
     existing stylesheet); sized for the 800x480 touch kiosk (≥44px target).

### Backend (additive fix for FR-003)

6. `app/local_browse.py` — `LocalBrowse.play`: when `context_kind` is set,
     iterate `self.collection(kind, id, offset=...)` across all pages
     (`next_offset` loop, PAGE_SIZE steps, hard cap e.g. 200 pages) to build
     the full `songs` list before locating `selected_index`. No new
     endpoint, no signature/contract shape change.
   - Contract doc: update
     `specs/008-mpd-navidrome-playback/contracts/ui-rendering.md`
     (the file covering `/api/local/play` + collection paging) to note that
     context playback queues the complete collection, not one page. Done.

### Composer

7. `app.js`: pass the new hook values (`collectionPlayState`,
   `collectionPlayPending`, `playDetailCollection`) into
   `collectionDetailView`; pass `playPending` through `local` props if
   exposed.

## Tests (write failing first)

- `tests/detail-helpers.test.js`: `firstPlayableEntry` (leading
  unavailable, all unavailable, empty), `collectionPlayState`
  (hidden/disabled/ready matrix incl. `nextOffset` pending),
  `collectionPlaybackOffset`.
- `tests/local-browse-helpers.test.js`: `localCollectionPlayable`.
- Hook-level (follow existing hook test style in
  `tests/use-playback-connection.test.js`, or new
  `use-collection-detail.test.js`): press with playable first page → one
  POST `/api/spotify/play` with `{uri, offset: 0}`; first page all
  "Unavailable" with `next_offset` set → hook proactively fetches later
  pages until an available item appears (button transitions
  disabled → ready, no press needed); all-unavailable fully scanned →
  stays disabled, zero play requests; empty collection → disabled, not
  hidden; failed POST → `playbackError` set, view state preserved, retry
  reissues; double press while pending → single request; scan aborted on
  navigation (visit token).
- View: extend `tests/shared-view.test.js` (or new detail-view test) for
  button presence, `aria-label`, disabled attribute, hidden states.
- Backend `tests/unit/test_local_browse.py`: context `play` with a
  collection spanning >25 songs queues all songs and selects the correct
  `selected_index` (mock Subsonic client + MPD).
- Backend `tests/contract/test_local_api.py`: `/api/local/play` with
  context still returns `{"ok": true}` and queues the full collection.
- Playwright `tests/now-playing.spec.js`: add a collection-play journey per
  tab (press → POST observed/nav to now-playing for Local; error path for
  Spotify keeps list usable).

## Bundle & budget

Additive button + small helpers/hook code: expected delta well under ~1 KB
raw / ~0.5 KB gzip. `npm run verify:release` must pass within the existing
spec-011 budget; report raw + gzip vs baseline. No budget change proposed.

## Verification

- `cd backend && make check`
- `cd backend/web && npm run check`
- `cd backend/web && npm run verify:release` (rebuilds `dist/`, enforces
  budgets, runs e2e on production output)
- `node scripts/spec/check-index.mjs` (index row already present)

## Out of scope

- Home/Library grid-card play controls (FR-010, spec 014).
- Shuffle/repeat/queue UI.
- New backend playback endpoints or Soloist protocol changes.
- Host changes (MPD config, audio devices, systemd) — none.
