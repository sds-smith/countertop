# Feature Specification: Kiosk Refresh and Local Label

**Feature Branch**: `012-kiosk-refresh-local`  
**Created**: 2026-11-15  
**Status**: Draft  
**Input**: User description: "Hide the kiosk cursor, provide automatic and manual frontend refresh, document physical-keyboard terminal access, and rename user-facing MPD labels to Local."

## Clarifications

### Session 2026-11-15

- Q: How should the first deployment handle a currently loaded frontend that lacks the release identity and refresh-instruction handler? → A: Use the existing reload/reboot procedure for the first deployment; automatic refresh applies afterward.
- Q: Which loaded releases should be considered stale? → A: Any loaded release whose identity differs from the currently available release, including during rollback.
- Q: When should the system compare a display's loaded release with the available release? → A: Whenever the existing live application connection connects or reconnects.
- Q: What should happen when a display reports no release identity or a malformed identity? → A: Send no automatic refresh; preserve playback and leave manual refresh available.
- Q: How should the display avoid an automatic reload loop when the target release does not load? → A: Attempt one automatic reload per target release during a browser session.

### Hardware acceptance 2026-11-16

- Q: What should hide the pointer when Cage 0.3.1 recreates its compositor cursor after Chromium reload despite computed `cursor: none`? → A: Use a generated per-user transparent Xcursor theme; do not overwrite system cursor files or add a runtime daemon.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Stay Current After a Release (Priority: P1)

As a listener using the unattended touchscreen, I want the display to refresh
when a new frontend release is available so that it automatically presents the
current interface without terminal access or repeated background requests.

**Why this priority**: An unattended appliance otherwise requires manual
intervention after every frontend release.

**Independent Test**: A connected display with a release identity that differs
from the currently available release receives the refresh instruction, while a
display already using the current release does not.

**Acceptance Scenarios**:

1. **Given** a display whose loaded release identity differs from the currently
   available release, **When** its existing live application connection
   connects or reconnects, **Then** the display refreshes once through that
   connection.
2. **Given** a connected display running the current frontend release, **When**
   the backend process restarts without a new frontend release, **Then** the
   display does not refresh solely because of the restart.
3. **Given** a display cannot receive a refresh instruction, **When** the
   instruction cannot be delivered, **Then** Now Playing and existing playback
   controls remain usable.

---

### User Story 2 - Refresh the Display On Demand (Priority: P1)

As a listener standing at the touchscreen, I want an on-screen refresh control
so that I can reload the display without a terminal when automatic refresh is
unavailable or I need it immediately.

**Why this priority**: It gives the appliance a reliable user-operated
recovery path independent of release detection.

**Independent Test**: A tester can activate the visible refresh control and
observe the application reload without using a terminal.

**Acceptance Scenarios**:

1. **Given** the touchscreen is showing any normal application screen, **When**
   the listener activates the refresh control, **Then** the frontend reloads.
2. **Given** automatic release refresh is unavailable, **When** the listener
   activates the refresh control, **Then** the frontend still reloads.

---

### User Story 3 - Use a Clean, Understandable Kiosk (Priority: P2)

As a listener using the attached touchscreen, I want no mouse cursor on the
application and a "Local" badge for local playback so that the kiosk is
visually clean and uses terminology that matches the experience.

**Why this priority**: These changes make the touch interface clearer without
changing playback behavior.

**Independent Test**: A tester can inspect the kiosk interface while moving a
pointing device and viewing local playback, confirming that no pointer is
shown and that all listener-visible local-source labels say "Local."

**Acceptance Scenarios**:

1. **Given** a pointing device is moved over the kiosk application, **When**
   the pointer enters any app screen, **Then** no cursor is visible over the
   application.
2. **Given** local playback is active, **When** the listener views Now Playing
   or another listener-visible local-source label, **Then** it reads "Local,"
   not "MPD."

---

### User Story 4 - Reach a Terminal With a Keyboard (Priority: P3)

As the appliance maintainer with a physical keyboard attached, I want concise
build-guide instructions for reaching and returning from a terminal so that I
can recover or inspect the device without guessing kiosk controls.

**Why this priority**: This maintenance path is needed occasionally, but it
does not change the runtime application.

**Independent Test**: A maintainer can follow the documented keyboard steps on
the provisioned appliance to reach a terminal and return to the kiosk.

**Acceptance Scenarios**:

1. **Given** the kiosk is running and a physical keyboard is attached, **When**
   the maintainer follows the build-guide instructions, **Then** they can
   access a terminal session.
2. **Given** the maintainer has finished at the terminal, **When** they follow
   the documented return instruction, **Then** they can return to the kiosk
   display.

### Edge Cases

- A new frontend release is deployed while several displays are active; as
  their existing live application connections reconnect, each stale display
  refreshes independently while current displays do not.
- The backend restarts for recovery without a new frontend release; the display
  does not interrupt playback by refreshing.
- The live application connection is disconnected, delayed, or rejects an
  unknown refresh instruction; the existing Now Playing state and transport
  controls retain their defined fallback behavior.
- A local-source internal identifier remains unchanged even though every
  listener-visible label changes to "Local."
- The physical keyboard is unavailable; the build guide does not imply that
  terminal access is possible through the touchscreen alone.
