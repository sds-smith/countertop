# Feature Specification: Now Playing Touch UI

**Feature Branch**: `002-now-playing-touch-ui`  
**Created**: 2026-10-27  
**Status**: Draft  
**Input**: User description: "Phase 3 /speckit-specify"

## Clarifications

### Session 2026-10-27

- Q: What WebSocket reconnection behavior must the UI guarantee after the backend becomes reachable again? → A: Retry immediately, then exponentially back off to a 5-second cap; restore current state within 10 seconds.
- Q: Which playback states allow the five-minute idle timer to dim the display? → A: Any non-playing state, including paused, stopped, or no active source.
- Q: What accessibility baseline must interactive controls meet? → A: Minimum 48×48 CSS-pixel targets, accessible names, visible keyboard focus, and WCAG AA contrast.
- Q: What should the display show while the WebSocket is disconnected? → A: Keep the last state, freeze progress, disable controls, and show a reconnecting overlay.
- Q: How should drag-based seek and volume controls issue backend requests? → A: Preview seek locally and send once on release; throttle volume to five requests per second plus a final value.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View Current Playback (Priority: P1)

As a listener, I can see the currently active audio source, artwork, track
title, artist, album, playback state, and elapsed progress on the countertop
display so that I immediately know what is playing.

**Why this priority**: A reliable Now Playing display is the appliance's core
value and remains useful even when remote controls are unavailable.

**Independent Test**: Open the display with a current playback state and
verify that all available metadata, artwork, state, and progress are shown;
then change the playback state and verify the display updates without a page
refresh.

**Acceptance Scenarios**:

1. **Given** a source is playing a track with available metadata and artwork,
   **When** the display receives its current playback state, **Then** it shows
   the title, artist, album, artwork, source label, playing state, and
   elapsed and total time.
2. **Given** playback continues between state updates, **When** one second
   passes, **Then** the displayed elapsed progress advances smoothly and does
   not exceed the known track duration.
3. **Given** no active source or no usable metadata is available, **When** the
   display receives that state, **Then** it presents a clear, non-broken idle
   or unavailable presentation rather than stale track details.

---

### User Story 2 - Control Supported Playback (Priority: P1)

As a listener, I can use large touch controls to go to the previous track,
play or pause, skip to the next track, seek within a track, and adjust volume
when the active source supports each action.

**Why this priority**: The display must function as a practical countertop
remote for sources that allow local control.

**Independent Test**: Supply a playback state that grants all transport
capabilities, use each control once, and verify that the corresponding action
is requested; repeat with individual capabilities unavailable and verify those
controls cannot be used.

**Acceptance Scenarios**:

1. **Given** the active source permits a transport action, **When** the
   listener taps its control, **Then** the display requests that action and
   remains responsive while the updated state arrives.
2. **Given** a playing track permits seeking and has a known duration,
   **When** the listener chooses a position on the progress control, **Then**
   the display requests playback from the corresponding position within the
   track bounds.
3. **Given** the active source does not permit an action, **When** its
   capability is unavailable, **Then** the action is hidden or disabled and
   cannot send a request.
4. **Given** an AirPlay session does not permit local transport, **When** the
   listener views the display, **Then** it identifies the source cosmetically
   and explains that playback is controlled from the originating phone or
   app.

---

### User Story 3 - Recover From Service Interruptions (Priority: P2)

As a listener, I can tell when Spotify playback is temporarily unavailable,
and the display resumes live updates after the service returns without
requiring a manual page refresh.

**Why this priority**: The appliance is unattended and must make degraded
service visible instead of appearing frozen.

**Independent Test**: Simulate unavailable Spotify service and a dropped live
state connection, verify the availability message and reconnection behavior,
then restore both and verify the display recovers.

**Acceptance Scenarios**:

1. **Given** Spotify playback is unavailable because its local service is
   disconnected or not signed in, **When** the display checks service health,
   **Then** it shows a visible unavailable message.
2. **Given** the unavailable condition clears, **When** the next health check
   completes, **Then** the unavailable message clears without a page refresh.
3. **Given** the live state connection closes, **When** the display remains
   open, **Then** it automatically attempts to reconnect, retains the last
   playback state with frozen progress, disables controls, and shows a
   reconnecting overlay until current playback information returns.

---

### User Story 4 - Use an Idle, Touch-Friendly Display (Priority: P2)

As a listener, I can use the same display on the fixed countertop touchscreen
or a phone, and an inactive countertop display dims to a clock/art view until
I deliberately wake it.

**Why this priority**: The appliance should be legible on its fixed display
without wasting attention when idle, while remaining useful as a phone remote.

**Independent Test**: Exercise the page at countertop and phone-sized
viewports, then allow a non-playing display to remain untouched for the idle
timeout and verify the first interaction wakes it without activating an
underlying control.

**Acceptance Scenarios**:

1. **Given** nothing is playing and there has been no interaction for five
   minutes, **When** the idle timeout expires, **Then** the display dims to a
   clock/art view.
2. **Given** the display is dimmed, **When** the listener first touches or
   interacts with it, **Then** it returns to the Now Playing view without
   sending a playback or volume action.
3. **Given** a listener opens the display on a phone, **When** they view and
   use the page, **Then** playback information and supported controls remain
   legible and operable without horizontal scrolling.

