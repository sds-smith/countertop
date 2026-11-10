# Feature Specification: MPD + Standard Subsonic Playback

**Feature Branch**: `008-mpd-navidrome-playback`  
**Created**: 2026-11-10  
**Status**: Draft  
**Input**: User description: "Add local MPD playback and Navidrome/Subsonic library browsing to the Countertop Streamer."

## Clarifications

### Session 2026-11-10

- Q: When a listener selects a Subsonic song, how should the MPD queue be populated? → A: Replace the queue with the visible album or playlist context and start the selected track; a standalone result creates a one-track queue.
- Q: Which standard Subsonic authentication mode should the backend use? → A: Salted-token authentication only, using a fresh random salt and token generated from the backend-only configured password for every request.
- Q: What network locations may the configured MPD daemon use? → A: Loopback only; MPD must run on the Countertop Pi.
- Q: What URL security policy should apply to the configured Subsonic server? → A: Allow HTTP only for loopback or private-network addresses and require HTTPS for every other host.
- Q: Which service should be authoritative for MPD Now Playing fields? → A: Use MPD for live transport fields and mapped Subsonic metadata and artwork for display, falling back to available MPD tags.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Play Local Subsonic Music (Priority: P1)

As a listener, I can choose a song from my Subsonic-compatible music server and
have the Countertop device play it through its locally provisioned MPD daemon,
then use the existing Now Playing controls to manage that playback.

**Why this priority**: Local playback is the feature's core value; browse UI is
not useful until a selected track can be played and controlled on the Pi.

**Independent Test**: With mocked MPD and Subsonic services, select a returned
song, verify its authenticated stream is queued in MPD, and verify the generic
Now Playing and transport API expose the MPD track and its available controls.

**Acceptance Scenarios**:

1. **Given** MPD and a Subsonic-compatible server are available, **When** a
   listener starts a selected song, **Then** the backend replaces MPD's queue
   with the visible album or playlist track context, starts the selected
   track, and lets MPD fetch its resolved standard Subsonic stream URL without
   decoding audio in the Python process; a standalone result creates a
   one-track queue.
2. **Given** MPD is playing a song, **When** a listener opens Now Playing,
   **Then** MPD supplies its live state, elapsed time, duration, volume, queue
   position, and available controls, while mapped Subsonic data supplies its
   title, artist, album, and artwork through the existing source-agnostic
   playback contract.
3. **Given** MPD reports a transport capability, **When** a listener uses the
   existing play, pause, previous, next, seek, or volume control, **Then** the
   generic control endpoint performs the corresponding MPD operation.
4. **Given** MPD reports no capability for an operation, **When** the
   application renders controls, **Then** that operation remains unavailable
   through the existing capability-gated behavior.

---

### User Story 2 - Browse and Search a Local Music Library (Priority: P2)

As a listener, I can browse artists, albums, songs, and playlists and search
the configured Subsonic-compatible catalog, then choose a result to play on the
Countertop device.

**Why this priority**: The device needs a usable local-library discovery path,
not only transport control for a manually prepared MPD queue.

**Independent Test**: With a mocked standard Subsonic API, navigate the local
library categories, search for a fixture, open the returned item, and start a
selected song without any live service I/O.

**Acceptance Scenarios**:

1. **Given** the configured music server responds to standard catalog requests,
   **When** a listener opens the local library, **Then** artists, albums,
   songs, and playlists are available for browsing with their returned metadata
   and artwork.
2. **Given** a listener submits a search term, **When** matching artists,
   albums, or songs exist, **Then** results are shown in the existing frontend
   without Spotify-specific identifiers or behavior being required for local
   items.
3. **Given** a listener opens a local album or playlist, **When** its contents
   are returned, **Then** the listener can select a track to begin local MPD
   playback.
4. **Given** an item has cover art, **When** it is displayed in browse or Now
   Playing views, **Then** the browser receives it only from a same-origin
   artwork endpoint and never receives server credentials.

---

### User Story 3 - Continue Using Other Playback Sources (Priority: P3)

As a listener, I can continue using Spotify and AirPlay while the MPD source is
available, with the Hub choosing the active source using its existing
source-agnostic arbitration behavior.

**Why this priority**: Adding a local source must not destabilize the
appliance's existing playback paths.

**Independent Test**: Publish mocked playing transitions from Spotify, AirPlay,
and MPD sources and verify the active source, generic controls, and unavailable
capabilities remain correct without source-specific logic in the Hub or UI.

