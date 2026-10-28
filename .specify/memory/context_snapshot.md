# Context Snapshot — New Feature Initialization

**Feature:** `004-playlist-album-track-drilldown`

## User Intent

Start a new Spec-Kit feature for Playlist and album track-list drill-down,
implementing the deferred work identified in Phase 3B.5 of
`countertop_streamer_build_guide_option_b_soloist.md`.

The completed prior feature context has been purged from `.specify/memory/`.
Its historical artifacts are not the active feature source of truth.

## Scope Anchor

The feature should let a listener open a playlist or album from the existing
library/browse UI, view a bounded track list, and perform the appropriate
track actions. The exact backend contract, normalized data model, caching
policy, loading/empty/unavailable behavior, navigation/state handling, and
acceptance coverage must be established through Discovery and the subsequent
Spec-Kit artifacts.

## Non-Negotiable Constraints

- Read and follow `constitution.md`; test-first development is mandatory.
- Automated external I/O must be mocked; tests must not contact Spotify, Soloist,
  the Pi, or external artwork hosts.
- Preserve source-agnostic transport controls and live Now Playing behavior.
- Keep the Raspberry Pi 3B+/1 GB resource budget in mind: bounded responses,
  DOM, caches, and network activity; no speculative frontend dependencies.
- Keep artwork same-origin through the existing bounded proxy; never expose
  secrets or place arbitrary remote artwork URLs in the browser.
- Preserve the existing static Preact frontend architecture unless Discovery
  and planning justify a constrained change.

## Intent Lock (confirmed with user)

