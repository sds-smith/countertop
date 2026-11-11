# Tasks: Provision Local MPD Daemon

**Input**: Design documents from `/specs/010-provision-local-mpd-daemon/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`,
`contracts/home-source-cards.md`, and `quickstart.md`

**Tests**: Required for the Home behavior and production build change. Write
each assertion first and observe it fail before changing the source helper.
External service and browser I/O remains mocked. MPD provisioning is
documentation plus a clearly labeled real-hardware verification procedure; no
automated test contacts a Pi, MPD, PipeWire, or Subsonic service.

## Phase 1: Setup

**Purpose**: Establish the exact existing guide and test seams without changing
runtime behavior.

- [X] T001 [P] Capture the existing user-service conventions, PipeWire prerequisites, and Appendix B.1 replacement boundary in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T002 [P] Add an explicit Spotify, Local, AirPlay sequence assertion with representative available and unavailable states in `backend/web/tests/playback-helpers.test.js`, replacing the existing Spotify/AirPlay/Local `deepEqual` block and its index-based `enabled` assertions (currently indices `[0]` and `[2]`) so no assertion still encodes the old order
- [X] T003 [P] Add mocked source-asset Home-card ordering and preserved navigation/disabled-AirPlay browser coverage in `backend/web/tests/now-playing.spec.js`

---

## Phase 2: Foundational

**Purpose**: Define the operator-verifiable contract and preserve the existing
generated-production release gate before either user story is delivered.

**Checkpoint**: The manual operational evidence and the mocked production test
path are defined before the MPD guide or source ordering changes.

- [X] T004 Document the three-reboot, loopback-listener, backend-availability, Local stream-queue, and shared-audio evidence to collect in `specs/010-provision-local-mpd-daemon/quickstart.md`
- [X] T005 [P] Extend the generated-asset Home workflow assertion to include the ordered source-card contract in `backend/web/tests/build-production.test.js`
- [X] T006 [P] Retain the frozen raw/gzip budget assertion for the reordered Home interface in `backend/web/tests/verify-release.test.js`

---

## Phase 3: User Story 1 - Run Local Music Playback Reliably (Priority: P1) MVP

**Goal**: An appliance operator can provision one local MPD daemon that starts
unattended, listens only on loopback, and shares the PipeWire output.

**Independent Test**: Follow the new guide on a representative Pi, reboot
without logging in, confirm one `127.0.0.1:6600` listener and healthy Local
source, then play one externally cataloged Local track.

- [X] T007 [US1] Add a numbered local-MPD section with inline package installation, package-unit stop/disable/mask (`mpd.service` and `mpd.socket`), per-user MPD paths, loopback listener, PipeWire Pulse output configuration, and an explicit statement that the external Subsonic-compatible catalog service's credentials and topology are unchanged by this feature, in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T008 [US1] Add the inline `~/.config/systemd/user/mpd.service` definition with PipeWire/PipeWire Pulse/WirePlumber ordering, linger-compatible enablement, `Restart=always`, and short restart delay in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T009 [US1] Add clearly labeled real-hardware verification for reboot startup, exactly-one daemon, loopback-only port, existing Local health, and existing Subsonic stream-queue playback in `countertop_streamer_build_guide_option_b_soloist.md`

**Checkpoint**: Local MPD provisioning is fully documented and independently
verifiable without application-code changes.

---

## Phase 4: User Story 2 - Find Local Music Prominently (Priority: P2)

**Goal**: Home displays Spotify, Local, AirPlay while retaining every existing
source-card field, availability state, destination, and disabled behavior.

**Independent Test**: In mocked Home source and generated-asset journeys,
observe the exact order for representative healthy and unavailable source
states; select enabled Spotify/Local entries and confirm AirPlay remains
playback-only.

- [X] T010 [US2] Reorder only the `deriveHomeSources` array to Spotify, Local, AirPlay without changing entry properties in `backend/web/helpers/playback-helpers.js`
- [X] T011 [US2] Confirm `homeSourceList` consumes the helper sequence directly and does not introduce a second sort or selection behavior in `backend/web/views/home-view.js`

