# Tasks: Align AirPlay and Local Library (MPD) Volume to Spotify

**Input**: Design documents from `/specs/015-align-source-volume/`
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/calibration-procedure.md`, and `quickstart.md`

**Tests**: This is a documentation-only target-device calibration. Run the
existing mocked application gates after the build-guide edit; perform the
required physical-hardware procedure and save a dated calibration record.
Do not add a mocked test that claims to measure acoustic LAeq, and do not add
application code to make a documentation procedure testable.

**Organization**: Tasks are grouped by user story so each calibration outcome
remains independently verifiable.

## Phase 1: Setup

**Purpose**: Establish the unchanged application/audio baseline and safe
operator inputs before altering the build-guide procedure.

- [X] T001 Add a "Scope and Constraints" preamble section to `countertop_streamer_build_guide_option_b_soloist.md` recording the unchanged application scope and source-local-only constraints from `specs/015-align-source-volume/plan.md`, to be verified by T006 and T017
- [ ] T002 [P] Capture dated backups and service/status baselines for `/etc/shairport-sync.conf`, `~/.config/mpd/mpd.conf`, `wpctl`, and `systemctl --user`
- [X] T003 [P] Run the existing mocked regression gates in `backend/Makefile` and `backend/web/package.json` before target-Pi calibration

---

## Phase 2: Foundational

**Purpose**: Make the repeatable measurement, acceptance, rollback, and
recording boundaries explicit before either source is calibrated.

**CRITICAL**: Do not accept either source until this phase is complete.

- [X] T004 Add the shared Spotify-reference, same-recording/segment, 30-second LAeq, <=3 dB, rejection, and rollback procedure to `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T005 Add the reusable dated calibration-record template and required source-switch/service observations to `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T006 Review the Phase 1-2 scope preamble, shared reference/comparison procedure, and record template drafted so far against `specs/015-align-source-volume/contracts/calibration-procedure.md` and reject any step that changes Spotify, the shared PipeWire sink, or the DAC mixer; this is an early-stage check on foundational content only — the full-document compliance review happens at T017 once the AirPlay and MPD sections exist

**Checkpoint**: The reference, record, acceptance, and rollback contract is
ready; source-specific work can proceed without redefining shared behavior.

---

## Phase 3: User Story 1 - Calibrate AirPlay Peak Volume (Priority: P1) MVP

**Goal**: AirPlay at sender maximum approaches the unchanged Spotify reference
without a Countertop AirPlay volume control or a shared-path gain change.

**Independent Test**: With the same recording/version and exact 30-second
segment, measure AirPlay at sender maximum and Spotify at maximum; accept only
when the absolute LAeq difference is <=3 dB and the sender remains the sole
listener-facing AirPlay volume control.

- [X] T007 [US1] Add AirPlay-specific inspection, source-local ceiling candidate, restart, measurement, rejection, and restore steps to `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T008 [US1] Verify the AirPlay procedure preserves sender-driven volume, metadata-pipe ownership, and current `shairport-sync` service behavior in `countertop_streamer_build_guide_option_b_soloist.md`
- [ ] T009 [US1] Execute and record the AirPlay calibration or documented rejection using the template in `countertop_streamer_build_guide_option_b_soloist.md`

**Checkpoint**: AirPlay is accepted only with measured parity and stable
source switching, or its original configuration is restored and rejection is
recorded.

---

## Phase 4: User Story 2 - Calibrate Local Library Peak Volume (Priority: P1)

**Goal**: MPD at volume 100 approaches the unchanged Spotify reference while
the existing listener-facing 0--100 MPD control remains intact.

**Independent Test**: With the same recording/version and exact 30-second
segment, measure MPD at volume 100 and Spotify at maximum; accept only when
the absolute LAeq difference is <=3 dB and the existing MPD range still works.

