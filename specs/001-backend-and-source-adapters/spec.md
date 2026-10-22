# Feature Specification: Backend and Source Adapters

**Feature Branch**: `001-backend-and-source-adapters`  
**Created**: 2026-10-22  
**Status**: Draft  
**Input**: User description: "Phase 2 backend and source adapters, as intent-locked during Discovery."

## Clarifications

### Session 2026-10-22

- Q: What authorization policy applies to the LAN-facing HTTP and WebSocket API? → A: No application authentication in Phase 2; any client on the trusted home LAN may read state and issue controls.
- Q: What event makes a source the “most recently started” source? → A: A transition from a non-playing state to playing; repeated playing updates do not change source priority.
- Q: How much Spotify browse content must each request return? → A: Return up to 50 playlists, 50 saved albums, 30 recent items, and 10 results per search category, without pagination in this phase.
- Q: What value domains apply to volume and seek controls? → A: Volume is an integer from 0–100 percent; seek is an integer millisecond position from 0 through known track duration, and seek is rejected when duration is unknown.
- Q: How should state broadcasting handle a stalled WebSocket client? → A: Send to clients independently; disconnect and remove a client when its send fails or does not complete within 2 seconds.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - View and Control Active Playback (Priority: P1)

As the countertop streamer owner, I can see the currently active playback source and its now-playing information, then use the controls the source supports so I can manage music from the appliance.

**Why this priority**: Showing accurate playback state and controlling the active source is the appliance's core value.

**Independent Test**: Simulate an active supported source with now-playing information, connect a client, and verify the client receives the state and that each supported control changes the active source as requested.

**Acceptance Scenarios**:

1. **Given** a supported source is playing, **When** its track, position, playback state, or volume changes, **Then** connected clients receive the current now-playing state.
2. **Given** an active source supports a requested transport action, **When** the owner issues that action, **Then** the action is applied to that source.
3. **Given** an active source does not support a requested transport action, **When** the owner attempts that action, **Then** the request is rejected without changing playback.

---

### User Story 2 - Switch Between Playback Sources (Priority: P1)

As the countertop streamer owner, I can begin playback from Spotify or AirPlay and have the most recently started source become the active source, preventing competing audio on the shared output.

**Why this priority**: Source arbitration is necessary for reliable shared use of the appliance's single audio output.

**Independent Test**: Simulate one source playing followed by another source starting, and verify that the latter becomes active and the former is asked to stop when it supports being paused.

**Acceptance Scenarios**:

1. **Given** Spotify is active, **When** AirPlay starts playback, **Then** AirPlay becomes the active source and Spotify is asked to pause.
2. **Given** AirPlay is active, **When** Spotify starts playback, **Then** Spotify becomes the active source and AirPlay is relinquished so Spotify can use the audio output.
3. **Given** the previous source cannot be paused or fails while being paused, **When** a different source starts playback, **Then** the new source still becomes active and the failure is reported for diagnosis.

---

### User Story 3 - Browse and Start Spotify Content (Priority: P2)

As the countertop streamer owner, I can browse my Spotify playlists, saved albums, and recent listening, search Spotify content, and choose an item to play or queue.

**Why this priority**: This enables content selection before the dedicated touchscreen interface is delivered in the next phase.

**Independent Test**: Provide representative Spotify library and search results, then verify the owner can retrieve each collection and request play or queue for a valid item.

**Acceptance Scenarios**:

1. **Given** Spotify account access is available, **When** the owner requests playlists, saved albums, recent listening, or a search, **Then** the relevant results are returned.
2. **Given** a valid Spotify item is selected, **When** the owner requests playback, **Then** Spotify becomes active and begins the selected item.
3. **Given** a valid track is selected, **When** the owner requests queuing, **Then** the track is added to Spotify's queue without replacing current playback.

---

### User Story 4 - Continue During Source Failures (Priority: P2)

As the countertop streamer owner, I can identify when Spotify or AirPlay is unavailable while the backend remains available for other sources and recovers when the unavailable source returns.

**Why this priority**: The appliance must remain useful despite transient local-service or network failures.

**Independent Test**: Simulate a source disconnect or unavailable AirPlay metadata feed, then restore it and verify the service remains responsive, reports the degraded state, and resumes state updates after recovery.

**Acceptance Scenarios**:

1. **Given** Spotify is unavailable, **When** the owner checks status, **Then** the status identifies its connection and sign-in state without exposing credentials.
2. **Given** AirPlay metadata is temporarily unavailable, **When** the backend remains running, **Then** other source functionality remains responsive and AirPlay monitoring resumes when metadata becomes available.
3. **Given** a connected client can no longer receive updates, **When** playback state changes, **Then** other connected clients continue receiving updates.

### Edge Cases

