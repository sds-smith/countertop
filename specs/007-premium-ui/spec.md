# Feature Specification: Premium Audiophile UI

**Feature Branch**: `007-premium-ui`  
**Created**: 2026-11-05  
**Status**: Draft  
**Input**: User description: "Premium audiophile UI aesthetic refresh for the Countertop Streamer frontend."

## Clarifications

### Session 2026-11-05

- Q: Which landscape resolutions must pass the no-overlap/no-clipping acceptance criteria? → A: 800x480, 1024x600, and 1280x800.
- Q: What minimum touch target size must interactive controls provide? → A: 44x44 CSS pixels.
- Q: How should WCAG AA contrast over arbitrary album artwork be validated? → A: Worst-case light and dark artwork fixtures.
- Q: What must happen to non-essential motion when `prefers-reduced-motion: reduce` is active? → A: Disable non-essential motion.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View a Focused Now Playing Screen (Priority: P1)

As a listener using the landscape touch display, I can see the current track
and use its available playback controls in a premium dark interface with a
clear visual hierarchy.

**Why this priority**: Now Playing is the appliance's primary listening
surface; the refresh has value only if artwork, metadata, playback progress,
and controls remain easy to read and operate.

**Independent Test**: Display a track with artwork and available playback
controls, then verify the screen presents the artwork and real metadata in the
new split layout and that each available control retains its current result.

**Acceptance Scenarios**:

1. **Given** a current track provides artwork, title, artist, album, position,
   and duration, **When** a listener opens Now Playing on a landscape kiosk,
   **Then** the screen presents the artwork in a left visual area and the
   metadata, progress, time values, and transport controls in a distinct right
   visual area.
2. **Given** a current track has artwork, **When** Now Playing is displayed,
   **Then** the screen has a subdued, dark artwork-derived atmosphere without
   reducing the readability of foreground content.
3. **Given** a playback action is available, **When** a listener uses its
   transport control, **Then** the action has the same source-agnostic
   behavior as before the refresh.
4. **Given** seek is available for a track, **When** a listener selects a new
   point on the progress scrubber, **Then** the requested playback position is
   updated and the current and total time values remain visible.

---

### User Story 2 - Browse the App in One Coherent Theme (Priority: P2)

As a listener, I can move among Home, Library, Search, Collection Detail, and
the idle display without encountering a conflicting light theme or illegible
text.

**Why this priority**: A premium visual identity must be consistent across the
complete listener-facing experience, not isolated to playback.

**Independent Test**: Navigate through each existing view using its normal
state data and verify its content, controls, selected states, and empty or
loading states remain readable within the dark visual language.

**Acceptance Scenarios**:

1. **Given** a listener opens any existing main view, **When** it renders,
   **Then** its background, panels, text hierarchy, borders, controls, and
   focus/selection states use the same dark visual language as Now Playing.
2. **Given** a listener views the idle display, **When** the interface dims,
   **Then** the display remains legible and visually consistent with the dark
   theme.
3. **Given** a view has cards, detail headers, search results, loading
   content, empty content, or unavailable content, **When** that state is
   shown, **Then** the existing information and interaction remain
   distinguishable without changing the view's established information
   structure.

---

### User Story 3 - Read Stable Metadata and Interact Clearly (Priority: P3)

As a listener, I can scan editorial metadata and live numeric playback values
without visual ambiguity or distracting movement.

**Why this priority**: Readable time values and clear interaction states make
the kiosk practical at a glance while supporting the intended premium
character.

**Independent Test**: Compare a sequence of playback time updates and interact
with enabled controls, then verify numeric values retain a stable visual
alignment and control states are perceptible.

**Acceptance Scenarios**:

1. **Given** playback position changes over time, **When** the displayed time
   updates, **Then** current time and duration use a visually stable numeric
   treatment that does not make the surrounding layout jump.
2. **Given** a listener hovers, presses, focuses, or disables an available
   control, **When** its state changes, **Then** the state is visibly
   distinguishable and the primary play/pause action remains the most prominent
   control.
3. **Given** a listener prefers reduced motion, **When** the interface is
   shown or controls are interacted with, **Then** non-essential visual motion
   does not interfere with using the interface.

### Edge Cases

- A track has no artwork; the interface must retain a dark, legible fallback
  atmosphere and must not show broken artwork or a blank primary layout.
- A track has missing title, artist, album, position, or duration values; the
  affected portion must use the existing fallback behavior without collapsing
  the layout or inventing metadata.
- A source does not provide seek or one or more transport capabilities; the
  interface must continue to expose only the controls supported by that source.
- Artwork loading is delayed or fails; foreground playback information and
  controls must remain readable and usable.
- The viewport is 800x480, 1024x600, or 1280x800; the content must remain
  visible and usable without overlapping controls or clipped essential text.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST replace the existing listener-facing light visual
  theme with one consistent dark, high-contrast visual language across Now
  Playing, Home, Library/browse, Search, Collection Detail, and the idle
  display.
