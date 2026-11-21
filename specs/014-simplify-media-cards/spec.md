# Feature Specification: Simplify Media Cards

**Feature Branch**: `014-simplify-media-cards`  
**Created**: 2026-11-19  
**Status**: Draft  
**Input**: User description: "Simplify album and playlist cards in Spotify and Local Library views, restore Spotify playlist artwork, and preserve all unrelated browse and playback behavior."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Open an Album from Its Cover (Priority: P1)

As a listener browsing either music library, I can activate an album cover
directly to view that album's tracks without seeing duplicated card controls or
metadata.

**Why this priority**: Opening an album is the primary browse action, and a
single obvious action makes the grid faster to scan and operate on a touch
display.

**Independent Test**: Browse album cards in each library and activate a card by
touch, pointer, and keyboard; each activation opens the existing track list.

**Acceptance Scenarios**:

1. **Given** an album with cover artwork in either library, **When** a listener
   views the album grid, **Then** its cover fills the card and no title,
   subtitle, separate open control, or grid-level play control is visible.
2. **Given** a Local Library album without cover artwork, **When** a listener
   views the album grid, **Then** its cover-area fallback identifies the album
   and artist without adding controls or a caption outside the cover.
3. **Given** an album card, **When** a listener activates any part of the
   card by touch, pointer, Enter, or Space, **Then** the existing album track
   list opens.
4. **Given** an album card, **When** a screen-reader user focuses it, **Then**
   its accessible name identifies the album and its artist and communicates
   that activation opens the album.

---

### User Story 2 - Browse a Playlist with Its Artwork (Priority: P1)

As a listener browsing either music library, I can recognize and open a
playlist from a simple cover-first card, while still seeing the playlist name.

**Why this priority**: Playlists are a primary library collection and currently
lose useful recognition when their artwork does not render.

**Independent Test**: Browse playlist cards in both libraries and activate
each card by touch, pointer, and keyboard; verify the existing playlist track
list opens and the playlist name remains visible.

**Acceptance Scenarios**:

1. **Given** a playlist with artwork in either library, **When** a listener
   views the playlist grid, **Then** the artwork fills the card's cover area,
   the playlist name is visibly shown below it, and no separate open or
   grid-level play control is visible.
2. **Given** a playlist card, **When** a listener activates any part of the
   card by touch, pointer, Enter, or Space, **Then** the existing playlist
   track list opens.
3. **Given** a Spotify playlist that provides its standard collage artwork,
   **When** a listener views the playlist grid, **Then** that supplied artwork
   is shown instead of a missing-art message.
4. **Given** a playlist that has no supplied artwork, **When** a listener
   views the playlist grid, **Then** a distinct playlist-cover placeholder is
   shown rather than literal "No art" text.

---

### User Story 3 - Preserve Other Browse and Playback Flows (Priority: P2)

As a listener, I retain the existing controls and appearance for content that
is not an album or playlist card.

**Why this priority**: The card simplification must not regress established
track, recent-history, artist, search, queue, or playback behavior.

**Independent Test**: Compare track, recent-history, and Local Library artist
cards before and after the change, then use their existing playback and browse
controls.

**Acceptance Scenarios**:

1. **Given** a track or recent-history item, **When** a listener views or
   activates it, **Then** its existing layout and play/queue controls remain
   available and behave unchanged.
2. **Given** a Local Library artist card, **When** a listener views or
   activates it, **Then** it retains its existing layout and behavior and does
   not become an artist-albums entry point.
3. **Given** a listener searches or controls playback, **When** the change is
   present, **Then** existing search results, source identity and health
   presentation, queue behavior, and playback controls behave unchanged.

### Edge Cases

- A Spotify playlist may legitimately have no supplied cover, including an
  empty playlist; it must still be identifiable and openable.
- A Spotify image URL that is not an approved standard album image or approved
  playlist collage image must remain unavailable to the application.
- An album or playlist with unavailable artwork must remain operable through
  its single card action.
- Keyboard focus must remain visible for every newly card-wide interactive
  control.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST present album cards in both the Spotify and
  Local Library browse views as cover-only, card-wide entry points to the
  existing album track list.