- The first deployment of the refresh-capable frontend uses the existing
  reload/reboot procedure because the previously loaded frontend cannot report
  a release identity or process a refresh instruction.
- A display reports no release identity or a malformed identity; the system
  sends no automatic refresh, and Now Playing, playback controls, and manual
  refresh remain available.
- An automatic reload leaves the display on the same stale release; the display
  does not automatically reload again for that target release during the same
  browser session, and manual refresh remains available.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The kiosk application MUST hide the pointer across its complete
  visible application surface without requiring idle detection or user action.
- **FR-002**: The generated frontend release MUST carry a deterministic
  identity that changes when its served client assets change and remains the
  same for unchanged assets.
- **FR-003**: The system MUST compare each connected display's loaded release
  identity with the currently available release identity whenever the existing
  live application connection connects or reconnects, without adding periodic
  client polling, file watching, or a deployment-signaling mechanism.
- **FR-004**: When a connected display's loaded release identity differs from
  the currently available release identity, the system MUST instruct that
  display to refresh, including after a rollback; displays with the current
  identity MUST not be instructed to refresh. When the loaded identity is
  absent or malformed, the system MUST NOT instruct that display to refresh
  automatically. A display MUST attempt no more than one automatic reload for
  the same available release identity during one browser session; a different
  available identity or a new browser session permits another automatic
  attempt.
- **FR-005**: A backend restart without a changed frontend release identity
  MUST NOT itself cause connected displays to refresh.
- **FR-006**: A listener MUST have a visible, on-screen control that reloads
  the frontend on demand, independently of automatic release refresh.
- **FR-007**: Failure, delay, or absence of automatic refresh signaling MUST
  NOT prevent Now Playing, source availability, or existing playback controls
  from functioning.
- **FR-008**: All listener-visible labels for the existing local playback
  source MUST use "Local" rather than "MPD." The existing internal source
  identity and playback behavior MUST remain unchanged.
- **FR-009**: The build guide MUST document the physical-keyboard steps to
  reach a terminal from the kiosk and return to the kiosk afterward.
- **FR-010**: The feature MUST NOT alter source adapters, backend health
  reporting, search endpoints, or playback application behavior.
- **FR-011**: Automated verification MUST cover release-identity generation,
  stale/current/invalid display refresh decisions, signaling failure behavior,
  the manual refresh control, cursor hiding, and listener-visible local labels.
  Any external I/O exercised by these tests MUST be mocked.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The existing production frontend entry points MUST continue to
  produce the only frontend assets served to the kiosk, bundled and minified
  without source maps.
- **PAR-002**: Production JavaScript MUST not exceed 41,100 raw bytes or
  14,100 deterministic gzip bytes, and production CSS MUST not exceed 17,600
  raw bytes or 4,500 deterministic gzip bytes.
- **PAR-003**: Automated browser verification MUST exercise the generated
  production assets, including the refresh control and local-source label.
- **PAR-004**: Repeated production builds from unchanged source MUST produce
  the same release identity and byte-identical generated client assets.

### Key Entities

- **Frontend Release Identity**: The stable identifier for the exact client
  assets currently available to the kiosk.
- **Display Release State**: The release identity that an individual connected
  display reports as loaded. A display is stale when this identity differs from
  the currently available release identity; release identities are not ordered.
  An absent or malformed identity is invalid rather than stale.
- **Refresh Instruction**: The one-way request to a stale display to reload its
  frontend.
- **Local Playback Label**: The listener-facing name for the existing local
  playback source; it is separate from the source's internal identity.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated release tests, 100% of connected displays with a
  stale release identity receive one refresh instruction, and 100% of displays
  with the current identity receive none.
- **SC-002**: In automated recovery tests, 100% of backend restarts with an
  unchanged frontend release identity leave connected displays unrefreshed.
- **SC-003**: Automated browser verification confirms that the on-screen
  refresh control reloads the frontend and that a refresh-signaling failure
  leaves Now Playing and playback controls usable. It also confirms that a
  stale display attempts no more than one automatic reload for the same target
  release during a browser session.
- **SC-004**: Automated interface verification confirms no cursor is displayed
  over the application and that all tested listener-visible local-source labels
  read "Local."
- **SC-005**: Production release verification passes within the JavaScript and
  CSS raw and deterministic gzip limits in PAR-002, and repeated unchanged
  builds are byte-identical.
- **SC-006**: A maintainer can follow the build-guide keyboard instructions to
  reach a terminal and return to the kiosk; the documented Cage `-s` option is
  present.

## Assumptions

- The existing live application connection is available to a normally connected
  kiosk display; automatic refresh degrades safely when it is not.
- The manual refresh control is appropriate for all existing normal application
  screens and does not require authentication.
- Only listener-visible text changes from "MPD" to "Local"; the internal
  identifier remains a compatibility boundary.
- Physical-keyboard terminal access remains a documented operational procedure.
  Hardware acceptance permits a generated per-user transparent cursor theme
  and Cage environment variables, but no runtime daemon or system cursor
  overwrite.
- Automatic release refresh applies after the refresh-capable frontend has been
  loaded once through the existing deployment reload/reboot procedure.
- The existing deployment procedure atomically replaces the production assets
  and restarts the backend, causing active displays' live application
  connections to reconnect and trigger the release comparison.
- The approved production asset limits stated in PAR-002 are the current
  release policy and may not be raised as part of this feature.
