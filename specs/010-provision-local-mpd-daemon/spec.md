# Feature Specification: Provision Local MPD Daemon

**Feature Branch**: `010-provision-local-mpd-daemon`  
**Created**: 2026-11-11  
**Status**: Draft  
**Input**: User description: "Provision a local MPD daemon on the Countertop Pi and reorder Home source cards to Spotify, Local, AirPlay."

## Clarifications

### Session 2026-11-11

- Q: What should happen to Appendix B.1 after the new local MPD section is added? → A: Replace its obsolete setup steps with a cross-reference to the new section and retain only deferred NAS and exclusive-ALSA guidance.
- Q: Which operating-system account should run the MPD user service? → A: The existing appliance user that owns the PipeWire, Soloist, shairport-sync, and Countertop user services.
- Q: How should the MPD user service recover after the daemon exits? → A: Always restart after a short delay, matching the established Soloist and shairport-sync service policy.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Run Local Music Playback Reliably (Priority: P1)

As an appliance operator, I can follow the Countertop build guide to run a
local MPD daemon on the Pi so the already available Local music experience can
play music through the shared audio output after a reboot.

**Why this priority**: Local music playback cannot work on the appliance until
the daemon it uses is provisioned and reliably started.

**Independent Test**: On a representative Pi with the existing audio services
and an external catalog server available, follow the documented procedure,
reboot without logging in, and verify the daemon is reachable, local playback
starts, and the other existing audio sources still work.

**Acceptance Scenarios**:

1. **Given** a Pi with the documented PipeWire user-session setup, **When** an
   operator follows the new local MPD setup instructions and reboots the
   device, **Then** exactly one local MPD daemon is running automatically
   without an interactive login or manual start.
2. **Given** the local MPD daemon is running after a reboot, **When** the
   Countertop backend checks its existing Local source, **Then** the source is
   reported reachable through its established health and availability state.
3. **Given** the external Subsonic-compatible catalog service is available,
   **When** a listener starts a Local selection, **Then** the existing
   stream-queue handoff plays it through the local MPD daemon.
4. **Given** the local MPD daemon is added to the shared audio environment,
   **When** a listener plays and switches among Local, Spotify, and AirPlay,
   **Then** all three sources continue to use the shared output without a
   device-busy failure.

---

### User Story 2 - Find Local Music Prominently (Priority: P2)

As a listener, I see Local immediately after Spotify and before AirPlay on
Home, making the locally playable source easy to find while retaining the
existing source behavior and labels.

**Why this priority**: The Local source is now available on the appliance and
should be presented ahead of the playback-only AirPlay option.

**Independent Test**: In an automated Home view test with representative
source states, inspect the source-card sequence and verify it is Spotify,
Local, AirPlay, including each source's established availability and
destination behavior.

**Acceptance Scenarios**:

1. **Given** Home renders all configured source cards, **When** the listener
   views the source list, **Then** the cards appear in this exact order:
   Spotify, Local, AirPlay.
2. **Given** the Local source is healthy or unavailable, **When** Home renders
   its card in the second position, **Then** its existing label, availability
   indication, and destination behavior are unchanged.
3. **Given** Home renders Spotify and AirPlay around Local, **When** the
   ordering change is applied, **Then** neither source's label, availability
   indication, or destination behavior changes.

---

### User Story 3 - Verify the Appliance Change Safely (Priority: P3)

As an appliance operator, I can use documented verification steps to confirm
the local daemon topology and shared-audio behavior without exposing a new
network service or changing the external catalog-server arrangement.

**Why this priority**: The appliance needs a repeatable, safe operational
check for a change that spans the physical device and its existing software.

**Independent Test**: Review the build-guide procedure and perform its
verification steps on a representative device, confirming local-only daemon
reachability, automatic startup, local playback, and unchanged Spotify and
AirPlay playback.

**Acceptance Scenarios**:

1. **Given** the documented local MPD setup is complete, **When** an operator
   checks the daemon listener, **Then** it accepts connections only from the
   Pi's loopback interface at the endpoint expected by the existing backend.
2. **Given** the packaged system-managed MPD service could be enabled during
   installation, **When** the operator follows the guide, **Then** it is
   prevented from running alongside the documented user-managed daemon.
3. **Given** the documented setup is complete, **When** the operator follows
   the guide's verification sequence, **Then** the guide distinguishes
   real-hardware checks from automated application tests and does not require
   new live-service automated tests.

### Edge Cases

- The MPD package enables a system-managed service or socket during
  installation; the documented procedure must prevent it from competing with
  the user-managed daemon for the audio output or local endpoint.
- The user-session audio services are not ready when MPD is started; the
  documented procedure must make the local daemon wait for the existing audio
  session rather than bypassing it with exclusive device access.
- The external catalog service is unavailable; the guide must treat this as an
  existing external dependency and must not prescribe installation or
  configuration changes for it.
- Local MPD is unreachable after a reboot; verification must provide a
  bounded diagnostic path for the user-managed daemon, listener, and audio
  session without changing application behavior.
