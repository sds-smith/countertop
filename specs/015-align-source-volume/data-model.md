# Data Model: Align AirPlay and Local Library (MPD) Volume to Spotify

This documentation-only feature creates no application data schema. These
operator-recorded entities define the calibration contract.

## Reference Measurement

| Field | Rules |
| --- | --- |
| source | `Spotify`; unchanged at maximum source volume |
| recording and version | Identical for all three sources |
| segment start/end | Exact 30-second interval |
| LAeq | A-weighted equivalent sound level at the normal listening position |
| date and measurement device | Same phone, LAeq app, app settings, placement, and orientation for all session measurements |

The reference measurement is created before either calibrated source is
changed. It is never adjusted to make another source appear compliant.

## Source Calibration

| Field | Rules |
| --- | --- |
| source | `AirPlay` or `Local Library (MPD)` |
| source-volume setting | Sender maximum for AirPlay; MPD volume 100 for Local Library |
| source-local change | Only a documented `shairport-sync` or MPD configuration change |
| measured LAeq | Same recording/version, segment, phone/app/settings, position, and orientation as reference |
| difference | Absolute difference from reference LAeq, no more than 3 dB |
| observations | Clipping, dropouts, service status, and source switching |
| decision | Accepted only when all acceptance rules pass; otherwise rejected |

`AirPlay` has no Countertop volume-control state. `MPD` retains its existing
0--100 listener-facing volume state.

## Calibration Record

| Field | Rules |
| --- | --- |
| session date | Required; copy saved per session |
| appliance/config baseline | Current source-service and config backup identity |
| reference measurement | Required |
| AirPlay measurement | Required for an accepted AirPlay calibration |
| MPD measurement | Required for an accepted MPD calibration |
| parity decision | Accepted/rejected with the measured difference |
| rollback result | Required for every rejected or unstable attempt |
| manual A/B result | Required supporting acceptance observation |

## State Transitions

```text
Baseline captured
  -> Reference measured
  -> Source-local candidate applied
  -> Source measured and source-switch verified
  -> Accepted and recorded
  -> or Rejected -> rollback verified -> recorded
```

No calibration may transition to `Accepted` if it changes Spotify, shared
PipeWire/DAC gain, or reports clipping, dropouts, or service instability.
