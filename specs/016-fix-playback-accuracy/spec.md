# Feature Specification: Fix Playback Accuracy

**Feature Branch**: `016-fix-playback-accuracy`  
**Created**: 2026-11-23  
**Status**: Draft  
**Input**: User description: "Fix Spotify Now Playing and Recently Played so they show only Countertop playback, align volume and elapsed slider fills with their values, preserve accurate elapsed time through non-position updates, and refresh AirPlay artwork when the track changes."

## Clarifications

### Session 2026-11-23

- Q: When a newer authoritative position reports a lower elapsed time for the same track, how should Countertop respond? → A: Accept the newer event, including legitimate backward corrections or seeks.
- Q: When AirPlay changes tracks before new artwork arrives, what should the UI display? → A: Immediately show the fallback, then replace it when new artwork arrives.
- Q: If the active source reports a new track without an authoritative position, what should happen to elapsed time? → A: Reset to zero for the new track.
- Q: What should establish that a confirmed track change occurred? → A: An explicit source identity or change signal, with metadata comparison only as a fallback.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Trust Countertop Playback History (Priority: P1)

As a listener, I see Spotify's current track and playback history only when
Countertop itself has played the track, so activity on my other Spotify devices
does not appear on the appliance.

**Why this priority**: Incorrect playback identity makes the primary playback
display and history untrustworthy.

**Independent Test**: Simulate Spotify activity on Countertop and on another
device, then confirm only Countertop activity is shown in the live playback
display and the Countertop playback history.

**Acceptance Scenarios**:

1. **Given** Spotify is playing on another device, **When** Countertop receives
   its account-wide playback update, **Then** Countertop does not present that
   track as its active Spotify playback or add it to its local history.
2. **Given** Spotify playback is active on Countertop, **When** a track starts
   playing, **Then** the live playback display shows that track and the local
   history may record it.
3. **Given** Countertop has previously established Spotify's playback identity,
   **When** it receives an update without an explicit identity value, **Then**
   it preserves the established identity rather than treating the update as a
   change.
4. **Given** the home recent list combines local history with a Spotify
   provider history, **When** provider history cannot identify the playback
   device, **Then** the unverified Spotify provider entries are excluded from
   that list.

---

### User Story 2 - See Accurate Playback Position (Priority: P1)

As a listener, I see elapsed time and progress advance continuously, without
resets or backward jumps, during playback, and remain accurate when I change
volume or receive another non-position update.

**Why this priority**: A jumping or reset elapsed time makes it difficult to
understand where playback is and undermines seeking.

**Independent Test**: Start a track, observe elapsed time advancing, issue a
volume adjustment and other non-position updates, and verify the displayed
position neither resets nor jumps backward until a newer authoritative position
is received.

**Acceptance Scenarios**:

1. **Given** a track is playing and elapsed time is advancing, **When** the
   listener changes volume, **Then** elapsed time continues from its current
   displayed position without resetting to zero.
2. **Given** a track is playing, **When** a non-position state update arrives,
   **Then** the displayed progress retains its existing time basis.
3. **Given** a newer authoritative position update arrives, **When** it is
   received, **Then** displayed progress uses the newer position and remains
   within the track duration.
4. **Given** MPD playback is active, **When** the listener adjusts volume,
   **Then** elapsed-time behavior is verified on the target hardware; any
   source-specific correction is based on the observed cause rather than an
   assumed Spotify behavior.
5. **Given** the active source reports a different track without an
   authoritative position, **When** the playback display processes the track
   change, **Then** elapsed time resets to zero rather than retaining the prior
   track's position.

---

### User Story 3 - Read Slider Values at a Glance (Priority: P2)

As a listener, I can read volume and playback position from both the slider
thumb and its filled track because they consistently represent the same value.

**Why this priority**: The visual mismatch is confusing but does not prevent
playback.

**Independent Test**: Set volume and playback position to multiple values,
including endpoints, and confirm each slider's fill terminates at its thumb.

**Acceptance Scenarios**:

1. **Given** a volume value between its minimum and maximum, **When** the
   slider renders or changes, **Then** the fill ends at the volume thumb.
2. **Given** a seekable track at any valid playback position, **When** the
   progress slider renders or changes, **Then** its fill ends at the progress
   thumb.
3. **Given** either slider is at its minimum or maximum, **When** it renders,
   **Then** the fill represents the respective endpoint without a visible
   offset.

---

### User Story 4 - See the Current AirPlay Artwork (Priority: P2)

As an AirPlay listener, I see artwork for the currently playing song promptly
after the sender changes tracks instead of a cached image from the prior song.

**Why this priority**: Stale artwork is misleading but does not block playback.

**Independent Test**: Send artwork for two consecutive AirPlay tracks and
confirm the UI requests and displays the second artwork after the track change.

**Acceptance Scenarios**:

1. **Given** AirPlay artwork is displayed for one song, **When** the sender
   provides artwork for a different song, **Then** the playback display shows
   the new artwork without requiring a browser cache clear or a page reload.
2. **Given** artwork is unchanged for the same AirPlay song, **When** the
   playback display is revisited, **Then** it may reuse the already cached
   artwork.
3. **Given** AirPlay reports a different track before its artwork arrives,
   **When** the playback display processes the track change, **Then** it
   immediately replaces the prior track's artwork with the defined fallback
   until new artwork arrives.

---

### Edge Cases

