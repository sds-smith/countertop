# Context Snapshot: Simplified Album/Playlist Cards and Playlist Art Fix

**Status**: Phase 4 (Investigation) completed on 2026-11-19. The active feature
directory is `specs/014-simplify-media-cards`; its complete specification is
in `spec.md`, and `.specify/feature.json` points to it. The prior feature,
`013-native-reload-local-artists`, remains only as a historical artifact and
is not the active feature.

## Source of truth for this snapshot

This file records the conversational nuance and architectural decisions from
Phases 2-4 that are not fully represented in the canonical feature
specification.

## User's original request (verbatim intent)

1. Simplify the album card in both Spotify and Local Library views: the album
   cover image fills the full height and width of the card, and the full
   card area is clickable to open the track list. All other elements
   (name, subtitle, separate Open button, play-row chrome) are removed from
   the card face.
2. Fix the "No art" issue on every playlist card in the Spotify library. The
   real Spotify app shows a generated collage of the first four tracks'
   album art as the default playlist cover. If achievable, simplify the
   playlist card the same way as the album card, with the playlist name
   added back underneath the cover image.

## Root-cause investigation finding (load-bearing — do not re-derive from scratch)

Traced why "No art" appears on nearly every Spotify playlist card:

- `backend/app/artwork.py`'s `is_approved_spotify_artwork_url()` allow-lists
  hosts `{"i.scdn.co", "mosaic.scdn.co"}` (`SPOTIFY_ARTWORK_HOSTS`), but then
  additionally requires `parsed.path.startswith("/image/")`.
- Album art URLs are shaped `https://i.scdn.co/image/<hash>` and pass.
- Spotify's playlist mosaic images — the official "four album covers"
  collage, generated server-side by Spotify whenever a playlist's tracks
  span 4+ distinct albums — are shaped
  `https://mosaic.scdn.co/640/<hash>` (and `/300/`, `/60/` for smaller
  sizes), confirmed against Spotify's own Web API docs
  (developer.spotify.com/documentation/web-api/concepts/playlists, "Using
  Playlist Images"). These never start with `/image/`, so every mosaic URL
  Spotify already returns is silently rejected by this one path check, both
  in `browse.py`'s `_image()` (used when normalizing `playlists()` and
  `_collection()`) and defense-in-depth in `SpotifyArtworkProxy.fetch()`
  (`/art/spotify` route in `main.py`).
- **Conclusion**: this is a pure validation-logic bug, not a data-availability
  problem. Spotify already returns the mosaic/collage URL in the existing
  `current_user_playlists()` list response and the single-playlist metadata
  call (`Browse.playlists()`, `Browse.collection_page()` in
  `backend/app/browse.py`) — no additional Spotify Web API calls, no
  client-side collage composition, no new image-processing dependency, and
  no change to the existing cache TTLs (300s playlist-list cache, 86400s
  image-proxy cache) are needed. The fix is narrowly: extend the path check
  for the `mosaic.scdn.co` host to accept the numeric size-segment path
  (`/640/`, `/300/`, `/60/`) in addition to `/image/` for `i.scdn.co`. Do not
  broaden the check beyond that (e.g., do not accept arbitrary paths on
  either host — keep per-host path validation specific).
- A small residual set of playlists may legitimately have no Spotify-provided
  image at all (e.g., an empty playlist with zero tracks, per Spotify's docs:
  "Nothing, if the playlist has no tracks"). These still need a placeholder
  state — see Locked Decisions below for its required look.

## Locked Decisions (confirmed by user 2026-11-19)

