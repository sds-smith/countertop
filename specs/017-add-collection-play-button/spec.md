# Feature Specification: Collection Play Button

**Feature Branch**: `017-add-collection-play-button`
**Created**: 2026-11-27
**Status**: Draft
**Input**: User description: "Let a listener start playing an entire album or playlist, in track order, with one action from its track-list (detail) view — not just a specific track."

## Clarifications

### Session 2026-11-27

All open questions were resolved during the pre-spec interview; the intent brief
records the following decisions.

- Q: Where does the Play button live? → A: In the existing album/playlist
  detail (track-list) view header, positioned to the right of the collection
  artwork and above the track list, for both the Spotify and Local tabs.
- Q: What does the button play? → A: The whole collection in its existing
  sequential order, starting at the first track the listener can actually
  play — skipping leading "Unavailable" rows per spec 004 — using the full
  server-side collection regardless of how many track pages the client has
  loaded.
- Q: When is the button shown? → A: Once the detail view's header/artwork has
  rendered (never during loading or unavailable states) — shown but disabled
  whenever no playable track is confirmed, including empty and
  all-unavailable collections; "hidden" applies only to the view-level
  loading/unavailable states.
- Q: When does the button become enabled? → A: Only after a playable track
  is confirmed to exist; if loaded pages are all "Unavailable" but more
  pages remain, the button stays disabled while further pages are checked
  before enabling — never an enabled button that errors on press.
- Q: What happens on playback failure? → A: Reuse the existing inline
  playback-error UI/behavior from per-track contextual play (spec 004
  FR-015): the view stays usable, an explicit error is shown, and retry is
  available.
- Q: What mechanisms implement it? → A: Reuse existing contextual/offset
  playback (Spotify `/api/spotify/play` with offset, Local `/api/local/play`
  with context); no new backend playback logic where possible.
- Q: Should the button special-case "this collection is already playing"?
  → A: No; it always (re)issues the same play-from-first-playable-track
  command.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play a Whole Collection From the Detail View (Priority: P1)

A listener who has opened an album or playlist's track-list view — reached
from a card on the Spotify or Local tab — can press one Play button to start
playback of the entire collection in track order, beginning at the first
playable track, instead of having to pick a specific track.

**Why this priority**: Playing a whole collection is the single intent of the
feature; without it there is nothing.

**Independent Test**: A listener opens an album and a playlist detail view in
each of the Spotify and Local tabs, presses the Play button, and confirms
playback begins with that collection at its first playable track.

**Acceptance Scenarios**:

1. **Given** an album or playlist detail view has rendered its header and
   track list on the Spotify or Local tab, **When** the listener presses the
   collection Play button, **Then** playback of that collection begins in its
   existing sequential order at the first playable track.
2. **Given** a collection whose first rows are "Unavailable", **When** the
   listener presses the Play button, **Then** playback starts at the first
   playable track after the unavailable leading entries, preserving correct
   collection ordering.
3. **Given** the listener has loaded only the first page of a paged track
   list, **When** the listener presses the Play button, **Then** playback uses
   the complete server-side collection, not only the loaded entries.
4. **Given** the collection is already playing or partially playing, **When**
   the listener presses the Play button, **Then** the same
   play-from-first-playable-track command is reissued with no special
   already-playing handling.

---

### User Story 2 - Correct Button Presence, State, and Accessibility (Priority: P2)

A listener sees the Play button only when the detail view is ready, sees it
disabled when nothing in the collection can be played, and has an accessible
label that names the collection.

**Why this priority**: Consistent visibility and state prevent a broken or
misleading control on the always-on touchscreen, and an accessible label is
required for assistive use.

**Independent Test**: For each tab, exercise a rendered detail view, a
collection with no playable tracks, and the loading/unavailable states, and
verify the button's visibility, disabled state, and accessible name.

**Acceptance Scenarios**:

1. **Given** a detail view whose header/artwork has rendered, **When** the
   listener inspects the header, **Then** a Play button is visible to the
   right of the collection artwork and above the track list.
2. **Given** a collection with no playable tracks — empty (zero tracks) or
   every track "Unavailable" — **When** the detail view's header has
   rendered, **Then** the Play button is shown but disabled.
3. **Given** a detail view in its loading or unavailable state (header not
   yet rendered), **When** the listener views the screen, **Then** the Play
   button is not shown.
