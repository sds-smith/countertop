# Research: Native Reload Icon and Local Artist Albums

## Decision: Use the existing 600px responsive breakpoint for reload visibility

- **Decision**: Keep the reload button in the existing Preact app and hide it
  at `max-width: 600px` using the established CSS media query. Render a
  Unicode reload glyph as its only visible content and retain
  `aria-label="Reload display"`.
- **Rationale**: `backend/web/app.css` already defines phone layout behavior
  at this breakpoint. CSS media queries react correctly to viewport resizing
  without a new mobile build, route, JavaScript display signal, listener, or
  dependency. Native button semantics preserve keyboard activation and the
  existing handler preserves reload behavior.
- **Alternatives considered**: JavaScript `matchMedia` is unnecessary state;
  a separate mobile remote violates FR-010; SVG, icon fonts, and dependencies
  violate the feature constraints and resource budget.

## Decision: Fetch an artist's albums through the existing LocalBrowse service

- **Decision**: Add `LocalBrowse.artist_albums(artist_id)` backed by the
  Subsonic `getArtist` response and the existing `_cached` helper, then expose
  it at `GET /api/local/artists/{artist_id}/albums`.
- **Rationale**: The artist identity is already an opaque validated ID,
  `LocalBrowse` already owns Subsonic normalization and bounded 60-second
  caching, and `main.py` already converts `InvalidSelection` to 422 and
  upstream failures to sanitized 503 responses. The response can reuse the
  catalog `{ "items": [Album] }` shape and `normalizeLocalItems`.
- **Alternatives considered**: Filtering global newest albums is incomplete;
  source-specific transport breaks existing flows; local search alters
  unrelated search behavior and cannot guarantee an authoritative collection.

## Decision: Add an explicit artist-albums screen to the existing hook

- **Decision**: Extend `useLocalBrowse` with selected-artist collection state,
  an `openArtist` action, and a `backToArtists` action. The artist-albums
  screen renders album cards through the existing local-card structure and
  calls `openDetail` unchanged.
- **Rationale**: The hook already owns local browse fetch status, library
  categories, collection detail navigation, and playback. This preserves the
  artists category on return and uses existing loading/empty/unavailable panels.
- **Alternatives considered**: Browser routing is outside the existing flow;
  a new artist-card child control violates FR-011; reusing detail state would
  conflate an album catalog with a track/playback collection.

## Decision: Verify source and generated assets

- **Decision**: Write mocked pytest and Playwright tests first, then run
  `npm run check` and `npm run verify:release`.
- **Rationale**: The release verifier rebuilds output, checks deterministic
  builds and asset limits, and runs Playwright against `dist`.
- **Alternatives considered**: Manual kiosk-only testing and source-only
  browser testing do not provide the required deterministic production coverage.