### Edge Cases

- A state update arrives with an unknown or zero duration; progress is shown
  safely without offering an invalid seek target.
- Artwork is unavailable, delayed, or fails to load; a stable placeholder is
  shown without hiding the available track details.
- The active source changes while a control request is in flight; the next
  received state is authoritative and controls are recalculated from it.
- A control request is rejected because playback is unavailable or the action
  is no longer supported; the display remains usable and reflects the next
  authoritative state.
- The display wakes while it is already receiving a new state update; the
  wake interaction never triggers a transport action.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST replace the existing landing page with a Now
  Playing display showing the active source label, playback state, title,
  artist, album, artwork, elapsed time, total duration, and progress whenever
  that information is available.
- **FR-002**: The system MUST update the display from the existing live
  playback-state feed, including its initial state. After the connection
  closes, it MUST retry immediately and then use exponential backoff capped
  at five seconds until the connection is restored. While disconnected, it
  MUST retain the last playback state, freeze local progress, disable all
  controls, and show a reconnecting overlay.
- **FR-003**: The system MUST advance displayed progress locally while a track
  is playing and reconcile it to each authoritative state update, never
  displaying progress below zero or beyond a known duration.
- **FR-004**: The system MUST provide previous, play/pause, next, seek, and
  volume controls and request only actions supported by the current playback
  state. Seek dragging MUST preview the position locally and send one request
  when released. Volume dragging MUST send no more than five requests per
  second and MUST send the final selected value when released.
- **FR-005**: The system MUST determine transport control availability solely
  from the current capability information, not from the active source's
  identity.
- **FR-006**: The system MUST display source identity only as cosmetic
  information and MUST show an explanatory remote-control hint when an
  AirPlay session lacks local transport capabilities.
- **FR-007**: The system MUST check playback-service availability at least once
  every 15 seconds and visibly indicate when Spotify playback is unavailable
  because its local service is disconnected or not signed in.
- **FR-008**: The system MUST remove the availability indication after a
  subsequent successful health check shows the service has recovered.
- **FR-009**: The system MUST use a five-minute default idle timeout whenever
  playback is paused, stopped, or has no active source, present a dimmed
  clock/art view after that timeout, and require a wake-only first interaction
  before controls can be activated. Playing state MUST prevent dimming.
- **FR-010**: The system MUST make the Now Playing display and supported
  controls usable on both an 800 by 480 countertop display and phone-sized
  screens from 360 to 430 CSS pixels wide in portrait orientation, without
  horizontal scrolling at either size. Every interactive control MUST have an
  accessible name, a visible keyboard-focus indicator, a minimum 48 by 48
  CSS-pixel target, and colors meeting WCAG AA contrast requirements.
- **FR-011**: The system MUST render defined loading, unavailable, and
  missing-artwork fallbacks without exposing credentials, service keys, or
  implementation errors. Control requests that fail with a `409`, `422`, or
  network error MUST be treated as non-fatal: the display MUST NOT surface the
  raw backend error and MUST continue reflecting the next authoritative state.
- **FR-012**: The system MUST not include music browsing, search, on-screen
  text entry, queue management, or operating-system kiosk provisioning in
  this feature.

### Key Entities

- **Playback state**: The current normalized description of a source's
  playback status, metadata, artwork reference, position, duration, and
  transport capabilities.
- **Transport capability**: A per-action indication of whether the active
  source currently permits a listener to use that action.
- **Service availability**: The current indication of whether Spotify's local
  playback service is connected and signed in.
- **Idle display state**: Whether the display is active or showing its dimmed
  clock/art presentation after inactivity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a functioning local network, the display presents an initial
  playback state within three seconds of opening in at least 95% of 100
  automated attempts.
- **SC-002**: In 100 automated state-change attempts, title, artist, playback
  state, and permitted controls reflect the received state within one second
  at least 95% of the time.
- **SC-003**: In 100 attempts across supported actions, every enabled touch
  control requests the intended action, and no unavailable control requests
  an action.
- **SC-004**: In 20 simulated live-connection interruptions, after the
  service becomes reachable the display returns to a current playback state
  within 10 seconds and without a page reload in at least 19 attempts.
- **SC-005**: In usability checks at countertop and phone-sized viewports,
  all primary playback information and supported controls can be read and
  operated without horizontal scrolling in 100% of tested scenarios; automated
  checks confirm every interactive control has an accessible name, visible
  keyboard focus, a target of at least 48 by 48 CSS pixels, and WCAG AA color
  contrast.
- **SC-006**: In 20 idle-timeout checks, the display dims after five minutes
  without playback or interaction, and the first wake interaction activates
  no underlying control in all attempts.

## Assumptions

- The existing backend remains the authoritative provider of playback state,
  capabilities, control requests, service health, and AirPlay artwork.
- The display is used by trusted home-LAN listeners under the existing access
  model; this feature does not add authentication or expose secret material.
- Five minutes is the initial default idle timeout; changing the value is
  deferred to a later configuration decision if a user-facing need emerges.
- A source label and the AirPlay control hint are presentation-only
  exceptions to the source-agnostic control rule.
- Automated checks use simulated service and playback responses; physical
  touchscreen and Raspberry Pi checks remain a separate manual deployment
  validation activity.
