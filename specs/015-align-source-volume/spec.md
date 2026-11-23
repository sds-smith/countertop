# Feature Specification: Align Source Volume

**Feature Branch**: `015-align-source-volume`
**Created**: 2026-11-23
**Status**: Draft
**Input**: User description: "Increase AirPlay and Local Library (MPD) volume to match Spotify volume."

## Clarifications

### Session 2026-11-23

- Q: Which Spotify source-volume setting defines the calibration reference? → A: Spotify at maximum source volume.
- Q: Which acoustic measurement statistic defines source-volume parity? → A: 30-second A-weighted equivalent level (LAeq).
- Q: May calibration change shared output gain or compensate Spotify? → A: No; use source-specific gain only.
- Q: What reference material must be used across sources? → A: The same recording and exact 30-second segment.
- Q: How must each calibration session be recorded? → A: Save a dated copy of the build guide's calibration-record template.
- Q: What measurement tool is available without a dedicated sound meter? → A: Use one phone and one A-weighted LAeq app for every relative measurement in the session.
- Q: How should source-local volume changes be applied? → A: The guide must show the exact configuration editor, setting, restart, and verification commands for AirPlay and MPD.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Calibrate AirPlay Peak Volume (Priority: P1)

As a listener using AirPlay, I can raise my sending device to its maximum
volume and hear maximum-volume output comparable to Spotify, without changing
Spotify's reference level.

**Why this priority**: AirPlay is currently too quiet at its maximum setting,
which prevents it from being a practical alternative to Spotify.

**Independent Test**: Play the same recording and exact 30-second segment
through AirPlay and Spotify with both at their maximum source volumes, measure
their output using the documented procedure, and confirm AirPlay meets the
approved parity tolerance.

**Acceptance Scenarios**:

1. **Given** Spotify establishes the reference LAeq, **When** an AirPlay sender
   is at maximum volume, **Then** AirPlay's LAeq is within the approved parity
   tolerance of that reference.
2. **Given** an AirPlay sender controls its own volume, **When** the source is
   calibrated, **Then** the sender remains the only listener-facing AirPlay
   volume control.
3. **Given** a calibrated AirPlay source, **When** it switches to or from
   Spotify, **Then** source selection and playback continue to work normally.

---

### User Story 2 - Calibrate Local Library Peak Volume (Priority: P1)

As a listener using the Local Library, I can set its volume to maximum and
hear maximum-volume output comparable to Spotify while retaining the existing
Local Library controls.

**Why this priority**: The Local Library needs equivalent usable headroom at
its maximum setting; changing its on-screen percentage mapping cannot provide
headroom beyond maximum volume.

**Independent Test**: Play the same recording and exact 30-second segment
through the Local Library and Spotify with both at their maximum source
volumes, measure their output using the documented procedure, and confirm
Local Library meets the approved parity tolerance.

**Acceptance Scenarios**:

1. **Given** Spotify establishes the reference LAeq, **When** Local Library
   volume is at maximum, **Then** Local Library's LAeq is within the approved
   parity tolerance of that reference.
2. **Given** a listener uses the existing Local Library volume control,
   **When** calibration is applied, **Then** the control's existing range and
   behavior remain unchanged.
3. **Given** a calibrated Local Library source, **When** it switches to or
   from Spotify or AirPlay, **Then** source selection and playback continue to
   work normally.

---

### User Story 3 - Verify Safe, Repeatable Calibration (Priority: P2)

As the appliance operator, I can apply, verify, and reverse the calibration
through documented steps without changing application behavior or introducing
uncontrolled audio distortion.

**Why this priority**: Gain changes affect physical audio output and must be
repeatable, safe to validate, and reversible on the target device.

**Independent Test**: Follow the documented procedure on the target device,
record the required measurements, complete the source-switch checks, and
follow the documented rollback steps.

**Acceptance Scenarios**:

1. **Given** the documented calibration procedure, **When** an operator
   follows it, **Then** it identifies the Spotify reference, the required
   AirPlay and Local Library measurements, the parity decision, and the
   rollback procedure.
2. **Given** calibrated output at the approved operating level, **When**
   the same recording and segment plays through each source, **Then** no
   persistent clipping, dropouts, or source failures are observed.
3. **Given** the calibration needs to be removed, **When** an operator follows
   the rollback procedure, **Then** the prior source-volume configuration is
   restored without changing Spotify's reference behavior.

### Edge Cases

- AirPlay has no active sender or cannot reach maximum sender volume during a
  calibration session; the procedure must defer the parity decision rather
  than infer it from idle telemetry.
- The phone running the LAeq app cannot measure while also acting as the
  AirPlay sender; use a separate AirPlay sender or defer the AirPlay
  measurement.