- [X] T010 [US2] Add MPD output/ReplayGain inspection, source-local candidate, restart, measurement, rejection, and restore steps to `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T011 [US2] Verify the MPD procedure preserves `mixer_type "software"`, MPD loopback binding, and the existing 0--100 listener-facing range in `countertop_streamer_build_guide_option_b_soloist.md`
- [ ] T012 [US2] Execute and record the Local Library calibration or documented rejection using the template in `countertop_streamer_build_guide_option_b_soloist.md`

**Checkpoint**: Local Library is accepted only with measured parity and stable
source switching, or its original configuration is restored and rejection is
recorded.

---

## Phase 5: User Story 3 - Verify Safe, Repeatable Calibration (Priority: P2)

**Goal**: The operator can reproduce acceptance or rollback without changing
application behavior or relying on guessed loudness.

**Independent Test**: Follow the guide from backup through measurement,
source-switch checks, dated record, and rollback drill on the target Pi.

- [X] T013 [US3] Add clipping, dropout, service-instability, missing-reference-material (including restarting all three source measurements, Spotify included, when the recording or segment is substituted), no-active-or-max-volume AirPlay sender (defer the parity decision rather than infer it from idle telemetry), and baseline-mismatch rejection paths to `countertop_streamer_build_guide_option_b_soloist.md`
- [ ] T014 [US3] Perform the documented Spotify/AirPlay/Local source-switch, playback, metadata, browsing, queueing, and transport regression checks from `countertop_streamer_build_guide_option_b_soloist.md`
- [ ] T015 [US3] Perform and record a source-configuration rollback drill without changing Spotify, PipeWire sink, or DAC mixer settings in `countertop_streamer_build_guide_option_b_soloist.md`

**Checkpoint**: Each accepted calibration has a complete dated record; every
rejected or unsafe candidate has a verified source-local rollback.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Verify the guide and unchanged codebase before declaring the
documentation procedure ready for physical deployment.

- [X] T016 [P] Re-run the existing mocked regression gates in `backend/Makefile` and `backend/web/package.json` after the build-guide edit
- [X] T017 Review the final diff against `specs/015-align-source-volume/plan.md` and confirm only `countertop_streamer_build_guide_option_b_soloist.md` changes at implementation time
- [X] T018 Validate all Quickstart steps and retained constraints in `specs/015-align-source-volume/quickstart.md`

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies; capture the known-good state first.
- **Foundational (Phase 2)**: Depends on setup; blocks all calibrations.
- **User Story 1 (Phase 3)**: Depends on the foundational procedure only.
- **User Story 2 (Phase 4)**: Depends on the foundational procedure only and
  is independent of AirPlay acceptance.
- **User Story 3 (Phase 5)**: Depends on the desired source calibration
  outcomes being recorded.
- **Polish (Phase 6)**: Depends on all desired hardware work and guide edits.

### User Story Dependencies

- **US1 (P1)**: Starts after Phase 2; no dependency on US2.
- **US2 (P1)**: Starts after Phase 2; no dependency on US1.
- **US3 (P2)**: Uses the common procedure and recorded outcomes from US1/US2.

### Parallel Opportunities

- T002 and T003 can run in parallel because one captures appliance state and
  the other runs existing development-machine checks.
- US1 and US2 can be authored independently, but target-Pi measurements should
  run one source at a time to preserve a controlled acoustic comparison.
- T016 can run alongside final documentation review; it does not require
  hardware access.

## Parallel Example: Setup

```text
Task: "Capture source-config/service baseline in /etc/shairport-sync.conf and ~/.config/mpd/mpd.conf"
Task: "Run existing mocked regression gates in backend/Makefile and backend/web/package.json"
```

## Implementation Strategy

### MVP First (User Story 1)

1. Complete baseline and shared procedure work.
2. Document, measure, and accept or roll back AirPlay.
3. Stop and verify the dated AirPlay record before touching MPD.

### Incremental Delivery

1. Deliver the common procedure and record template.
2. Add AirPlay calibration and validate it independently.
3. Add MPD calibration and validate it independently.
4. Run the full safety/source-switch/rollback pass.

### Parallel Team Strategy

One author can draft the AirPlay and MPD guide subsections in parallel. A
single operator must perform acoustic measurements serially on the same
appliance and use the same reference material, phone, LAeq app, app settings,
placement, and orientation.