- **FR-002**: The system MUST provide a shared visual vocabulary for
  backgrounds, panels, borders, primary text, secondary text, accent states,
  typography, and spacing so equivalent interface elements are styled
  consistently across views.
- **FR-003**: The Now Playing screen MUST use an asymmetrical landscape split
  layout that separates square current artwork from metadata, playback
  progress, time values, and transport controls.
- **FR-004**: The Now Playing screen MUST present only currently available
  track data: source label, title, artist, album, artwork, playback state,
  current position, and duration. It MUST NOT display invented stream format,
  sample rate, bit depth, release year, or other unavailable metadata.
- **FR-005**: The Now Playing screen MUST use the current artwork, when
  available, to create a darkened ambient backdrop that preserves foreground
  contrast and remains usable on the target appliance.
- **FR-006**: The playback progress control MUST make progress, current time,
  total duration, and seek availability clear; when seeking is supported, it
  MUST preserve the existing seek behavior.
- **FR-007**: Transport controls MUST retain their current capability-based,
  source-agnostic availability and behavior. The interface MUST NOT expose a
  control merely for visual symmetry when the active source cannot perform its
  action.
- **FR-008**: The primary play/pause action MUST be visually distinct from
  secondary transport actions, and all enabled, focused, pressed, and disabled
  control states MUST be visibly distinguishable. Every interactive control
  MUST provide a touch target of at least 44x44 CSS pixels.
- **FR-009**: Editorial metadata and interface labels MUST use a readable
  proportional text treatment, while time and other real numeric playback
  values MUST use a visually stable monospaced treatment.
- **FR-010**: All existing views MUST preserve their current information
  architecture and listener workflows; this feature may restyle them but MUST
  NOT introduce new backend data, endpoints, source-adapter behavior, or
  placeholder content.
- **FR-011**: The refreshed interface MUST retain existing loading, empty,
  unavailable, missing-artwork, and missing-metadata fallback behavior in a
  readable form.
- **FR-012**: The refreshed interface MUST provide a reduced-motion experience
  that disables non-essential animation and transitions when
  `prefers-reduced-motion: reduce` is active while retaining immediate state
  feedback. It MUST meet WCAG AA contrast for foreground content over all
  supported artwork and backgrounds. Its foreground and overlay treatment MUST
  preserve that contrast under worst-case light and dark artwork.
- **FR-013**: Artwork used by the refreshed interface MUST continue to use the
  existing same-origin delivery behavior, and the change MUST NOT expose or
  handle secret material.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The system MUST produce the refreshed application JavaScript
  and stylesheet through the existing documented esbuild production entry
  points and serve only the generated production asset set in production.
- **PAR-002**: The production JavaScript and CSS MUST remain within the
  repository's approved raw and gzip-compressed size limits. Any updated
  measurement or limit must be explicitly documented and justified.
- **PAR-003**: Automated browser verification MUST exercise the refreshed
  listener workflows against built production assets with all external I/O
  controlled or mocked.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: At each supported landscape kiosk resolution (800x480, 1024x600,
  and 1280x800), 100% of the current artwork, title, artist, album,
  progress/time area, and available transport controls are simultaneously
  visible on Now Playing without overlap or clipping.
- **SC-002**: Automated browser verification passes for the existing primary
  playback and browse journeys against both development and built production
  assets, with all external I/O mocked.
- **SC-003**: In automated checks covering each main view and its loading,
  empty, or unavailable state, plus worst-case light and dark artwork fixtures
  on Now Playing, 100% of required text and enabled controls meet WCAG AA
  contrast.
- **SC-004**: In a controlled playback sequence, time values can update from
  single- to double-digit minutes without changing the horizontal position of
  adjacent progress labels or controls.
- **SC-005**: Production verification reports raw and gzip-compressed
  JavaScript and CSS sizes, and all reported values are at or below their
  approved limits.
- **SC-006**: At each supported kiosk resolution, automated browser
  verification confirms that every interactive control has a touch target of
  at least 44x44 CSS pixels without causing overlap or clipping.
- **SC-007**: With `prefers-reduced-motion: reduce` active, automated browser
  verification confirms that no non-essential animation or transition runs
  while control state changes remain perceptible.

## Assumptions

- The feature serves listeners using the existing Countertop Streamer touch
  interface at 800x480, 1024x600, and 1280x800 landscape kiosk resolutions; it
  does not establish a separate mobile redesign.
- The existing source label, title, artist, album, artwork URL, playback
  state, position, duration, and transport capabilities are the complete data
  contract for this feature.
- The visual refresh uses local, already available system fonts and does not
  add font files, runtime CDNs, packages, or other frontend dependencies.
- The artwork-derived atmosphere will use a resource-conscious approximation
  appropriate for the Raspberry Pi rather than an expensive full-viewport
  effect.
- Existing production size limits remain the release gate unless a measured,
  explicit, and justified baseline change is made in a later phase.
- The idle display adopts the shared dark palette while retaining its existing
  dimmed purpose and behavior.
- WCAG AA is the default contrast target for this accessibility-sensitive visual
  refresh; it does not imply a separate accessibility compliance certification.