- Local Library playback cannot produce the selected reference recording; the
  procedure must select a different recording available through all three
  sources and restart all measurements with the same 30-second segment.
- A gain change introduces audible distortion, clipping, dropouts, or service
  instability; it must be reverted and not accepted as a calibration.
- A source cannot reach parity through safe source-specific gain alone; the
  calibration must be rejected rather than changing shared PipeWire sink,
  DAC-mixer, or Spotify gain.
- The target device configuration differs from the documented baseline; the
  operator must reconcile that difference before applying calibration.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The deployment documentation MUST define Spotify as the
  unchanged reference source at maximum source volume for peak-volume
  comparison.
- **FR-002**: The deployment documentation MUST provide an AirPlay calibration
  procedure that raises its maximum sender-controlled output to the approved
  parity tolerance without adding an application-controlled AirPlay volume
  control.
- **FR-003**: The deployment documentation MUST provide a Local Library
  calibration procedure that raises its maximum output to the approved parity
  tolerance while preserving its existing listener-facing volume-control
  range.
- **FR-004**: The calibration procedure MUST specify a repeatable comparison
  method, required observations, an acceptance decision, and rollback steps
  for both AirPlay and Local Library.
- **FR-005**: The absolute difference between each calibrated source at maximum
  volume and Spotify at its reference level MUST be no more than 3 dB in
  30-second A-weighted equivalent sound level (LAeq) at the normal listening
  position, using the same phone, LAeq app, app settings, placement,
  orientation, and 30-second reference-material segment. Absolute meter
  calibration is not required because acceptance uses only the within-session
  relative difference.
- **FR-006**: The calibration MUST not lower or otherwise change Spotify's
  reference volume behavior.
- **FR-007**: The calibration MUST preserve existing source selection,
  playback, metadata, browsing, queueing, and application transport behavior.
- **FR-008**: The calibration MUST be rejected and rolled back if it causes
  persistent clipping, dropouts, or source-service instability under the
  documented comparison procedure.
- **FR-009**: Calibration MUST use only source-specific AirPlay and Local
  Library gain settings; it MUST NOT change shared PipeWire sink gain, DAC
  mixer gain, or compensate by changing Spotify's gain path.
- **FR-010**: Each source comparison MUST use the same recording, recording
  version, and exact 30-second segment; the calibration record MUST identify
  the recording and segment timestamps.
- **FR-011**: The build guide MUST provide a reusable calibration-record
  template, and the procedure MUST require the operator to save a dated copy
  for every calibration session.
- **FR-012**: The deployment documentation MUST provide copyable commands and
  exact configuration snippets for inspecting, editing, restarting, and
  verifying each permitted AirPlay and MPD source-local volume adjustment.

### Key Entities *(include if feature involves data)*

- **Reference level**: The 30-second A-weighted equivalent sound level (LAeq)
  produced by Spotify at maximum source volume using the selected
  reference-material segment.
- **Parity tolerance**: The maximum permitted measured difference between a
  calibrated AirPlay or Local Library LAeq and the reference level.
- **Calibration record**: The operator's recorded source, source-volume
  setting, recording and version, segment timestamps, measurements, acceptance
  decision, and any rollback result, saved as a dated copy of the build guide's
  reusable template.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: AirPlay at maximum sender volume has a 30-second LAeq within
  3 dB of Spotify's reference level.
- **SC-002**: Local Library at maximum volume has a 30-second LAeq within 3 dB
  of Spotify's reference level.
- **SC-003**: 100% of documented source-switch verification checks complete
  without a source failure after calibration.
- **SC-004**: The calibration record contains the reference measurement,
  AirPlay measurement, Local Library measurement, recording and version,
  30-second segment timestamps, phone/app measurement setup, parity decision,
  and rollback result for each calibration session.
- **SC-005**: No accepted calibration session records persistent clipping,
  dropouts, or source-service instability during the documented comparison
  procedure.

## Assumptions

- The Local Library player referenced by the request is MPD, not mpv.
- This feature changes target-device provisioning guidance and target-device
  configuration only; it does not add or alter application-level source,
  transport, or UI behavior.
- AirPlay remains sender-driven: a phone or other sender controls AirPlay
  volume, and the appliance does not expose a separate AirPlay volume control.
- The target device has a safe way to play the same recording and segment
  through all three sources and record the selected output measurement.
- The operator has a phone that can run an A-weighted LAeq app. The phone
  measurement is used only for relative comparison within one unchanged
  session, not as a calibrated absolute sound-pressure-level claim.
- The 3 dB A-weighted tolerance is a practical default for a hardware
  calibration where a more exact target was not supplied during Discovery.
