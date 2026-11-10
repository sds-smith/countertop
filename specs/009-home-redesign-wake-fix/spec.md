# Feature Specification: Home Redesign and Wake Fix

**Feature Branch**: `009-home-redesign-wake-fix`
**Created**: 2026-11-10
**Status**: Draft
**Input**: User description: "Redesign the Home screen with a read-only now-playing summary and source navigation, label recently played tracks by source, reorder Home as the default navigation view, and permanently remove the persisted boot placeholder that blocks touch interaction."

## Clarifications

### Session 2026-11-10

- Q: Which sources must “Recently played” include in this release? → A: Spotify API history plus Local and AirPlay tracks observed during the current backend session.
- Q: What should selecting a recently played card do? → A: Replay through its source when supported; AirPlay entries are read-only.
- Q: Where should each Home source entry navigate? → A: Spotify opens Library, Local opens Local, and AirPlay is disabled for browsing.
- Q: How should merged recent history handle repeats and limits? → A: Keep every play event and show the newest 30 events overall.
- Q: How should source-row availability behave? → A: Enable healthy Spotify and Local rows; label AirPlay “Playback only” and disable browsing.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reach the Live Interface Immediately (Priority: P1)

As a listener, I see the live application interface after it starts, without a
stale waiting screen below it that can be mistaken for an unresponsive screen.

**Why this priority**: The duplicate boot placeholder blocks confidence in the
appliance and makes a working touch interface appear broken.

**Independent Test**: Start the application, wait for its live interface to
appear, navigate among main views, and verify no boot placeholder remains in
the page.

**Acceptance Scenarios**:

1. **Given** the application displays its initial loading message before the
   live interface is ready, **When** the live interface first appears, **Then**
   the initial loading message is fully removed from the document.
2. **Given** the live interface has appeared, **When** a listener visits Home
   or any other main view, **Then** no duplicate waiting content is visible or
   reachable by scrolling.
3. **Given** the display enters its existing idle state, **When** the listener
   performs the first touch or keyboard action, **Then** the existing wake
   behavior continues to work and no stale loading content receives the input.

---

### User Story 2 - Understand Playback from Home (Priority: P1)

As a listener, I can open Home first and immediately see a concise summary of
the currently active playback, then open the full Now Playing screen when I
need controls.

**Why this priority**: Home becomes the landing surface, so it must provide a
trustworthy at-a-glance playback status without duplicating transport controls.

**Independent Test**: Provide current playback from each available source,
open Home, and verify the summary matches the active playback and opens the
full Now Playing screen when selected.

**Acceptance Scenarios**:

1. **Given** any playback source is active, **When** a listener opens Home,
   **Then** Home shows its artwork when available, track title, artist, and
   playback state using the same current playback information as the full Now
   Playing screen.
2. **Given** the Home playback summary is shown, **When** a listener selects
   it, **Then** the full Now Playing screen opens.
3. **Given** no current track or artwork is available, **When** Home is shown,
   **Then** the summary presents a clear fallback without invented metadata,
   broken artwork, or transport controls.

---

### User Story 3 - Browse from a Source List (Priority: P2)

As a listener, I can select a configured playback source from Home and go
directly to that source's existing browse experience without changing which
source currently owns playback.

**Why this priority**: The source list makes the appliance's multiple music
libraries discoverable while preserving established playback arbitration.

**Independent Test**: On Home, select each listed source and verify it opens
the appropriate existing browse experience while active playback is unchanged.

**Acceptance Scenarios**:

1. **Given** Home is displayed, **When** configured Spotify, AirPlay, and
   Local sources are available, **Then** each is listed with a clear label;
   Spotify opens Library, Local opens Local, and AirPlay is disabled for
   browsing.
2. **Given** a source is currently unavailable, **When** Home is displayed,
   **Then** it remains visible but its browse destination is disabled; AirPlay
   remains visible, labeled "Playback only," and disabled for browsing.
3. **Given** a listener selects Spotify or Local from Home, **When** Library or
   Local opens respectively, **Then** the active playback source and its
   transport behavior do not change solely because of that selection.

---

### User Story 4 - Recognize Recent Track Origins (Priority: P2)

