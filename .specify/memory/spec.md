# Feature Specification: Align Source Volume

**Feature Directory**: `specs/015-align-source-volume`
**Created**: 2026-11-23
**Status**: Draft

## Core Intent

Raise the maximum audible output of AirPlay and the Local Library (MPD) to
match Spotify's unchanged reference level. This is a target-device audio
calibration and documentation feature, not an application volume-scaling
feature.

## Locked Scope

- Treat the request's “mpv” reference as MPD.
- Leave Spotify unchanged as the reference level.
- Keep AirPlay sender-driven; do not add app-level AirPlay volume controls.
- Preserve the Local Library's existing listener-facing volume range.
- Preserve application source selection, playback, metadata, browse, queue,
  and transport behavior.
- Document repeatable calibration, verification, safety checks, and rollback.

## Measurement Contract

- Spotify at maximum source volume defines the unchanged reference level.
- AirPlay and Local Library at maximum volume must each have a 30-second LAeq
  within 3 dB of Spotify at the normal listening position.
- Every comparison uses the same recording, recording version, and exact
  30-second segment.
- Calibration may change only source-specific AirPlay and Local Library gain;
  shared PipeWire sink, DAC-mixer, and Spotify gain remain unchanged.
- Each calibration session uses a dated copy of the build guide's reusable
  calibration-record template.
- This is a Phase 3 default because Discovery locked without an explicit
  threshold.

## Canonical Specification

The full user scenarios, functional requirements, success criteria, edge
cases, entities, and assumptions are in
`specs/015-align-source-volume/spec.md`.