- One of the three source cards is unavailable; its established availability
  and navigation behavior must remain intact while the card order remains
  Spotify, Local, AirPlay.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The build guide MUST add one numbered local-MPD provisioning
  section in the established inline-command and inline-service-definition
  style. Appendix B.1 MUST replace its obsolete MPD setup steps with a
  cross-reference to that section and retain only deferred NAS and
  exclusive-ALSA guidance. The feature MUST NOT add checked-in deployment
  scripts or a new deployment tooling directory.
- **FR-002**: The provisioning section MUST install and configure a local MPD
  daemon whose listener accepts connections only on `127.0.0.1:6600`, matching
  the endpoint already used by the backend.
- **FR-003**: The provisioning section MUST prevent any package-provided
  system-managed MPD service or socket from starting alongside the documented
  user-managed daemon.
- **FR-004**: The provisioning section MUST configure MPD to use the existing
  shared PipeWire audio output rather than exclusive direct hardware access.
- **FR-005**: The provisioning section MUST define and enable an MPD
  service under the existing appliance user that owns the PipeWire, Soloist,
  shairport-sync, and Countertop user services. It MUST wait for and start
  with the existing PipeWire user-session services, including unattended boot
  under the already documented linger arrangement, and MUST always restart
  after a short delay when the daemon exits.
- **FR-006**: The provisioning section MUST include clearly labeled,
  real-hardware verification steps that confirm automatic post-reboot startup,
  loopback-only reachability, the existing Local-source health indication,
  end-to-end existing Subsonic stream-queue playback, and Spotify/AirPlay
  playback and switching without device-busy failures.
- **FR-007**: The provisioning section MUST state that the external
  Subsonic-compatible catalog service remains external and that neither its
  credentials nor its topology is changed by this feature.
- **FR-008**: Home source cards MUST appear in this exact display order:
  Spotify first, Local second, and AirPlay third.
- **FR-009**: The source-card order change MUST retain each source's existing
  label, availability indication, destination behavior, and non-selecting
  behavior; it MUST NOT change playback arbitration, generic transport
  behavior, or source capabilities.
- **FR-010**: Automated coverage for the order change MUST establish the
  required card sequence before the production change is made and verify that
  representative enabled and unavailable source states retain their existing
  behavior.
- **FR-011**: No application changes are permitted for MPD connection
  validation, MPD transport, Subsonic browsing or stream handoff, backend
  health reporting, Hub arbitration, or generic transport behavior; this
  feature relies on the already delivered behavior in those areas.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The changed Home source-card behavior MUST be included in the
  existing generated production client asset set, which remains the only
  client asset set served in production and excludes source maps.
- **PAR-002**: The resulting production JavaScript MUST not exceed 33,971 raw
  bytes or 12,455 deterministic gzip bytes, and production CSS MUST not exceed
  15,622 raw bytes or 4,135 deterministic gzip bytes.
- **PAR-003**: Automated browser verification against generated production
  assets MUST confirm the Home card order and established source-card behavior
  with all external I/O controlled or mocked.

### Key Entities

- **Local MPD Daemon**: The local-only playback service on the Pi that the
  already-delivered Local source contacts.
- **MPD User Service**: The unattended, user-session-managed lifecycle entry
  for the Local MPD daemon and its shared audio-session dependency.
- **Home Source Card**: A listener-visible representation of Spotify, Local,
  or AirPlay containing its established label, availability state, and
  destination behavior.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On a representative Pi, 100% of three consecutive full reboot
  checks start exactly one local MPD daemon without an interactive login and
  show it listening only on `127.0.0.1:6600`.
- **SC-002**: In each post-reboot verification run where the external catalog
  service is available, the existing Local source reports reachable and one
  selected Local track starts through the local daemon.
- **SC-003**: In each manual verification run, Spotify and AirPlay can each
  start playback after Local playback and no tested source reports a
  device-busy error.
- **SC-004**: Automated source-card tests show the exact Spotify, Local,
  AirPlay order in 100% of representative healthy and unavailable-source
  cases, while retaining the existing source-card behavior.
- **SC-005**: Generated production-client verification reports JavaScript and
  CSS raw and deterministic gzip sizes at or below all four approved limits
  and passes the built-asset Home source-card journey.

## Assumptions

- The existing PipeWire user-session setup and linger configuration are
  already installed on the target Pi as documented in the build guide.
- An external Subsonic-compatible catalog service and its existing backend
  configuration remain available outside the scope of this feature.
- The Pi accepts PipeWire mixing and resampling for local playback; exclusive
  ALSA and bit-perfect handoff are explicitly deferred.
- Existing backend and frontend Local playback functionality is complete; the
  local MPD provisioning work changes documentation and real-hardware
  operation, not application logic.
- The established generated-production-asset verification process and its
  approved size limits remain the release gate for the small Home ordering
  change.

## Out of Scope

- Installing or operating a local Subsonic-compatible catalog service.
- Any exclusive-ALSA, bit-perfect, or source-pausing audio handoff.
- New deployment scripts, configuration-management tooling, or a deployment
  directory.
- Changes to backend configuration validation, source adapters, local browse
  endpoints, Hub arbitration, generic transport controls, or source
  capabilities.
- Changes to Home content other than the positions of the Spotify, Local, and
  AirPlay source cards.