- Spotify identity information can be omitted from individual updates; omission
  must not be interpreted as either active or inactive.
- A non-Countertop Spotify update must not replace a currently active AirPlay
  or local playback display.
- Playback position updates may be delayed, stale, paused, or exceed a known
  duration; displayed progress must remain bounded and must not advance while
  paused. A newer accepted position-bearing event supersedes the displayed
  basis even when its elapsed value is lower for the same track. A confirmed
  track change invalidates the prior track's basis and resets elapsed time to
  zero when no authoritative position accompanies the new track.
- AirPlay may provide no artwork, empty artwork, or repeat identical artwork;
  the UI must show its defined artwork fallback from the moment a track change
  is recognized and must not display a prior song's image as current.
- Recent-history correctness takes precedence over retaining unverified,
  account-wide Spotify entries, including after a backend restart.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST show Spotify Now Playing only when Countertop is
  explicitly identified as the active playback device.
- **FR-002**: The system MUST preserve Spotify's last known active/inactive
  identity when an update omits identity information, and MUST NOT infer a
  transition from that omission.
- **FR-003**: When Countertop is explicitly identified as inactive for Spotify,
  the system MUST present Spotify as not playing without displacing an already
  active non-Spotify source.
- **FR-004**: The system MUST add Spotify tracks to Countertop's local recent
  history only while Countertop is explicitly identified as the active
  playback device.
- **FR-005**: The home recent list MUST exclude Spotify history entries whose
  playback device cannot be verified as Countertop.
- **FR-006**: The system MUST retain the displayed elapsed-time basis across
  state updates that do not contain a newer authoritative playback position,
  except when a confirmed track change invalidates the prior track's basis. A
  confirmed track change MUST use an explicit source-provided track identity or
  change signal when available, with metadata comparison used only when the
  source provides neither.
- **FR-007**: The system MUST update the elapsed-time basis when it receives a
  newer authoritative playback position, including a lower position caused by
  a backward seek or correction, and MUST keep displayed position between zero
  and the known duration. Numeric position alone MUST NOT determine whether an
  update is newer. A new track without an authoritative position MUST start
  with an elapsed position of zero.
- **FR-008**: The system MUST keep the fill endpoint and thumb position aligned
  for both volume and playback-position sliders throughout their valid ranges.
- **FR-009**: The system MUST provide a distinct artwork reference whenever new
  AirPlay artwork replaces prior artwork so clients display the new image while
  retaining cache reuse for an unchanged image.
- **FR-010**: The system MUST retain defined fallback behavior when a source is
  unavailable, playback metadata is incomplete, or artwork is unavailable. On
  an AirPlay track change, the system MUST replace the prior artwork with the
  fallback immediately and retain it until new artwork arrives.
- **FR-011**: The system MUST not change source-selection, transport, queueing,
  Spotify volume calibration, AirPlay volume behavior, MPD's listener-facing
  volume range, PipeWire sink, or DAC mixer behavior beyond the scope required
  by these corrections.

### Production Asset Requirements

- **PAR-001**: The production frontend affected by the slider and artwork
  changes MUST be rebuilt through the project's documented production build
  path and served from its generated assets.
- **PAR-002**: The resulting production JavaScript and CSS MUST not increase
  either raw or gzip-compressed size by more than 5% from the pre-change
  baseline, unless a documented exception is approved.
- **PAR-003**: Automated browser verification MUST exercise the built frontend
  assets and cover slider-fill alignment, elapsed-time continuity, and AirPlay
  artwork refresh.

### Key Entities

- **Playback identity**: The last explicit indication of whether Countertop is
  the active device for a Spotify playback session.
- **Authoritative position update**: A playback update that supplies a newer
  confirmed elapsed position from the active source.
- **Confirmed track change**: A transition established by the source's explicit
  track identity or change signal, or, when neither exists, by a change in the
  available identifying metadata.
- **Countertop recent-history entry**: A locally observed track record eligible
  for the home recent list because it was played through Countertop.
- **Artwork reference**: The client-visible image location associated with a
  particular AirPlay artwork version.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In automated tests that mix Countertop and other-device Spotify
  events, 100% of displayed live Spotify tracks and newly recorded local
  Spotify history entries originate from Countertop events.
- **SC-002**: Across automated playback simulations, volume and other
  non-position updates cause zero elapsed-time resets or backward jumps; a
  displayed position remains within its valid duration range.
- **SC-003**: At the minimum, midpoint, and maximum of each slider, automated
  browser checks verify that fill and thumb positions align within two rendered
  pixels.
- **SC-004**: In an automated two-track AirPlay sequence, the second track's
  artwork is requested and displayed within one state update after its artwork
  arrives, without a page reload or cache clear.
- **SC-005**: Manual target-hardware verification documents the elapsed-time
  result for both Spotify and MPD volume adjustments before the change is
  deployed.

## Assumptions

- Correctness of Countertop-specific Spotify history is more valuable than
  retaining account-wide Spotify history that cannot identify its device.
- Countertop's existing bounded, in-memory recent-history retention remains
  acceptable; its restart behavior is unchanged.
- The existing source arbitration rules remain authoritative, and these changes
  do not introduce a source-specific transport behavior into shared controls.
- A changed AirPlay artwork reference is sufficient for clients to fetch
  replacement artwork while allowing unchanged artwork to remain cacheable.
- MPD's observed elapsed-time symptom will be validated on target hardware
  before an MPD-specific correction is finalized.