- **FR-002**: Album cards MUST not visibly show a name or subtitle outside the
  cover area, a separate open action, or a grid-level play action. A Local
  Library album without artwork MUST identify its album and artist inside the
  cover-area fallback.
- **FR-003**: The full area of every album card MUST be operable by touch,
  pointer, and keyboard, with Enter and Space opening the existing album track
  list.
- **FR-004**: Each album card MUST expose an accessible name that identifies
  the album and artist and describes the open action without adding a visible
  or hover-only caption.
- **FR-005**: The system MUST present playlist cards in both browse views as
  card-wide entry points to the existing playlist track list, with the cover
  area filled by artwork or a playlist-specific placeholder and the playlist
  name visibly shown below the cover.
- **FR-006**: Playlist cards MUST not visibly show a separate open action or
  grid-level play action, and MUST remain operable by touch, pointer, Enter,
  and Space with an accessible name that describes the open action.
- **FR-007**: The system MUST render standard Spotify-provided playlist
  collage artwork in the Spotify library when it is supplied by the existing
  playlist collection response.
- **FR-008**: The system MUST use a distinct visual placeholder for playlists
  without supplied artwork and MUST NOT display the literal text "No art" for
  that state.
- **FR-009**: The system MUST continue to reject unapproved artwork locations;
  support for standard playlist collage artwork MUST NOT broaden approval to
  arbitrary image locations.
- **FR-010**: Track, recent-history, and Local Library artist cards MUST
  retain their current layouts, actions, and behavior.
- **FR-011**: Existing detail views, playback and queue behavior, search
  rendering, source identity and health presentation, cache lifetimes, and
  source communication behavior MUST remain unchanged.
- **FR-012**: The feature MUST not introduce a new runtime dependency, a new
  media asset, additional playlist lookups, client-composed playlist collages,
  background polling, or an expanded in-memory cache.
- **FR-013**: Album and playlist collection cards MUST be approximately half
  the previous width, with increased horizontal and vertical grid spacing,
  without changing track, recent-history, search, or Local artist card sizing.

### Production Asset Requirements

- **PAR-001**: The published interface MUST continue to be delivered as the
  project's production asset set rather than development-only resources.
- **PAR-002**: The changed production assets MUST remain within the established
  or explicitly declared raw and compressed size budget for the target device.
- **PAR-003**: Automated browser verification MUST exercise the published
  production assets for the changed browse interactions.

### Key Entities *(include if feature involves data)*

- **Media card**: A browse-grid representation of an album, playlist, track,
  recent-history item, or local artist, including its kind, label, artwork
  availability, and available actions.
- **Playlist artwork**: An optional cover supplied for a playlist, including
  the standard Spotify-generated collage when available.
- **Track-list detail**: The existing destination that presents an album's or
  playlist's tracks and its established playback entry points.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of album cards in both libraries show a cover-only face and
  open their existing track list from a single card-wide activation.
- **SC-002**: 100% of playlist cards in both libraries show a card-wide open
  action, retain a visible playlist name, and open their existing track list
  from a single activation.
- **SC-003**: 100% of keyboard activation checks for album and playlist cards
  succeed with both Enter and Space and retain a visible focus indicator.
- **SC-004**: Spotify playlists with a supplied standard collage artwork
  render that artwork in all tested playlist collection states; tested
  playlists without artwork show the dedicated placeholder and never literal
  "No art" text.
- **SC-005**: All existing automated checks for unaffected track, recent,
  artist, search, health, and playback flows continue to pass.
- **SC-006**: Production browser checks pass against built assets, and their raw
  and compressed sizes are at or below the declared feature budget.

## Assumptions

- The existing album and playlist track-list views remain the desired
  destinations and already provide the appropriate playback entry points.
- Spotify continues to include standard playlist collage artwork in the
  existing playlist collection data when artwork is available.
- The current approved artwork policy remains the security boundary; only the
  defined standard playlist collage form needs to be recognized in addition to
  existing album artwork.
- The visual design of the distinct no-cover playlist placeholder will be
  selected during implementation without introducing a separate asset.
- This feature excludes new Local Library artist navigation and any changes to
  mobile-specific navigation, source adapters, transport paths, cache
  lifetimes, or third-party dependencies.
