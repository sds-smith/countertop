# Context Snapshot: Native Reload Icon & Local Artist Albums

**Status**: Phase 4 (Investigation) complete (2026-11-18, GPT-5.6 Sol) with
96% clarification confidence. The active specification is
`specs/013-native-reload-local-artists/spec.md`, mirrored in
`.specify/memory/spec.md`; its completed quality checklist is at
`specs/013-native-reload-local-artists/checklists/requirements.md`. This
snapshot preserves the locked decisions and clarification outcome for Phase 5
(`/speckit.plan`) in a new session.

## Active feature

- **Working title**: Native Reload Icon & Local Artist Albums
- **Feature directory**: `specs/013-native-reload-local-artists`.
- **Feature pointer**: `.specify/feature.json` now references the active
  feature directory.
- **Historical feature**: `012-kiosk-refresh-local` (Phase 7 implementation
  previously completed). Do not use it as active implementation guidance;
  its `AGENTS.md` pointer and `.specify/memory/spec.md` content are
  superseded by this snapshot and must be replaced once the new `spec.md`
  exists.

## Locked intent (three in-scope changes)

1. **Reload control scoped to the native kiosk display only.**
   - Today, `backend/web/app.js` always renders a persistent button
     (`class: "retry-button reload-display-control"`, text "Reload display",
     `onClick: () => location.reload()`) regardless of viewport.
   - Change: render this control only on the native kiosk display, not on a
     phone accessing the same responsive app ("mobile remote"). There is no
     separate remote route/build — it is the same Preact app at different
     viewport sizes.
   - Detection mechanism: **viewport width breakpoint**, reusing/extending
     the existing phone-sized breakpoint convention already present in
     `backend/web/app.css` (`@media (max-width: 600px) { .primary-nav { ... } }`).
     Hide the reload control at/below that breakpoint; show it above it. No
     new signal (no server-injected flag, no query param/route) — explicitly
     rejected in Discovery.
   - The `location.reload()` behavior, lack of dedup, and all other reload
     semantics from the `012-kiosk-refresh-local` feature are unchanged by
     this work; only visibility is scoped.

2. **Reload control becomes icon-only, not text.**
   - Replace the visible "Reload display" text node with a unicode glyph
     (e.g. `⟳`, exact glyph to be finalized in Plan/implementation) inside an
     `aria-hidden="true"` span, following the existing `controlButton`
     pattern in `backend/web/views/shared.js` (compare `◀◀`, `▶▶`, `◖` in
     `now-playing-view.js`).
   - The accessible name must be preserved for assistive tech — keep
     `aria-label="Reload display"` (or equivalent visually-hidden text) on
     the button itself so screen reader behavior does not regress.
   - No new dependency, icon font, or SVG asset — plain unicode glyph only,
     consistent with Constitution Principle V (no new runtime dependencies)
     and the app's existing icon convention.

3. **Local artist cards become clickable, navigating to a new
   artist-albums screen (no visual change to the artist card itself).**
   - Scope: **Local library only** — the "Artists" tab in
     `localLibraryView` (`backend/web/views/library-view.js`). Spotify's
     `libraryView` has no artists tab and is out of scope.
   - Current state: a local artist card renders only an image (or
     placeholder), name, and subtitle — no button of any kind (unlike
     album/playlist cards, which get a visible "Open" button via
     `local.openDetail`). `useLocalBrowse`'s `openDetail` in
     `backend/web/hooks/use-local-browse.js` currently early-returns for any
     kind other than `album`/`playlist`, so selecting an artist today does
     nothing.
   - **Locked behavior**: do NOT add a visible "Open" button or any other
     visual element to the artist card. Instead, add a click handler
     (keyboard-operable, e.g. a native `<button>`-semantics wrapper or
     `role="button"`+`tabindex`/`onKeyDown` if the card stays an `<article>`)
     directly to the existing card so that clicking/activating anywhere on
     it navigates to a **new mid-level screen** showing that artist's
     albums.
   - That new screen renders the artist's albums as **album cards, each
     with its own visible "Open" button** — i.e., it should look and behave
     like the existing album-card pattern (image, name, subtitle, "Open"
     button), reusing as much of the existing card/section rendering as
     practical rather than duplicating markup.
   - Opening an album from that screen drills into the **existing**
     track-list detail view (`localCollectionDetailView` in
     `backend/web/views/collection-detail-view.js`) — no changes to that
     track-list view are implied by this feature.
   - Back navigation from the artist-albums screen returns to the Local
     Library artists tab, consistent with the existing
     `setScreen("library")` convention used elsewhere in
     `use-local-browse.js`.
   - **Backend gap requiring new code**: `backend/app/local_browse.py`'s
     `LocalBrowse.collection()` only supports `kind in {"album", "playlist"}`
     and there is no call to the Subsonic `getArtist` endpoint anywhere in
     the codebase. Plan/implementation must add a method (e.g.
     `artist_albums(identity)`) that calls Subsonic `getArtist` and returns
     the artist's albums normalized the same way as `albums()`/`_items()`,
     exposed via a new FastAPI route (exact path TBD in Plan — e.g.
     `/api/local/collections/artist/{id}` as a sibling of the existing
     `/api/local/collections/{kind}/{collection_id}` route, or a dedicated
     route; Plan phase decides). This uses a Subsonic endpoint already
     treated as a fixed external interface under Constitution Principle II
     (External interfaces treated as fixed) — it is not a new runtime
     dependency. Follow the existing `BoundedTTLCache` caching pattern and
     `validate_id`/`OPAQUE_ID` input validation already used by
     `LocalBrowse`.