- A source reports an unknown or malformed event; it is ignored without ending updates from that source.
- A playback position update arrives after a brief delay; the displayed position continues from the time the update was received rather than moving backward unexpectedly.
- An inactive source sends repeated metadata, position, or other updates that still report it as playing; it does not reclaim active-source priority unless it first transitions out of and then back into the playing state.
- A Spotify browse request repeats within its freshness period; the owner receives the existing result without an unnecessary external request, while the retained result set remains bounded.
- No source is playing, the source metadata pipe does not yet exist, or the latest AirPlay artwork is unavailable; status and playback views remain usable with an empty or unavailable state.
- An invalid control command, a non-integer or out-of-range volume or seek value, a seek request when track duration is unknown, or an invalid Spotify item identifier is rejected without affecting current playback.
- A WebSocket client fails or takes longer than 2 seconds to receive a state update; it is disconnected and removed without delaying delivery to other clients.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST provide a single current playback state containing the active source, playback status, track metadata, artwork reference when available, position, duration, volume, and source capabilities.
- **FR-002**: The system MUST deliver the current playback state to each newly connected client and deliver subsequent state changes independently to connected clients; a client whose send fails or does not complete within 2 seconds MUST be disconnected and removed without delaying other clients.
- **FR-003**: The system MUST support play, pause, next, previous, seek, and volume requests for the active source when that source advertises the corresponding capability.
- **FR-004**: The system MUST reject unsupported or invalid playback-control requests without changing the active source's state.
- **FR-005**: The system MUST treat a source's transition from a non-playing state to playing as a new playback start, make the most recently started source active, and attempt to relinquish the previously active source before using the shared audio output; repeated updates that remain in the playing state MUST NOT change source priority.
- **FR-006**: The system MUST continue to select and report the newly active source when relinquishing the prior source fails, while recording the failure for diagnosis.
- **FR-007**: The system MUST support Spotify playback state and controls, including selection of a Spotify item for immediate playback and addition of a Spotify track to the queue.
- **FR-008**: The system MUST provide up to the first 50 Spotify playlists, first 50 saved albums, 30 recently played items, and 10 results per search category, without pagination in this phase and with bounded temporary retention appropriate to each collection's rate of change.
- **FR-009**: The system MUST support AirPlay now-playing state, including title, artist, album, playback status, and artwork when supplied.
- **FR-010**: The system MUST expose source availability status, including Spotify connection and sign-in status, without exposing secret values.
- **FR-011**: The system MUST tolerate unavailable, disconnected, malformed, or unrecognized source updates without crashing or blocking other source functions, and MUST resume monitoring when the source becomes available.
- **FR-012**: The system MUST maintain a common source contract so that source-specific protocol details do not affect shared playback controls or client state delivery.
- **FR-013**: The system MUST include a registered placeholder for the planned MPD/NAS source that explicitly indicates playback is not yet available.
- **FR-014**: The system MUST make the latest available AirPlay artwork retrievable by clients and respond safely when no artwork exists.
- **FR-015**: The system MUST make a basic local landing page available while the dedicated touchscreen interface remains out of scope for this phase.
- **FR-016**: The system MUST permit clients on the trusted home LAN to use its HTTP and WebSocket APIs without application authentication during this phase, while keeping secret-bearing and internal source-control protocols restricted to the appliance.
- **FR-017**: The system MUST accept volume values only as integer percentages from 0 through 100 and seek values only as integer millisecond positions from 0 through the known track duration; it MUST reject seek requests when duration is unknown.

### Key Entities *(include if feature involves data)*

- **Now-playing state**: The normalized, client-facing representation of the active source's playback details, position, capabilities, and artwork reference.
- **Source**: A playback provider with lifecycle, state, and transport capabilities; current providers are Spotify, AirPlay, and an unavailable MPD/NAS placeholder.
- **Source capability**: A declaration of whether a source can perform an individual playback action.
- **Source status**: Availability and connection information that lets the owner distinguish a functioning source from a degraded one.
- **Spotify content item**: A playlist, album, recently played item, search result, or track that can be browsed, played, or queued as applicable.
- **Artwork**: Optional visual media associated with a now-playing item.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated acceptance scenarios, 100% of connected clients receive an initial current-playback state and each subsequent simulated state change within 3 seconds.
- **SC-002**: In automated source-switch scenarios, the most recently started source is shown as active in 100% of cases, including cases where stopping the previous source fails.
- **SC-003**: In automated resilience scenarios, 100% of simulated source disconnects, missing AirPlay metadata, malformed events, and failed client deliveries leave other source functions available and allow recovery when the source returns.
- **SC-004**: In automated Spotify-content scenarios, the owner can retrieve each supported collection and complete valid play or queue requests with 100% success using representative results.
- **SC-005**: The backend runs on the target appliance without requiring live external services or credentials for its automated verification suite, and the suite completes with all specified scenarios passing.

## Assumptions

- Spotify authorization has already been completed on the target appliance and its existing authorization state is available; the initial authorization flow is out of scope.
- The Soloist local playback service, AirPlay metadata feed, and Spotify service interfaces retain the behavior confirmed during Discovery.
- The backend HTTP and WebSocket APIs are available without application authentication to clients on the trusted home LAN for the future phone remote and kiosk, while secret-bearing and internal source-control protocols remain local to the appliance.
- The dedicated touchscreen experience, MPD/NAS playback implementation, and Phase 4 reliability/hardening work are out of scope.
- Cached Spotify browse results favor timely display and bounded memory use over immediate reflection of every upstream library change.