**Acceptance Scenarios**:

1. **Given** MPD begins playback while another source is active, **When** the
   Hub receives the MPD playing state, **Then** it applies the existing
   state-based active-source arbitration and does not add a source-identity
   special case.
2. **Given** Spotify or AirPlay is active, **When** a listener uses the
   existing application, **Then** its current transport capabilities and
   behavior remain unchanged.
3. **Given** a new Subsonic-compatible server is configured, **When** it
   implements the standard API used by this feature, **Then** catalog browsing
   and stream resolution do not depend on Navidrome-only extensions.

---

### User Story 4 - Understand Service Failures Safely (Priority: P4)

As a listener, I receive a clear unavailable state when MPD or the local music
server cannot be reached, while unrelated sources and the rest of the
application continue operating.

**Why this priority**: This is an always-on appliance; a failed optional source
must degrade visibly instead of crashing the service or exposing credentials.

**Independent Test**: Simulate MPD disconnects, malformed/failed Subsonic
responses, and artwork failures; verify the health/UI fallback is rendered,
recovery is possible, and logs/responses do not contain configured secrets.

**Acceptance Scenarios**:

1. **Given** MPD is unavailable at startup or disconnects later, **When** the
   source cannot refresh playback state or accept a command, **Then** the
   application remains running, reports the source as unavailable, and leaves
   other sources usable.
2. **Given** the Subsonic server is unavailable or rejects a request, **When**
   a listener browses, searches, starts playback, or requests art, **Then** the
   affected view shows a defined unavailable or retry state without leaking
   credentials or direct authenticated server URLs.
3. **Given** either dependency becomes available after a failure, **When** the
   source reconnects or a listener retries, **Then** current availability and
   library/playback actions recover without restarting the application.

---

### Edge Cases

- MPD reports no current song, an incomplete status response, or a track whose
  stream URL cannot be mapped to Subsonic metadata; Now Playing must use
  available MPD tags and then its existing safe fallback rather than invented
  metadata.
- A standard Subsonic response is malformed, omits optional artwork/album
  fields, or returns an empty browse/search category; the relevant view must
  show its established empty or unavailable state.
- A selected stream cannot be queued or started by MPD; the application must
  report the failure without marking the source as playing.
- A Subsonic cover-art request fails or has an unsupported content type; the
  same-origin artwork route must fail safely and the UI must use its existing
  artwork fallback.
- Credentials, auth tokens, salts, and authenticated stream URLs must never
  appear in frontend payloads, logs, test fixtures, or error messages.
- This feature does not provision, configure, or operate the external MPD
  daemon or the Subsonic server; it handles their availability as external
  dependencies.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST replace the current MPD placeholder with a
  source adapter that implements the existing common `Source` lifecycle,
  state-publication, transport, and capability contract using the standard MPD
  protocol. Its configured daemon endpoint MUST resolve to a loopback address;
  non-loopback MPD configuration MUST be rejected.
- **FR-002**: The MPD source MUST control playback on the configured MPD daemon
  for play, pause, previous, next, seek, and volume only when the corresponding
  capability is available.
- **FR-003**: The MPD source MUST publish normalized `NowPlaying` state from
  MPD without requiring Hub, generic control endpoints, or frontend transport
  controls to branch on the source identity. MPD MUST be authoritative for
  live transport state, timing, volume, and queue position; mapped Subsonic
  data MUST supply display metadata and artwork, with available MPD tags used
  as the fallback.
- **FR-004**: The system MUST use only the standard Subsonic REST API surface
  for server health, catalog browsing, search, playlist/album details, artwork
  retrieval, and playable stream resolution; Navidrome-only extensions MUST
  NOT be required.
- **FR-005**: The system MUST provide an authenticated backend-only connection
  to the configured Subsonic-compatible server using standard salted-token
  authentication only. It MUST generate a fresh random salt and token from the
  backend-only configured password for every request and MUST NOT expose
  credentials, auth tokens, salts, authenticated URLs, or raw error bodies to
  the browser, logs, or test fixtures. The configured server URL MUST use
  HTTPS unless its host resolves only to loopback or private-network
  addresses; cleartext HTTP to any other destination MUST be rejected before
  credentials are sent.
- **FR-006**: The system MUST provide backend API support and frontend
  navigation for local artists, albums, songs, playlists, detail views, and
  search results sufficient to select a song for local MPD playback. Selection
  from an album or playlist MUST replace the MPD queue with that visible track
  context and start the selected track; standalone selection MUST replace it
  with a one-track queue.