## Explicitly out of scope / rejected during Discovery

- No separate "mobile remote" route, build, or entry point is being created.
- No server-side kiosk-detection flag and no query-param/path-based
  detection for item 1 — viewport breakpoint only.
- No SVG icon or icon library for item 2 — unicode glyph only.
- No visible "Open" button (or any other visible UI change) on the local
  artist card for item 3 — click handler only; the new "Open" buttons live
  on the album cards in the new artist-albums screen, not on the artist
  card.
- No changes to Spotify library artist handling (it has none and this
  feature does not add any).
- No changes to the track-list detail view's rendering, play behavior, or
  the existing album/playlist `openDetail` flow beyond what's needed to
  route artist selection to the new screen instead of being a no-op.

## Constitution alignment notes (for Plan phase Constitution Check)

- Principle I (Test-First): new backend `artist_albums`/route and new
  frontend artist-click/albums-screen behavior each need failing tests
  before implementation, following existing patterns in
  `backend/web/tests/now-playing.spec.js` and the backend's local-browse
  test suite (locate the actual pytest file for `local_browse.py` in Plan
  research — not yet located in this Discovery pass).
- Principle II (Pluggable Source Abstraction / fixed external interfaces):
  Subsonic `getArtist` is an existing fixed external interface; adding a
  call to it is in-bounds. Hub/UI source-agnosticism is unaffected since
  this is Local-library-only browse UI, not transport/hub logic.
- Principle IV (DRY/YAGNI): the new artist-albums screen should reuse
  existing card rendering (`browseCard`/`collectionSection` in
  `views/shared.js`, or the local-card pattern in `library-view.js`) rather
  than introducing a third parallel card implementation.
- Principle V (Lightweight builds): no new runtime dependency anticipated
  (unicode glyph, no icon lib; existing Subsonic client reused). Plan must
  still record raw/gzip size deltas for the frontend change per the
  existing esbuild gate.
- Principle VI/VII: no secrets or resilience concerns identified; the new
  artist-albums fetch should follow the same unavailable/error-state
  pattern (`status: "unavailable"`) already used by `useLocalBrowse`.

## Phase 3 outcome

- The specification formalizes the three locked changes with 13 functional
  requirements, four production-asset requirements, five measurable success
  criteria, and no clarification markers.
- The retained assumptions are that the established phone breakpoint separates
  kiosk from remote presentation, existing artist-card content is sufficient
  without a visual affordance, and unavailable artist data uses the current
  unavailable-state treatment.
- Phase 4 must validate the specification rather than revisit locked
  decisions. In particular, retain viewport-only reload visibility,
  accessible unicode icon presentation, Local-only artist browsing, clickable
  artist cards without a new visual element, and preserved album-detail and
  playback behavior.

## Phase 4 clarification outcome

- A structured ambiguity and feasibility scan found no material unresolved
  decisions worth formal clarification; zero questions were required and the
  feature specification remains unchanged.
- Loading, successful-empty, and unavailable artist-album states can follow
  the existing Local Library state-panel conventions. The specification
  already distinguishes an empty album collection from retrieval failure.
- Existing local detail navigation already returns to the Local Library while
  preserving the selected `artists` category. The new mid-level
  artist-albums screen needs its own back action to that same Artists tab;
  album detail and playback semantics remain unchanged.
- Route shape, exact unicode reload glyph, cache key/TTL, and reuse of existing
  card helpers are implementation-design decisions for Plan, not functional
  ambiguities.
- Confidence is **96%**, exceeding the Phase 5 entry threshold.

## Phase 4 handoff

Start a new session, switch to **GPT-5.6 (Terra)**, and confirm intent to
proceed to Plan.