**Checkpoint**: Home order is correct, Local remains conditionally navigable,
and no source arbitration or transport behavior has changed.

---

## Phase 5: User Story 3 - Verify the Appliance Change Safely (Priority: P3)

**Goal**: An appliance operator can distinguish mocked application checks from
physical verification and confirm the three-source audio topology safely.

**Independent Test**: Review the guide and quickstart, then perform the
documented Pi checks to prove loopback-only reachability, user-service recovery,
Local playback, and Spotify/AirPlay switching without a device-busy failure.

- [X] T012 [US3] Replace Appendix B.1 obsolete MPD/NAS setup steps with a cross-reference to the new local-MPD section while retaining only deferred NAS and exclusive-ALSA guidance in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T013 [US3] Add PipeWire status, MPD journal, package-unit conflict, Spotify/AirPlay switching, and external-catalog-boundary diagnostics to the new guide verification procedure in `countertop_streamer_build_guide_option_b_soloist.md`
- [X] T014 [US3] Execute and record the real-Pi reboot and three-source acceptance evidence, including any bounded diagnostic results, in `specs/010-provision-local-mpd-daemon/quickstart.md`

**Checkpoint**: The appliance topology has real-hardware evidence without
introducing a network-facing MPD listener or live-service automated coverage.

---

## Phase 6: Polish and Cross-Cutting Verification

**Purpose**: Run the complete mocked release gate, inspect the guide for scope
boundaries, and reconcile plan artifacts with implementation evidence.

- [X] T015 [P] Run the Home helper/unit and source-browser suites, then record results in `specs/010-provision-local-mpd-daemon/quickstart.md`
- [ ] T016 Run `npm run verify:release`, record JavaScript/CSS raw and deterministic-gzip measurements, and confirm built-asset source-card ordering in `specs/010-provision-local-mpd-daemon/quickstart.md`
- [X] T017 Review `countertop_streamer_build_guide_option_b_soloist.md` for no checked-in deployment tooling, no Subsonic credentials/topology changes, no application behavior changes, and preserved deferred NAS/exclusive-ALSA guidance

---

## Dependencies and Execution Order

### Phase Dependencies

- Phase 1 has no dependencies.
- Phase 2 depends on Phase 1 and establishes the test/evidence contract.
- US1 depends on the operator evidence defined in Phase 2.
- US2 depends on T002/T003 passing first and is otherwise independent of US1.
- US3 depends on the documentation produced for US1 and finishes with physical
  evidence; it does not alter the application implementation.
- Phase 6 follows the desired user stories and collects release evidence.

### User Story Dependencies

- **US1 (P1)**: Starts after Phase 2; makes the local daemon operable.
- **US2 (P2)**: Starts after T002/T003; has no dependency on MPD provisioning.
- **US3 (P3)**: Depends on US1 documentation; can begin review in parallel but
  physical verification needs the provisioned Pi.

### Parallel Opportunities

- T001-T003 modify independent documentation/test files and can run in
  parallel.
- T005 and T006 can run in parallel after the Phase 1 test seams exist.
- After Phase 2, US1 guide work and US2 helper work can proceed in parallel.
- T015 can run while an operator performs T014 on the Pi.

## Parallel Example: User Story 2

```text
Task: "Add Home-card source-order browser coverage in backend/web/tests/now-playing.spec.js"
Task: "Add helper source-order coverage in backend/web/tests/playback-helpers.test.js"
```

## Implementation Strategy

### MVP First

1. Complete the Phase 1/2 test and evidence foundation.
2. Complete US1: a safe, runbook-only MPD user-service procedure.
3. Perform the one-MPD, loopback, and Local playback acceptance check.

### Incremental Delivery

1. Ship the documented local MPD topology and manual verification procedure.
2. Add the tested Home source-card reorder without changing source behavior.
3. Replace obsolete Appendix B.1 setup guidance and record three-source Pi
   evidence.
4. Run source and generated-asset verification, keeping production output
   within the frozen release budget.

## Format Validation

All 17 tasks use the required checkbox, sequential ID, optional `[P]`, story
labels for user-story phases, and exact repository file paths.
