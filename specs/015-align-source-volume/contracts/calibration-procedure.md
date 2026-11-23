# Calibration Procedure Contract

## Scope

The tracked build guide is the operator-facing interface for this feature.
It must describe a manual calibration procedure for `/etc/shairport-sync.conf`
and `~/.config/mpd/mpd.conf`; it does not expose a new Countertop API, UI
control, route, source capability, or persisted application model.

## Preconditions

- Spotify, `shairport-sync`, MPD, PipeWire, and the DAC are healthy.
- A recording/version and exact 30-second segment are available through
  Spotify, AirPlay, and the Local Library.
- An A-weighted LAeq meter is at the normal listening position.
- The operator has captured backups of both source configuration files and
  lowered the amplifier before changing gain.

## Inputs and Permitted Changes

| Source | Maximum-volume input | Permitted adjustment | Prohibited adjustment |
| --- | --- | --- | --- |
| Spotify | Soloist maximum | None; reference only | Spotify/Soloist gain |
| AirPlay | Sender maximum | `shairport-sync` source-local attenuation ceiling only | Countertop control, PipeWire/DAC gain, sender-range removal |
| Local Library | MPD `setvol 100` | MPD output/ReplayGain source-local attenuation only | Backend slider remap, PipeWire/DAC gain |

## Measurement and Acceptance

1. Record Spotify's LAeq first.
2. Measure each candidate source using the same recording/version, exact
   30-second segment, meter position, and source maximum.
3. Calculate `abs(source_LAeq - spotify_LAeq)`.
4. Accept only when the result is at most 3 dB, playback has no persistent
   clipping/dropouts/service instability, and source-switch checks pass.
5. Save a dated calibration record including all measurements, observations,
   decision, and any rollback result.

## Rejection and Rollback

Reject and restore the source's backup configuration when the candidate is
outside tolerance, a source cannot play the reference segment, a prohibited
shared path would be needed, or any persistent quality/service fault appears.
Restart only the changed source service, recheck it, and record the restored
result. Never change Spotify as part of rollback.
