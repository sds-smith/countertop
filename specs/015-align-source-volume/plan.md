# Implementation Plan: Align AirPlay and Local Library (MPD) Volume to Spotify

**Branch**: `015-align-source-volume` | **Date**: 2026-11-23 | **Spec**:
[spec.md](./spec.md)
**Input**: Feature specification from
`/specs/015-align-source-volume/spec.md`

## Summary

Document a safe, repeatable target-Pi calibration that treats maximum-volume
Spotify as the unchanged acoustic reference. Update the existing build guide
with source-local AirPlay and MPD inspection/candidate/rollback steps, a
30-second A-weighted LAeq comparison within 3 dB, source-switch verification,
copyable edit/restart/verification commands, and a reusable dated record. The
relative LAeq comparison uses one unchanged phone/app setup and does not
require a dedicated calibrated meter. The change deliberately does not add or
modify Countertop application code, the API/UI, source capabilities, shared
PipeWire/DAC gain, or Spotify configuration. If a source cannot meet parity
without one of those prohibited changes or exhibits a persistent fault, the
procedure rejects it and restores its backup.

## Technical Context

**Language/Version**: Markdown documentation; existing application baseline is
Python >=3.11 and modern JavaScript modules targeting Chromium 120
**Primary Dependencies**: Existing `shairport-sync`, MPD, PipeWire,
Soloist, pytest, Node, and Playwright; no new dependency
**Storage**: Dated operator-owned calibration records and pre-change
configuration backups on the target Pi; no repository schema or application
persistence change
**Testing**: Existing `backend` pytest/ruff and `backend/web` Node/Playwright/
eslint/Prettier gates; manual target-Pi acoustic acceptance with an A-weighted
LAeq phone app used consistently for relative, within-session measurements
**Target Platform**: Raspberry Pi 3B+ Linux appliance, PipeWire, DAC,
`shairport-sync`, MPD, and Spotify Soloist
**Project Type**: Documentation-only appliance provisioning/calibration change
**Performance Goals**: No new process, polling, cache, source request,
runtime dependency, or application CPU/memory use; source services remain
stable during verification
**Constraints**: Spotify is never adjusted; AirPlay remains sender-driven;
MPD retains its existing 0--100 control; only source-local configuration may
change; shared PipeWire sink and DAC mixer must remain untouched; accept only
when absolute LAeq difference is <=3 dB with no persistent faults; use the
same phone, app, app settings, placement, and orientation for all measurements
**Scale/Scope**: One tracked build guide and target-Pi procedure for Spotify,
AirPlay, and Local Library (MPD); no source, API, UI, or route edits

**Frontend Build Impact**: N/A. The feature does not change frontend source,
esbuild entry points, served assets, or their release budgets.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Pre-design gate: PASS**

- **Test-first (I)**: No application behavior is introduced. Existing
  automated application gates prove the documentation change did not alter
  code; the build guide defines the separate required physical-hardware
  acceptance procedure. Do not represent acoustic LAeq as a mocked test.
- **Source abstraction (II)**: No source adapter, capability, hub, or UI
  branch changes. AirPlay remains sender-controlled and MPD retains its
  established `setvol` behavior.
- **Layering (III)**: All work stays in the provisioning documentation
  boundary. No application layer consumes or manages calibration settings.
- **DRY/YAGNI (IV)**: Extend the existing build guide rather than add a
  script, service, configuration artifact, API, or speculative gain control.
- **Production resources (V)**: No frontend or runtime output changes. The
  procedure requires `pw-top`/service observations during target-Pi work and
  adds no resource load outside temporary manual measurements.
- **Security/resilience (VI-VII)**: Preserve loopback MPD, sender-driven
  AirPlay, and existing service topology. Back up source configuration and
  roll it back on clipping, dropouts, instability, or unmet parity.

**Post-design gate: PASS.** Research confirms that Shairport Sync's
`volume_max_db` can remove a source-local negative attenuation ceiling but
cannot safely boost above its 0.0 dB software-mixer maximum. MPD's existing
software mixer at 100 similarly cannot manufacture headroom. The design
therefore makes measurement, rejection, and rollback first-class outcomes
rather than introducing prohibited shared-path or application work.

## Project Structure

### Documentation (this feature)

```text
specs/015-align-source-volume/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── calibration-procedure.md
└── tasks.md
```

### Source Code (repository root)

```text
countertop_streamer_build_guide_option_b_soloist.md  # operator procedure/config examples/record
backend/
├── Makefile                                         # existing non-hardware gate
├── app/sources/
│   ├── airplay.py                                   # unchanged sender-driven source
│   ├── mpd.py                                       # unchanged 0--100 MPD control
│   └── soloist.py                                   # unchanged Spotify reference
└── tests/                                           # unchanged mocked regression suite
backend/web/
├── package.json                                     # existing frontend gate
└── tests/                                           # unchanged browser/unit regression suite
```

**Structure Decision**: The tracked build guide is the sole implementation
surface. Source files are listed only to constrain verification: they must not
change because the target-Pi configuration is external to Countertop's
application code.

## Complexity Tracking

No constitution violation or exception requires justification.
