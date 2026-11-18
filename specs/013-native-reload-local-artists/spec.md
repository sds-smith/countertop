# Feature Specification: Native Reload Icon and Local Artist Albums

**Feature Branch**: `013-native-reload-local-artists`  
**Created**: 2026-11-18  
**Status**: Draft  
**Input**: User description: "Scope the kiosk reload control to the native display, present it as an accessible icon, and let Local Library artist cards open that artist's albums."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse a Local Artist's Albums (Priority: P1)

As a listener browsing the Local Library, I want to activate an artist card to
see that artist's albums so that I can find and open music by that artist.

**Why this priority**: Artist cards currently present a dead end in the local
library, preventing a natural browse path to albums and their tracks.

**Independent Test**: A tester can select a Local Library artist, view that
artist's album cards, open one album's existing detail view, and return to the
artists tab.

**Acceptance Scenarios**:

1. **Given** the Local Library Artists tab is visible, **When** a listener
   activates an artist card, **Then** the display shows albums for that artist.
2. **Given** an artist-albums display, **When** a listener opens an album,
   **Then** the existing album detail display opens with its normal behavior.
3. **Given** an artist-albums display, **When** a listener goes back, **Then**
   the Local Library Artists tab is shown.
4. **Given** a listener uses a keyboard, **When** they focus and activate an
   artist card, **Then** it opens that artist's albums.

---

### User Story 2 - Use a Kiosk-Appropriate Reload Control (Priority: P1)

As a listener using the native kiosk display, I want a compact, recognizable
reload control so that I can reload the display on demand without confusing it
with a remote-control interface.

**Why this priority**: The existing always-visible text control is useful on
the kiosk but unnecessarily occupies and confuses the phone-sized remote
interface.

**Independent Test**: A tester can activate the accessible icon-only control
on a kiosk-sized display and observe a reload, while a phone-sized display does
not show the control.

**Acceptance Scenarios**:

1. **Given** a kiosk-sized display, **When** the application is rendered,
   **Then** it shows an icon-only reload control with the accessible name
   "Reload display."
2. **Given** a phone-sized display, **When** the application is rendered,
   **Then** it does not show the reload control.
3. **Given** the reload control is shown, **When** a listener activates it,
   **Then** the application reloads using the existing reload behavior.

---

### User Story 3 - Preserve Existing Browse and Playback Behavior (Priority: P2)

As a listener, I want artist browsing and the reload-control presentation to
fit into the existing application without changing music playback or unrelated
library behavior.

**Why this priority**: The feature adds navigation and presentation changes,
not a new playback model or remote application.

**Independent Test**: A tester can compare existing album, playlist, Spotify,
and playback flows before and after the feature and observe their unchanged
behavior.

**Acceptance Scenarios**:

1. **Given** an album or playlist card, **When** a listener opens it, **Then**
   its existing detail and playback behavior remains unchanged.
2. **Given** the non-local library experience, **When** a listener browses it,
   **Then** no artist-browsing capability or visual behavior is added.
3. **Given** artist album information is unavailable, **When** a listener
   opens an artist, **Then** the application presents its normal unavailable
   state without interrupting other controls.

### Edge Cases

- An artist has no albums; the artist-albums display communicates the empty
  result without showing unrelated albums.
- Artist album information cannot be retrieved; the display provides the
  existing unavailable-state experience and allows navigation back.
- An artist card is activated with a keyboard as well as by touch or pointer.
- A display crosses the established phone-sized breakpoint; the reload control
  is shown only when the display is larger than that breakpoint.
- The reload icon cannot rely on a font, image, or downloaded asset; its
  accessible name remains available to assistive technology.
- Existing album and playlist navigation continues to use its current flow.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The Local Library Artists tab MUST allow a listener to activate
  every displayed artist card by touch, pointer, or keyboard.
- **FR-002**: Activating a Local Library artist card MUST show only albums
  associated with the selected artist.
- **FR-003**: The artist-albums display MUST present each album using the
  established album-card experience, including a visible way to open that
  album.
- **FR-004**: Opening an album from the artist-albums display MUST use the
  existing album-detail behavior, including its existing track-list and
  playback behavior.
- **FR-005**: The artist-albums display MUST provide a way to return to the
  Local Library Artists tab.
- **FR-006**: If artist album information is unavailable, the application MUST
  show its established unavailable-state experience and preserve navigation and
  playback controls.
- **FR-007**: The existing on-demand reload control MUST be visible only on
  displays wider than the application's established phone-sized breakpoint.
- **FR-008**: On eligible displays, the reload control MUST be icon-only while
  retaining the accessible name "Reload display."
- **FR-009**: Activating the reload control MUST retain the existing reload
  behavior and must not change automatic refresh behavior.
- **FR-010**: The feature MUST NOT add a separate mobile remote application,
  route, build, or display-detection signal.
- **FR-011**: The feature MUST NOT add a visible control or other visual
  element to the existing Local Library artist card beyond making the existing
  card activatable.
- **FR-012**: The feature MUST NOT change non-local library behavior, existing
  album or playlist browse flows, source identity, health reporting, search
  endpoints, or playback behavior.
- **FR-013**: Automated verification MUST cover reload-control visibility,
  accessible naming and activation; touch/pointer and keyboard artist-card
  activation; artist albums; back navigation; unavailable artist data; and
  preservation of existing browse and playback flows. External I/O in tests
  MUST be mocked.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The existing production frontend entry points MUST continue to
  produce the only client assets served to kiosk and remote displays, bundled
  and minified without source maps.
- **PAR-002**: Production JavaScript MUST not exceed 41,100 raw bytes or
  14,100 deterministic gzip bytes, and production CSS MUST not exceed 17,600
  raw bytes or 4,500 deterministic gzip bytes.
- **PAR-003**: Automated browser verification MUST exercise generated
  production assets for the reload control and artist-albums flow.
- **PAR-004**: Repeated production builds from unchanged source MUST produce
  byte-identical generated client assets.

### Key Entities

- **Local Artist**: A displayed Local Library artist that a listener can
  activate to browse its associated albums.
- **Artist Album Collection**: The selected Local Artist's available albums,
  shown using the existing album-card experience.
- **Reload Control Presentation**: The display-size-dependent presentation of
  the existing reload action, including its visible icon and accessible name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Automated interface verification confirms 100% of tested Local
  Library artist cards open only that artist's albums through pointer/touch and
  keyboard activation.
- **SC-002**: Automated interface verification confirms 100% of tested artist
  album cards open the existing album-detail display and back navigation
  returns to the Local Library Artists tab.
- **SC-003**: Automated interface verification confirms that the reload
  control appears on all tested kiosk-sized displays, is absent from all tested
  phone-sized displays, has the accessible name "Reload display," and reloads
  when activated.
- **SC-004**: Automated unavailable-data verification confirms that the
  artist-albums flow preserves application navigation and existing playback
  controls in 100% of tested failures.
- **SC-005**: Production release verification passes within the JavaScript and
  CSS raw and deterministic gzip limits in PAR-002, and repeated unchanged
  builds are byte-identical.

## Assumptions

- The established phone-sized breakpoint is the intended boundary between the
  native kiosk and phone-sized remote presentation.
- Artist cards already contain enough visible content that no additional visual
  affordance is needed; their activation remains keyboard accessible.
- The local music service can provide the selected artist's albums through the
  existing local-library integration.
- The icon uses an existing text-character convention and requires no new
  dependency or separately loaded asset.
- The established unavailable-state treatment is suitable when an artist has
  no retrievable album data.
