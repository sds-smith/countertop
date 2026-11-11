# Context Snapshot: Local MPD Daemon Provisioning + Home Source Reorder

**Status**: Phase 6 cold-eye analysis complete and remediated. Confidence
95%. Ready for Phase 7 implementation in a new session running GPT-5.6 (Sol).

## Locked feature intent

Feature `010-provision-local-mpd-daemon` has two deliberately bounded
deliverables:

1. Extend `countertop_streamer_build_guide_option_b_soloist.md` with an inline,
   numbered local-MPD provisioning section. It installs MPD, disables and masks
   package `mpd.service`/`mpd.socket`, configures a per-user daemon at
   `127.0.0.1:6600`, routes audio through the existing PipeWire Pulse session,
   and creates an always-restarting systemd user service ordered after the
   PipeWire user services. It retains the existing linger model and contains
   clear real-hardware verification.
2. Reorder only `deriveHomeSources` in
   `backend/web/helpers/playback-helpers.js` from Spotify, AirPlay, Local to
   Spotify, Local, AirPlay. Existing labels, availability derivation,
   destinations, disabled AirPlay behavior, Hub arbitration, generic
   transports, and source capabilities remain unchanged.

## Grounded constraints

- `backend/app/config.py` already validates the default MPD endpoint as
  loopback-only `127.0.0.1:6600`; do not change backend configuration,
  `MpdSource`, Subsonic browsing/stream handoff, health reporting, Hub, or
  generic transport behavior.
- The external Subsonic-compatible catalog service, its credentials, and its
  topology remain external. No secrets, stream URLs, or deployment tooling are
  added to the repository.
- Existing build-guide sections 1.5-1.8 establish PipeWire, Soloist, and
  shairport-sync user-service conventions. Appendix B.1 must lose obsolete MPD
  setup steps and retain only deferred NAS/exclusive-ALSA guidance with a
  cross-reference to the new local-MPD section.
- Tests must be written first for the frontend behavior. All application tests
  use mocked I/O. MPD/PipeWire/reboot/source-switch verification is explicitly
  manual real-hardware acceptance evidence, not a live-service automated test.
- The production build uses only generated `backend/web/dist/` assets with no
  source maps. Limits are JavaScript 33,971 raw / 12,455 deterministic gzip
  bytes and CSS 15,622 raw / 4,135 deterministic gzip bytes; generated-asset
  Playwright verification is required.

## Phase 5 artifacts

- `plan.md`: architecture, constitution gates, concrete files, and explicit
  no-backend/no-deployment-tooling boundary.
- `research.md`: decisions for user-service topology, Pulse/PipeWire audio,
  package-unit exclusion, external catalog boundary, source ordering, and
  release verification.
- `data-model.md`: Local MPD daemon, MPD user-service, and ordered Home
  source-card invariants.
- `contracts/home-source-cards.md`: internal rendering contract requiring
  Spotify, Local, AirPlay with preserved source behavior.
- `quickstart.md`: mocked application release commands and real-Pi evidence
  required after implementation.
- `tasks.md`: 17 dependency-ordered tasks: documentation/provisioning (US1),
  frontend order (US2), physical safety verification (US3), and production
  release checks.

## Phase 6 analysis results (applied)

`speckit-analyze` ran read-only against `spec.md`/`plan.md`/`tasks.md` plus
`research.md`, `data-model.md`, `contracts/home-source-cards.md`,
`quickstart.md`, the constitution, and the live repo state (code already
matches the documents: `deriveHomeSources` is currently Spotify/AirPlay/Local
in `backend/web/helpers/playback-helpers.js`; `homeSourceList` in
`backend/web/views/home-view.js` consumes it directly with no second sort;
`verify-release.mjs` already encodes the 33,971/12,455/15,622/4,135 limits;
Appendix B.1 in the build guide still describes implementing `MpdSource`,
which is already shipped in `backend/app/sources/mpd.py`, confirming it is
obsolete as the spec states).

Zero CRITICAL or HIGH findings; no constitution violations; 100% FR/SC
coverage by tasks (14/14 requirements, one partial). Three MEDIUM/LOW findings
were remediated directly in `tasks.md` (no `plan.md` changes were needed —
its Summary/Constitution Check were already accurate at that level of detail):

- **E1 (coverage gap, FR-007)**: No task required the new guide section to
  state that the external Subsonic catalog's credentials/topology are
  unchanged. Fixed: T007 now explicitly includes that disclosure statement.
- **C1 (underspecification, T002)**: The existing
  `backend/web/tests/playback-helpers.test.js` assertions index the Local
  entry at `[2]` (today's order); after reordering, that index would silently
  refer to AirPlay instead. Fixed: T002 now explicitly calls for replacing
  those index-based assertions, not just adding a new block alongside them.
- **F1 (terminology drift, T007)**: Task text said "disable/mask" while
  `research.md`/`data-model.md` specify "stop, disable, and mask" both
  `mpd.service` and `mpd.socket`. Fixed: T007 wording now matches the
  documented decision exactly.

GO/NO-GO: **GO**, confidence 95%. Post-remediation `tasks.md` has 100%
traceable FR/SC coverage, no remaining ambiguity/duplication findings, and no
open constitution conflicts.