As a listener, I can see which playback source supplied each recently played
track on Home, while retaining the familiar recent-track collection.

**Why this priority**: Source attribution prevents ambiguity when the listener
uses more than one library or playback service.

**Independent Test**: Supply recently played tracks from supported sources,
open Home, and verify every displayed card has a compact, recognizable source
badge or icon while existing loading, retry, empty, and unavailable states
remain usable.

**Acceptance Scenarios**:

1. **Given** recently played tracks from one or more supported sources,
   **When** Home is displayed, **Then** every displayed track card includes a
   small source badge or icon.
2. **Given** a supported source has no recent tracks, **When** Home is
   displayed, **Then** its absence does not hide or mislabel recent tracks
   from other sources.
3. **Given** recent-track data is loading, empty, unavailable, or retrying,
   **When** Home is displayed, **Then** the established state treatment
   remains available and understandable.
4. **Given** a recent Spotify or Local track supports replay, **When** the
   listener selects its card, **Then** playback starts through that track's
   originating source; an AirPlay recent entry remains visibly read-only.

---

### User Story 5 - Start on Home and Find Navigation Consistently (Priority: P3)

As a listener, I land on Home when the application starts and see Home first
in the primary navigation without losing access to the existing views.

**Why this priority**: This makes the new overview intentional while retaining
the existing information architecture.

**Independent Test**: Start the application and inspect the primary navigation
to verify Home opens initially and precedes the unchanged relative order of
all remaining views.

**Acceptance Scenarios**:

1. **Given** the application starts, **When** the live interface appears,
   **Then** Home is the initial view.
2. **Given** the primary navigation is shown, **When** a listener scans it,
   **Then** Home appears first and Now Playing, Library, Search, and Local
   remain in their prior relative order.
3. **Given** Home is displayed, **When** the listener looks for playlists,
   **Then** Home does not show a playlists section while existing playlist
   access outside Home remains unchanged.

### Edge Cases

- The current source has incomplete metadata, no artwork, or no active track;
  Home must show established fallbacks without collapsing the layout.
- A source changes playback while Home is open; the playback summary must
  reflect the current active playback rather than a source-specific stale copy.
- A configured source is unavailable or has no browse destination; its Home
  entry must communicate that state without changing active playback.
- An AirPlay track appears in recent history but cannot be recreated by the
  appliance; its card must not imply or expose a replay action.
- Recently played data contains tracks from several sources, one source only,
  or no sources; every shown card must retain correct attribution and no
  synthetic card may be added for missing sources.
- The same track is played repeatedly, including from different sources; each
  play remains a distinct timestamped event in newest-first order.
- The backend restarts after observing Local or AirPlay playback; those
  session-observed entries may be absent afterward, while Spotify API history
  remains available.
- A listener returns to Home after using another view; Home must not restore
  the removed playlists section or the initial boot placeholder.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST permanently remove the initial loading
  placeholder from the document once the live application interface first
  renders; it MUST NOT remain visible, scrollable, focusable, or interactive
  in any later view during that session.
- **FR-002**: The system MUST preserve the current idle and first-input wake
  behavior while ensuring the live interface, rather than a stale loading
  placeholder, receives input after startup.
- **FR-003**: The system MUST make Home the initial view and place Home first
  in primary navigation, retaining the current relative order of Now Playing,
  Library, Search, and Local.
- **FR-004**: Home MUST show a read-only current-playback summary containing
  available artwork, title, artist, and playback state for whichever source is
  currently active.
- **FR-005**: Selecting the Home playback summary MUST open the existing full
  Now Playing view. The summary MUST NOT introduce playback transport controls.
- **FR-006**: Home MUST list Spotify, AirPlay, and Local as configured
  playback sources and expose each source's availability state. Spotify MUST
  link to Library only when its existing health signal reports available, and
  Local MUST link to Local only when local-library health reports available.
  AirPlay MUST be labeled "Playback only" and disabled for browsing.
- **FR-007**: Selecting Spotify or Local from Home MUST navigate only to its
  specified browse destination; it MUST NOT select, start, stop, or otherwise
  change the active playback source.