4. **Given** the Play button is rendered, **When** assistive technology reads
   it, **Then** its accessible label names the collection (e.g., "Play
   <collection name>").
5. **Given** Spotify and Local detail views, **When** the listener compares
   them, **Then** the button's presence, disabled behavior, and labeling are
   consistent across both.

---

### User Story 3 - Recover From Playback Failure (Priority: P3)

If starting collection playback fails, the listener keeps a usable detail
view with an explicit error and can retry.

**Why this priority**: Failure handling must match the established
per-track contextual-play behavior so the kiosk never lands in an ambiguous
state, but it is secondary to the happy path.

**Independent Test**: Simulate a playback-start failure on each tab and
confirm the detail view, error, and retry path behave as they do for
per-track contextual play.

**Acceptance Scenarios**:

1. **Given** a rendered detail view, **When** the Play button's playback
   request fails, **Then** the track list remains visible and usable and an
   explicit playback error is shown using the same inline playback-error UI
   as per-track contextual play (spec 004 FR-015).
2. **Given** a playback error is shown, **When** the listener presses the
   Play button again, **Then** a new playback attempt is issued.

### Edge Cases

- A collection's leading entries are unavailable: playback must start at the
  first playable track, with the correct contextual offset/context.
- Only the first page of a large collection is loaded client-side: the play
  command must target the full server-side collection.
- Every track in the collection is unplayable, or the collection is empty
  (zero tracks): once the header has rendered, the button is shown but
  disabled and issues no playback request — empty is not a hidden state.
- The loaded pages are all "Unavailable" but more pages remain unscanned:
  the button stays disabled until a playable track is confirmed by checking
  further pages before enabling; it must never appear enabled and then fail
  on press because no playable track existed.
- The collection's details cannot be retrieved: the loading/unavailable
  view states apply as today and the button is hidden only then.
- A playback request fails while a previous one is still pending: avoid
  duplicate in-flight play requests and keep the view usable.
- Per-track contextual play must remain unchanged; the collection button is
  additive.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST show a collection Play button in the
  album/playlist detail (track-list) view on both the Spotify and Local tabs,
  positioned in the header to the right of the collection artwork and above
  the track list.
- **FR-002**: Pressing the collection Play button MUST start playback of the
  entire collection in its existing sequential order, beginning at the first
  playable track.
- **FR-003**: Leading unplayable entries MUST be skipped: the first playable
  track MUST be selected per the "Unavailable" row semantics of spec 004, and
  the playback request MUST address the full server-side collection
  independent of how many track pages the client has loaded.
- **FR-004**: The button MUST use the existing playback mechanisms — Spotify
  `/api/spotify/play` with an offset and Local `/api/local/play` with context
  — and MUST NOT introduce new backend playback logic beyond what those
  endpoints already require.
- **FR-005**: The button MUST be shown once the detail view's
  header/artwork has rendered, and MUST be hidden only while the view is in
  its loading or unavailable state (before the header renders). An empty or
  all-unavailable collection still shows the button, disabled.
- **FR-006**: When no playable track is confirmed — including empty
  collections, all-"Unavailable" collections, and collections whose loaded
  pages are all "Unavailable" while unscanned pages remain — the button MUST
  be shown but disabled and MUST NOT issue a playback request.
- **FR-006a**: The button MUST NOT become enabled until a playable track is
  confirmed to exist; confirming playability MAY require checking additional
  track pages before enabling. The system MUST NOT present an enabled button
  whose press then fails because no playable track exists.
- **FR-007**: The button MUST expose an accessible label naming the
  collection (e.g., "Play <collection name>") and MUST behave consistently
  across Spotify and Local.
- **FR-008**: On playback failure, the system MUST preserve the detail view,
  show the existing inline playback-error treatment used by per-track
  contextual play (spec 004 FR-015), and allow retry.
- **FR-009**: The button MUST NOT special-case an already-playing collection;
  every press issues the same play-from-first-playable-track command.
- **FR-010**: The feature MUST NOT change Home/Library grid cards (spec 014
  cover-only cards keep no grid-level play control), MUST NOT add shuffle,
  repeat, or queue behavior, and MUST leave per-track contextual play
  unchanged.
- **FR-011**: The change MUST respect the frontend module boundaries of spec
  005 (views/hooks/helpers) and MUST stay within the existing production
  bundle budget (specs 006/011); `verify-release` MUST pass.
- **FR-012**: Automated coverage MUST use simulated external services only;
  no live Soloist, Spotify, Subsonic/MPD, or device I/O.

### Key Entities

- **Collection**: The album or playlist whose detail view is open; identified
  by the same reference the per-track contextual play already uses (context
  URI/ID, tab source, name for labeling).
- **First Playable Position**: The ordinal position/context of the first
  collection entry that is not "Unavailable", derived from the full
  server-side collection, not the loaded pages.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From any album/playlist detail view in either tab, a single
  press on the Play button starts the whole collection in order at the first
  playable track.
- **SC-002**: 100% of collections with a confirmed playable track offer an
  enabled button; 100% of empty, all-unavailable, or not-yet-confirmed
  collections show it disabled; 100% of loading/unavailable views hide it.
- **SC-003**: Playback after a press uses the full server-side collection
  even when fewer than all track pages are loaded, verified in automated
  tests with simulated services.
- **SC-004**: A simulated playback failure on either tab preserves the view
  and shows the inline playback error with a working retry, matching
  per-track contextual-play failure behavior.
- **SC-005**: `verify-release` passes with no budget increase.

## Assumptions

- The existing detail-view hooks already have (or can cheaply obtain) the
  collection identity and a first-playable-track offset/context without new
  backend endpoints; if a "first playable" lookup requires server support, it
  will be an additive helper, not new playback logic.
- "First playable" refers to the collection's true first playable entry; for
  collections whose leading tracks are all playable this is the first track.
- Confirming that a playable track exists may require scanning pages beyond
  those already loaded in the track list; this confirmation happens before
  the button is enabled, not after a press.
- The brief states no host-affecting actions; no MPD, audio-device, volume,
  or systemd changes are implied.