1. **Album cards — Spotify and Local Library, `kind === "album"` only**
   - Cover image fills 100% of the card's height and width.
   - All other visible elements removed from the card face: no name, no
     subtitle, no separate "Open" button, no play-row chrome.
   - The entire card becomes a single clickable/touchable/keyboard-operable
     control. Activating it opens the track list (the existing detail view),
     replacing today's two-affordance pattern (tap image = play, tap "Open"
     button = open detail).
   - The one-tap "play whole album from the grid" affordance is removed from
     the grid entirely; playing happens from inside the track-list/detail
     view (existing detail-view playback entry points), not from the grid.
   - Accessible name is carried via `aria-label` only (e.g., `"Open <album>
     by <artist>"`) — no visually-hidden caption, no hover/focus-reveal text.
   - Explicitly OUT of scope: track rows (`kind === "track"`), recent-history
     rows (`kind === "recent"`), and Local Library artist cards
     (`kind === "artist"`) — all keep their current layout, including their
     current play/queue affordances on track and recent rows. Do not
     refactor `browseCard`/`localCard` in a way that changes their rendering
     for these kinds.

2. **Playlist cards — Spotify and Local Library, `kind === "playlist"` only**
   - Same full-bleed, fully-clickable treatment as the album card (see above:
     image fills the card, whole card opens the track list, no separate
     Open/play affordance, `aria-label` for accessible name).
   - Addition versus the album card: the playlist name is rendered visibly
     below the cover image (not inside/overlaying it).
   - Apply this to both Spotify playlist cards and Local Library playlist
     cards for visual consistency, even though Local Library's Subsonic-backed
     playlist art (`local_browse.py`'s `coverArt` → `/art/local/{id}`) was
     never affected by the Spotify mosaic bug — only the Local playlist
     card's *layout* changes, not its art-fetching logic.
   - Spotify fix: apply the root-cause validation fix described above so the
     real Spotify-generated mosaic/cover already present in existing API
     responses renders correctly. Do not add N+1 per-playlist API calls, a
     client-composed CSS collage, or an image-processing dependency to build
     a collage ourselves — Spotify already provides one when it can.
   - For the residual case where Spotify truly has no image (e.g., a
     playlist with zero tracks), keep a placeholder, but it must be a
     distinct, purpose-built placeholder graphic/treatment — explicitly NOT
     the current literal "No art" text block (`.browse-art-placeholder`
     content in `shared.js`/`library-view.js`). The exact visual replacement
     is a design decision for Plan/implementation, not specified further by
     the user, other than that it must be visually identifiable as "this
     playlist has no cover" rather than reusing the plain "No art" text.

3. **Preservation requirements**
   - Track/recent card layout, play/queue buttons on those kinds, search
     results rendering for tracks, and all existing playback/queue behavior
     are unchanged.
   - Local Library artist cards are unchanged (no click-to-browse-albums
     behavior is in scope here — that was the prior, now-purged, feature
     013; do not reintroduce it as part of this feature).
   - Existing cache TTLs (`Browse._cached` 300s for playlists/albums, 600s
     search, 60s collection page, `SpotifyArtworkProxy` 86400s HTTP cache
     header) are unchanged. No new background polling, no new large
     in-memory caches (constitution Principle V).
   - No new JS/Python dependency, build step, or asset is introduced solely
     for this feature (constitution Principle V — esbuild-only bundling,
     Pi 3B+ resource budget).

## Key files already identified (for Phase 3/5 grounding, re-verify at Plan time)

- `backend/app/artwork.py` — `is_approved_spotify_artwork_url`,
  `SPOTIFY_ARTWORK_HOSTS`, `SpotifyArtworkProxy.fetch` (root-cause fix site).
- `backend/app/browse.py` — `_image`, `_normalize`, `_collection`,
  `Browse.playlists`, `Browse.albums`, `Browse.collection_page` (Spotify
  playlist/album normalization; no changes needed beyond the artwork fix
  flowing through automatically).
- `backend/app/local_browse.py` — `local_artwork_path`, local item
  normalization (`cover_art_id`/`image`); Local art-fetch logic is correct
  today and is not touched, only the card layout consuming it.
- `backend/web/views/shared.js` — `browseCard` (Spotify-side shared card
  used for tracks/albums/playlists/recents today) — needs a card-kind split
  so only `album`/`playlist` get the new full-bleed/clickable treatment.
- `backend/web/views/library-view.js` — `localCard` (Local Library card,
  shared today across artist/album/playlist) — same kind-split need.
- `backend/web/app.css` — `.browse-card`, `.card-play`, `.card-copy`,
  `.browse-art-placeholder`, `.local-card` and related rules — will need new
  rules for the full-bleed album/playlist card variant and the new
  no-image-placeholder treatment, without breaking the unchanged
  track/recent/artist card rules that currently share these classes.
- Existing detail/track-list open path (`openDetail`, `local.openDetail`,
  `LocalBrowse.play`) is reused as-is as the destination when a
  simplified card is activated; no new navigation/transport path is added.

## Phase 3 definition record

Phase 3 created and validated:

- `specs/014-simplify-media-cards/spec.md`
- `specs/014-simplify-media-cards/checklists/requirements.md`
- `.specify/feature.json`, pointing to the new feature directory
- `.specify/memory/spec.md`, linking the active lifecycle memory to the
  canonical feature specification

The specification has three independently testable stories: a cover-only
album entry point, a cover-first playlist entry point with a visible name, and
preservation of all unrelated browse/playback flows. It has 12 functional
requirements, 3 production-asset requirements, 6 measurable success criteria,
no unresolved clarification markers, and a completed quality checklist.

No user decision remains ambiguous enough to block clarification or planning.
The only intentionally deferred implementation choice is the appearance of the
playlist-without-cover placeholder. It must be a distinctive treatment,
require no new asset, and must not display literal `No art` text.

## Phase 4 clarification record

Phase 4 reviewed the specification against the complete clarification taxonomy,
the Phase 2 locked decisions, the current card rendering paths, and the project
constitution. No critical ambiguity warranted a user question:

- Core album and playlist behavior, activation methods, accessible naming,
  artwork fallbacks, and preservation boundaries are explicit and testable.
- The Spotify collage failure has a confirmed, narrow feasibility path:
  preserve host-specific validation while accepting only Spotify's documented
  numeric mosaic paths. No data-model, transport, cache, or dependency decision
  remains open.
- Loading, unavailable, and empty collection behavior is preserved by FR-011;
  missing-art behavior is explicitly covered by the edge cases and FR-008.
- Security, resource, production-build, and regression constraints are covered
  by FR-009, FR-012, PAR-001 through PAR-003, and SC-005 through SC-006.
- The exact asset-free playlist placeholder styling is appropriately deferred
  to planning/implementation because it does not alter architecture or
  acceptance semantics.

Clarification confidence is greater than 90%. No clarification bullets were
added to `spec.md` because no questions were asked or answered.

## Plan-critical constraints

- Album cards only: cover-only, entire card opens the existing detail view,
  accessible name only, no grid-level whole-album play action.
- Playlist cards only: same card-wide open action, cover area, and accessible
  behavior, plus a visible name below the cover.
- The existing Spotify playlist data already supplies its official mosaic.
  Fix its rejection at the artwork approval boundary; do not add playlist
  requests, compose a collage, or add an image dependency.
- Preserve strict per-host artwork path validation. Standard `i.scdn.co`
  album-image paths and standard `mosaic.scdn.co` numeric-size paths must be
  handled explicitly; arbitrary paths remain rejected.
- Leave tracks, recents, Local Library artists, search, source health and
  identity, playback/queue behavior, cache lifetimes, and source transport
  paths unchanged.
- Add no dependency, new media asset, new polling, expanded cache,
  mobile-specific path, or Local Library artist navigation.
- The plan must satisfy Constitution Principle I with red-green-refactor tests,
  Principle V with built-asset browser verification and raw/gzip size baseline
  or budget, and Principle III by retaining the existing detail/navigation
  paths.

## Handoff

Phase 4 is complete. In a new session, select **GPT-5.6 (Terra)** and confirm
you want to proceed to Plan (`/speckit.plan`). Read this snapshot and
`specs/014-simplify-media-cards/spec.md` before starting Phase 5.