1. **Card behavior (everywhere — Home, Library, Search):** Playlist/album
   cards keep today's existing direct "Play" action (`POST
   /api/spotify/play` with the playlist/album URI, unchanged) **plus** a new
   open affordance (e.g. tap/chevron) that navigates into a new track-list
   drill-down screen. This applies uniformly across all three existing views
   that render playlist/album cards, not just Library.
2. **Track-list screen:**
   - Header shows one large playlist/album artwork image (proxied
     same-origin through the existing `/art/spotify?url=...` proxy); track
     rows are text-only (track name, artist, duration) — explicitly NO
     per-row artwork, to keep DOM/network weight down (Principle V).
   - Tracks are paginated with a "Load more" control — bounded per-page
     fetch, not a single unbounded list and not infinite scroll.
   - Tapping a track triggers **contextual play**: it plays the whole
     album/playlist starting at that track's position (Spotify
     `context_uri` + `offset` semantics), NOT just that single track's URI
     in isolation.
   - No per-track Queue action in this feature (Search's existing per-track
     Queue action is unaffected and unchanged; drill-down tracks are
     play-only).
   - Back navigation returns to whichever view (Home/Library/Search)
     originated the drill-down. No in-memory persistence of previously
     fetched tracks or scroll position — reopening the same playlist/album
     re-fetches (subject to the new backend cache's TTL).
3. **Backend contract (new):** One or more new endpoints to fetch a
   playlist's or album's tracks, paginated (offset/limit or Spotify's native
   pagination cursor — exact shape deferred to research/plan). Whether this
   is implemented as two endpoints (`GET
   /api/spotify/playlist/{id}/tracks`, `GET
   /api/spotify/album/{id}/tracks`) or one generic endpoint parameterized by
   URI is an open planning decision — not locked by the user, explicitly
   deferred to `/speckit.plan` research. Response items should follow the
   existing normalized browse-item shape conventions where applicable
   (`kind`, `uri`, `name`, `subtitle`, `image`) plus whatever additional
   fields contextual play requires (e.g. position/offset, duration).
4. **Caching:** New track endpoint(s) MUST use the existing
   `BoundedTTLCache`/LRU pattern already implemented for
   playlists/albums/recent in `backend/app/browse.py` (same architectural
   approach; TTL value and cache key design, e.g. keyed by
   `(uri, page/offset)`, are planning-phase details). This was presented as
   a recommendation grounded in Principle IV (DRY — reuse existing cache
   abstraction) and Principle V (Pi resource budget — avoid redundant
   Spotify API calls on every open/back/reopen cycle) and accepted by the
   user without modification.
5. **Play contract extension:** `POST /api/spotify/play` currently accepts
   `{"uri": "spotify:..."}` for direct card-level play (track, album, or
   playlist URIs) — this shape and behavior is explicitly preserved
   unchanged for card-level Play. Contextual play from a track row inside
   drill-down will likely require extending this endpoint's accepted
   request body (e.g. an optional `context_uri` + `offset` pair) or adding
   a new endpoint — the user confirmed this split (existing endpoint/shape
   untouched for cards; new contextual capability needed only for
   in-drill-down track taps) but the exact request/response contract shape
   is explicitly NOT decided here and must be resolved in
   `/speckit.specify` and `/speckit.plan` against the real Spotify Web API
   playback-context semantics.
6. **Everything else carries over from the constitution and the shipped
   `003-library-view-and-browse` feature's established patterns**: test-first
   development with failing tests before implementation (Principle I);
   mock-only automated I/O — no automated test may contact Spotify, Soloist,
   the Pi, or an external artwork host; source-agnostic transport controls
   (`can.*` capability map) remain completely untouched by this
   Spotify-specific content feature (Principle II); layering stays intact —
   frontend does not parse Spotify wire formats, only consumes normalized
   backend JSON (Principle III); no new frontend dependency, router,
   bundler, or runtime — extend the existing single-file Preact app
   (`backend/web/app.js`, `client-core.js`, `app.css`) and existing
   pytest/Node/Playwright test suites, following the same
   loading/empty/success/`503`-unavailable state pattern already
   established for Home/Library/Search (Principle V, VII); artwork stays
   same-origin via the existing proxy, never a raw remote URL in the DOM
   (Principle VI).

## Explicitly Deferred / Open (NOT decided in Discovery)

- Exact new backend endpoint shape(s) (one generic vs. two
  resource-specific endpoints).
- Exact pagination mechanics (offset/limit vs. Spotify API's native cursor
  pagination) and the per-page bound size.
- Exact cache TTL value and cache key design for the new track cache.
- Exact `POST /api/spotify/play` contextual-play request/response contract
  change (or new endpoint) needed to support "play from track N" semantics.
- Exact open-affordance UI treatment on cards (chevron icon vs. whole-card
  tap-to-open with a separate Play button zone, etc.) — a plan/UI-detail
  decision, not a product-intent decision.

These are intentionally left open for `/speckit.specify` and
`/speckit.plan` to resolve against the real Spotify Web API and the
existing codebase, not because they're unresolved product decisions.

## Phase 4 Clarification Decisions

The Phase 4 investigation resolved five behavior and recovery ambiguities in
`spec.md`:

1. Unavailable or unplayable entries remain visible as disabled
   "Unavailable" rows. Their original ordinal positions are retained so later
   playable tracks use correct contextual playback offsets.
2. A failed Load more request preserves already displayed tracks and shows an
   inline error with a listener-controlled Retry action; it does not replace
   the whole list or retry indefinitely.
3. Back restores the originating browse view's existing browse data, filters
   or search query, results, and scroll position. The no-persistence rule
   applies only to drill-down tracks and drill-down scroll.
4. A collection whose entries are all unavailable still shows those disabled
   rows. Empty is reserved for a collection with zero entries.
5. A contextual playback failure preserves the track list, shows an explicit
   playback error, and permits another track selection attempt.

The remaining open items are implementation decisions intentionally deferred
to planning, not unresolved product behavior. Clarification confidence is 95%.

## Phase State

Phase 1 anchor is complete: `constitution.md` was read and its Immutable Laws
are acknowledged for this feature. Phase 2 Discovery is complete: intent was
explicitly confirmed with the user (see Intent Lock above).

Phase 3 Definition is complete. The durable feature specification is at
`specs/004-playlist-album-track-drilldown/spec.md`, with its completed quality
checklist at `specs/004-playlist-album-track-drilldown/checklists/requirements.md`.
It translates the intent lock into prioritized listener journeys, testable
functional requirements, bounded paging and resource outcomes, recovery
states, scope exclusions, and assumptions. The specification deliberately
defers implementation decisions about the collection-detail interface,
pagination representation and bound, cache expiry/key design, and contextual
playback request shape to planning.

Phase 4 Investigation is complete. Five accepted clarifications were encoded
in the specification, and the feature has reached 95% clarification
confidence.

Next phase: Phase 5 Manifest & Roadmap. Start a new session with GPT-5.6
(Terra) and confirm that you want to proceed to Plan.