- **FR-007**: The system MUST obtain all Subsonic artwork through a same-origin
  backend route that validates requested artwork identity and provides a safe
  fallback on failed or missing artwork.
- **FR-008**: The system MUST keep the existing Spotify browse paths and
  Spotify/AirPlay transport behavior operational while adding local MPD and
  Subsonic functionality.
- **FR-009**: The Hub's active-source arbitration and all generic transport
  endpoints MUST remain source-agnostic and based on normalized state and
  advertised capabilities.
- **FR-010**: The system MUST expose MPD and Subsonic dependency failures as
  defined health and UI unavailable states, recover after dependencies return,
  and keep unrelated sources and views operational.
- **FR-011**: Automated tests MUST use mocked MPD, HTTP, WebSocket, and
  artwork I/O; no test may require a physical Pi, live Navidrome instance, or
  live credentials.
- **FR-012**: Tests MUST be written and observed failing before each
  implementation slice, including adapter contracts, API behavior, source and
  built-asset browser journeys, unavailable/recovery behavior, and
  same-origin/secret constraints.
- **FR-013**: Python code MUST not decode audio or proxy full media streams;
  it may resolve a backend-only authenticated Subsonic stream URL for the MPD
  daemon to fetch and decode.

### Production Asset Requirements

- **PAR-001**: Any changed frontend entry points MUST continue to be bundled
  and minified with the documented `backend/web` esbuild production build, and
  the deployed server MUST serve only its generated `dist` assets without
  source maps.
- **PAR-002**: Production outputs MUST remain within the approved release
  limits: JavaScript at or below 33,971 raw bytes and 12,455 deterministic
  gzip bytes; CSS at or below 15,622 raw bytes and 4,135 deterministic gzip
  bytes. Any limit change requires an explicit reviewed release-policy update.
- **PAR-003**: Automated browser verification MUST exercise the built
  production assets for the local-library and MPD playback journeys as well as
  the source-asset test path.

### Key Entities

- **MPD Source**: The normalized source adapter representing the external MPD
  daemon that plays local-library streams on the Pi.
- **Subsonic Catalog Item**: A standard server response representing an artist,
  album, song, or playlist, including stable server identity and display
  metadata.
- **Playback Selection**: A listener-selected song whose resolved authenticated
  stream is passed only from the backend to MPD for queueing and playback.
- **Same-Origin Artwork Reference**: A validated backend artwork identity used
  by the browser instead of a credential-bearing Subsonic cover-art URL.
- **Dependency Health**: The current reachable/unavailable/recovering state of
  the MPD daemon or Subsonic server that drives a defined UI fallback.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: With mocked MPD and Subsonic services, a listener can select a
  local song and see the matching normalized Now Playing state within one
  source update, while generic transport actions issue the expected MPD
  command.
- **SC-002**: Automated coverage can browse and search mocked artists, albums,
  songs, and playlists, select a track, and start MPD playback with zero live
  external network, WebSocket, or filesystem metadata I/O.
- **SC-003**: All browser-visible Subsonic artwork requests are same-origin,
  and automated checks find no credentials, auth tokens, salts, authenticated
  stream URLs, or raw upstream error bodies in browser-visible data or logs.
- **SC-004**: Simulated MPD and Subsonic outages leave the application process
  and existing Spotify/AirPlay journeys usable, render a defined unavailable
  state, and recover in automated tests when mocked dependencies return.
- **SC-005**: Source-asset and built-asset browser suites pass for the added
  local-library journey, and the release verification reports JavaScript and
  CSS at or below the approved raw and deterministic gzip limits.
- **SC-006**: Existing source-agnostic Hub and generic transport tests pass
  without adding source-name conditionals to their core control or arbitration
  behavior.

## Assumptions

- An MPD daemon and a Subsonic-compatible server are provisioned and operated
  outside this repository; this feature supplies clients, not service
  installation or audio hardware configuration.
- MPD runs on the same Pi through a loopback-only endpoint, while the Subsonic
  server may be on the LAN.
- The existing frontend remains a small Preact application and reuses its
  current presentation and interaction patterns where practical; the plan will
  determine whether browse components can be shared without speculative
  abstraction.
- Standard Subsonic endpoints provide the required catalog data, cover art,
  and stream resolution; this feature does not require a Navidrome-specific
  API extension.
- Existing production release limits are the approved baseline for this
  feature unless a later explicit release-policy change is justified and
  reviewed.
