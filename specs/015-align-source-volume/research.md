# Research: Align AirPlay and Local Library (MPD) Volume to Spotify

## Decision 1: Deliver a documented, hardware-validated calibration procedure

- **Decision**: Update only the tracked appliance build guide. The procedure
  will be applied and accepted on the target Pi, not simulated by a backend,
  frontend, or API change.
- **Rationale**: `shairport-sync.conf` and `mpd.conf` live on the appliance;
  this repository tracks their provisioning instructions rather than live
  configuration. The requested outcome is an acoustic LAeq measurement at the
  listening position, which automated tests cannot establish.
- **Alternatives considered**:
  - Add source-volume scaling in the backend: rejected because AirPlay has no
    application volume capability and MPD already reaches `setvol 100`.
  - Change the shared PipeWire sink, DAC mixer, or Spotify: rejected by
    FR-006 and FR-009 because it changes the reference/shared path.
  - Assert parity from `wpctl` or `amixer`: rejected because gain telemetry is
    not an acoustic loudness measurement.

## Decision 2: Keep Spotify as the unchanged, maximum-volume reference

- **Decision**: Measure the selected recording/version and exact 30-second
  segment through Spotify first at maximum source volume, then compare AirPlay
  and MPD at their maximum source volumes.
- **Rationale**: Soloist is the existing reference path. Changing it would
  hide rather than solve insufficient AirPlay or MPD headroom.
- **Alternatives considered**:
  - Compare matching percentage positions: rejected because equal slider
    percentages do not imply equal source output.
  - Use a different recording or segment per source: rejected because program
    material materially affects LAeq.

## Decision 3: AirPlay may remove only a source-local attenuation ceiling

- **Decision**: Preserve sender-driven AirPlay volume and its software mixer.
  During calibration, inspect `/etc/shairport-sync.conf` and remove or raise
  only an explicit negative `volume_max_db` ceiling toward the documented
  0.0 dB software-mixer maximum. If no such source-local ceiling exists, do
  not invent gain; measure and either accept or reject/roll back.
- **Rationale**: Official Shairport Sync documentation defines
  `volume_max_db` as a maximum-output limiter; 0.0 dB is the software mixer's
  maximum and negative values only attenuate. `volume_range_db` changes the
  sender-control range, not the top-level gain, so it cannot be presented as
  a peak-volume boost.
- **Alternatives considered**:
  - Add an AirPlay control to Countertop: rejected; AirPlay remains
    sender-driven.
  - Set `ignore_volume_control`: rejected because it destroys the sender's
    listener-facing volume range.
  - Increase PipeWire/DAC gain: rejected because that is a shared path.

## Decision 4: MPD may remove only source-local attenuation at volume 100

- **Decision**: Keep MPD's existing `mixer_type "software"` so the
  listener-facing 0--100 control remains available. Inspect MPD's output and
  ReplayGain settings for source-local attenuation; ensure volume 100 is
  unattenuated, while retaining a backup and a documented rollback. Do not
  claim that a software mixer can boost above unity.
- **Rationale**: MPD documents `mixer_type "software"` as its internal volume
  control; the existing app issues `setvol` in the 0--100 range. At 100, a
  software attenuator cannot create additional safe headroom, so unresolved
  parity must be rejected rather than compensated through a shared path.
- **Alternatives considered**:
  - Remap the backend slider beyond 100: rejected because MPD validates the
    protocol range and such remapping cannot exceed MPD's maximum.
  - Use MPD's Pulse/PipeWire hardware mixer: rejected because it would alter
    the shared sink rather than only MPD.

## Decision 5: Use a repeatable relative measurement and rollback gate

- **Decision**: Use one phone running one A-weighted LAeq app for every
  measurement in a session. Keep the phone, app, app settings, placement, and
  orientation unchanged. Absolute calibration is not required because the
  decision uses only the relative difference from Spotify measured by the
  same device. Accept each non-reference source only when its 30-second result
  differs from Spotify by at most 3 dB and no persistent clipping, dropouts,
  or instability occur. Save a dated calibration record and restore the
  pre-change source configuration for every rejected attempt.
- **Rationale**: This directly implements FR-004, FR-005, FR-008, FR-010,
  FR-011, and FR-012 while retaining the project's existing manual hardware
  acceptance requirement.
- **Alternatives considered**:
  - Tune by ear: rejected as non-repeatable.
  - Require a dedicated calibrated sound meter: rejected because the operator
    does not have one and absolute sound-pressure accuracy is not needed for a
    same-device relative comparison.
  - Accept a configuration before a full source-switch check: rejected because
    a source-local change can still destabilize service behavior.
