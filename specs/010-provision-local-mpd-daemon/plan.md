# Implementation Plan: Provision Local MPD Daemon

**Branch**: `010-provision-local-mpd-daemon` | **Date**: 2026-11-11 | **Spec**: [spec.md](./spec.md)  
**Input**: Feature specification from `/specs/010-provision-local-mpd-daemon/spec.md`

## Summary

Document a local, loopback-only MPD daemon as a resilient systemd user service
that sends audio through the existing PipeWire session. The build-guide-only
change replaces obsolete Appendix B.1 setup instructions, explicitly leaves
the external Subsonic catalog untouched, and supplies real-hardware checks.
Separately, reorder the existing Home source metadata from Spotify, AirPlay,
Local to Spotify, Local, AirPlay, with tests written first and without changing
source availability, navigation, Hub arbitration, or transports.

## Technical Context

**Language/Version**: Markdown runbook; JavaScript ES modules on Node >=20 for the Home metadata change  
**Primary Dependencies**: Debian/Raspberry Pi OS `mpd`; existing PipeWire, `pipewire-pulse`, WirePlumber, systemd user manager; Preact, esbuild, Node test runner, Playwright  
**Storage**: Per-user MPD state, playlist, database, log, and PID files under `~/.local/share/mpd` and `~/.local/state/mpd`; no application datastore changes  
**Testing**: Node unit tests and Playwright source/production-asset tests with mocked I/O; documented real-Pi verification for service/audio behavior  
**Target Platform**: Countertop Raspberry Pi appliance on Raspberry Pi OS/Debian and Chromium kiosk  
**Project Type**: Existing FastAPI/Preact appliance plus an operator build guide  
**Performance Goals**: Exactly one MPD listener at `127.0.0.1:6600`; all source-card checks pass; generated client remains within frozen production budgets  
**Constraints**: No deployment scripts, no external Subsonic/catalog changes, no backend/Hub/transport changes, no exclusive ALSA; tests precede behavior changes and external I/O remains mocked  
**Scale/Scope**: One appliance/user session; one documented MPD service; one existing three-card Home source list

**Frontend Build Impact**: `backend/web/app.js` and `backend/web/app.css` are
the esbuild entry points, and `backend/web/dist/` is the only production-served
client asset root. Source maps remain excluded. The Home change must pass the
existing raw JavaScript <= 33,971 bytes, deterministic gzip JavaScript <=
12,455 bytes, raw CSS <= 15,622 bytes, and deterministic gzip CSS <= 4,135
bytes gates, plus Playwright against `dist/`.

## Constitution Check

*GATE: Passed before Phase 0 research and re-checked after Phase 1 design.*

- **Test-first and real-system boundary: PASS.** Write the Home ordering
  assertion first and observe its failure before reordering the metadata.
  Document, rather than automate, the MPD/PipeWire/reboot checks; no automated
  test may contact a Pi, MPD, catalog service, or audio device.
- **Pluggable sources and stable interfaces: PASS.** Restrict code changes to
  the static output order of `deriveHomeSources`; do not alter `Hub`,
  `/api/control/{cmd}`, source adapters, health shapes, capabilities, or
  navigation destinations.
- **Layering and security: PASS.** MPD binds only to `127.0.0.1:6600`. The
  guide keeps catalog credentials and topology outside its scope and directs
  audio through the existing user PipeWire session rather than direct hardware.
- **DRY/YAGNI: PASS.** Extend the authoritative inline build guide and its
  existing user-service pattern. Do not add a deployment directory, scripts,
  service templates, application configuration, or new tooling.
- **Production discipline: PASS.** Build only the established esbuild entry
  points into `backend/web/dist/` without maps. Run unit, source-browser, and
  generated-asset browser tests before `npm run verify:release` and record all
  four size measurements.

## Project Structure

### Documentation (this feature)

```text
specs/010-provision-local-mpd-daemon/
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   └── home-source-cards.md
├── quickstart.md
└── tasks.md
```

### Source Code (repository root)

```text
countertop_streamer_build_guide_option_b_soloist.md  # Operator provisioning runbook
backend/
├── app/                              # Deliberately unchanged application runtime
├── tests/                            # Deliberately unchanged Python tests
└── web/
    ├── helpers/playback-helpers.js   # Static Home source metadata ordering
    ├── tests/playback-helpers.test.js# Unit coverage for source ordering/behavior
    ├── tests/now-playing.spec.js     # Source and built-asset browser journey
    ├── tests/build-production.test.js# Generated-asset assertions
    ├── tests/verify-release.test.js  # Frozen raw/gzip size limits
    └── scripts/                      # Existing production build/release verification
```

**Structure Decision**: Keep the existing FastAPI/Preact layout. The MPD work
is solely an inline addition to the appliance runbook; the only application
change is the existing frontend helper and its regression coverage.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |

## Implementation Status

Phase 7 implemented the planned guide, helper, and regression-test changes.
Unit tests and generated-asset browser tests pass. Real-Pi acceptance remains
operator-owned, and the production size gate remains blocked because both the
feature build and a clean `HEAD` build produce the same outputs above the
frozen limits; see `quickstart.md` for exact evidence.