- **FR-008**: Home MUST retain its recently played collection and its existing
  loading, retry, empty, and unavailable state treatment, but MUST remove its
  playlists section. Playlist access outside Home MUST remain unchanged.
- **FR-009**: Every recently played track shown on Home MUST include a compact
  source badge or icon that accurately identifies its originating playback
  source.
- **FR-010**: Home MUST merge Spotify API history with Local and AirPlay tracks
  observed during the current backend session, preserve repeated plays as
  distinct timestamped events, and show the newest 30 events overall in
  newest-first order with correct source attribution. Session-observed Local
  and AirPlay history need not survive a backend restart.
- **FR-011**: Selecting a replayable Spotify or Local recent track MUST start
  playback through its originating source. AirPlay recent entries MUST be
  presented as read-only and MUST NOT expose a replay action.
- **FR-012**: The Home playback summary, source list, and recently played
  attribution MUST remain source-agnostic in their core behavior and MUST use
  the application's existing active-playback and availability information.
- **FR-013**: The feature MUST retain existing source-availability fallback
  behavior and MUST not expose secret material or alter playback-control
  capability rules.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The system MUST produce the changed listener interface through
  the existing documented production asset process and serve only the
  generated asset set in production.
- **PAR-002**: Production client assets MUST remain within the repository's
  approved raw and gzip-compressed size limits; any measured baseline or limit
  change MUST be documented and justified.
- **PAR-003**: Automated browser verification MUST exercise the startup,
  Home, navigation, source, and recently played workflows against built
  production assets with external I/O controlled or mocked.

### Key Entities *(include if feature involves data)*

- **Home Playback Summary**: A read-only presentation of the active source's
  current track artwork, identity, and playback state.
- **Source Entry**: A configured playback source, its availability state, and
  its browse destination when one is available.
- **Recent Track**: A previously played track together with its originating
  source identity, play timestamp, existing display metadata, and
  source-provided replay capability. Each play is a distinct event.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated startup checks, 100% of runs remove the initial
  loading placeholder from the document after the live interface appears, and
  no main view produces extra scrollable placeholder content.
- **SC-002**: In automated checks covering each supported active source, 100%
  of Home playback summaries match the currently active track's available
  artwork, title, artist, and playback state and open the full Now Playing view
  when selected.
- **SC-003**: In automated checks for healthy and unavailable sources, Spotify
  opens Library and Local opens Local only while healthy, AirPlay remains
  playback-only, and no source-row interaction changes the active source.
- **SC-004**: In automated checks with repeated Spotify, Local, and AirPlay
  play events, Home shows the newest 30 events overall in newest-first order
  with correct source attribution; Spotify and Local replay through their
  source, AirPlay remains read-only, and established collection states remain
  reachable.
- **SC-005**: In automated startup and navigation checks, Home is the initial
  view and appears first, while Now Playing, Library, Search, and Local retain
  their relative navigation order in 100% of runs.
- **SC-006**: Production verification reports raw and gzip-compressed client
  asset sizes and all reported values remain at or below approved limits.
- **SC-007**: Manual hardware acceptance confirms that the first touch after
  the existing idle display wakes the physical kiosk without exposing stale
  loading content.

## Assumptions

- Home remains a landscape kiosk surface and reuses existing visual language,
  controls, and fallback patterns rather than establishing a separate mobile
  redesign.
- AirPlay remains visible in the source list as a configured source and is
  labeled "Playback only"; it is not treated as unavailable for playback or
  as selectable browse content.
- The recent collection combines Spotify API history with Local and AirPlay
  tracks observed during the current backend session; it does not introduce a
  persistent history store for session-observed tracks.
- Source badges use the existing source identity and do not require listener
  account data, secrets, or a change to playback arbitration.
- The Home playback summary is read-only; the existing full Now Playing view
  remains the sole Home-linked surface for transport controls.
- Existing production asset budgets remain the release gate unless a later
  phase records and justifies an approved measured change.

## Out of Scope

- Changing Hub arbitration, generic transport controls, or per-source
  capability rules.
- Reworking the existing full Now Playing layout or controls.
- Rewording the pre-start loading text; this feature only prevents it from
  persisting after the live interface renders.
- Removing playlists from views other than Home.
