# Context Snapshot: Local MPD Daemon Provisioning + Home Source Reorder

**Status**: Phase 4 Investigation complete. Clarification reached greater than
90% confidence, and the specification is ready for Phase 5 planning in a new
session.

## Housekeeping performed this session

- Purged the prior `009-home-redesign-wake-fix` feature's active memory:
  deleted `.specify/memory/context_snapshot.md` (pre-existing version) and
  `.specify/feature.json`. That feature was already fully implemented and
  merged (git log shows a fast-forward pull bringing in its backend/frontend
  changes). This new feature is now the active spec-kit feature;
  `/speckit.specify` must create a fresh feature directory under `specs/` and
  a fresh `.specify/feature.json` pointer.
- Phase 1 anchor (constitution v1.1.0) was read and acknowledged for this
  feature before Discovery began.

## Feature intent (locked)

Two deliverables, explicitly confirmed by the user as a single coherent scope:

### A. Provision a local MPD daemon on the Countertop Pi (documentation, not application code)

**Grounding in existing code/docs (confirmed by direct reading, not assumption):**

- `backend/app/config.py` already defines `mpd_host`/`mpd_port` (default
  `127.0.0.1:6600`) with a `require_loopback_mpd` validator that rejects any
  non-loopback-resolving host, and `subsonic_url`/`subsonic_username`/
  `subsonic_password` as mandatory fields with a loopback-or-HTTPS validator.
  These exist today — this feature does not change `config.py`.
- `backend/app/sources/mpd.py` (`MpdSource`) is a fully implemented `Source`
  adapter (feature `008-mpd-navidrome-playback`, already merged) that connects
  to MPD via `python-mpd2`, polls status, and implements play/pause/next/prev/
  seek/volume. It already reports `available`/`health_status` correctly when
  MPD is unreachable. **No backend code changes are needed for this
  feature** — the client side is done; only the actual MPD *daemon* has never
  been provisioned on real hardware.
- `specs/008-mpd-navidrome-playback/spec.md`'s own Assumptions section states:
  "An MPD daemon and a Subsonic-compatible server are provisioned and operated
  outside this repository; this feature supplies clients, not service
  installation or audio hardware configuration." This feature closes exactly
  that gap for MPD (not for Subsonic — see below).
- `countertop_streamer_build_guide_option_b_soloist.md` is the existing,
  authoritative provisioning runbook for this appliance. It already documents,
  as inline bash/systemd-unit snippets (no checked-in scripts anywhere in the
  repo):
  - §1.5 Installing PipeWire as a **user** service with `loginctl
    enable-linger` (required because Raspberry Pi OS Lite has no default
    desktop session).
  - §1.6–1.7 Installing Soloist and running it as a **systemd user service**
    (`~/.config/systemd/user/soloist.service`) specifically because PipeWire
    only runs in the user session — a system-level service could not reach
    the user's PipeWire sink.
  - §1.8 Installing `shairport-sync` the same way, for the identical reason
    ("The packaged `shairport-sync` runs as a system service, but PipeWire
    runs in your user session. Run `shairport-sync` as a user service
    instead...").
  - §1.9 notes PipeWire already mixes Soloist and shairport-sync on the DAC
    with no "device busy" conflict, and that the Phase 2 backend (Hub)
    decides which source is active.
  - Appendix B.1 ("Adding the NAS (MPD) source") is explicitly deferred
    future work: `apt install mpd`, point it at a NAS mount, and a caution
    about PipeWire resampling vs. exclusive-ALSA bit-perfect tradeoffs. This
    feature executes and supersedes B.1 for the **local-Pi, not NAS-mount**
    case the user actually wants (the "NAS/local (deferred)" row in the
    guide's source table is the origin of this gap).
- `backend/app/sources/soloist.py` / `airplay.py` confirm the established
  pattern: adapters assume the underlying service is already running and
  healthy; they never attempt to start/install it. MPD provisioning follows
  the same application/infrastructure split.

**Explicit decisions, confirmed by the user in this session:**

1. **Artifact form — build-guide documentation only, no checked-in scripts.**
   Every existing audio-service provisioning step (PipeWire, Soloist,
   shairport-sync, even the Soloist auto-update script) is inline bash/
   systemd-unit content pasted via `nano` directly in
   `countertop_streamer_build_guide_option_b_soloist.md`. Nothing is checked
   into a `deploy/`/`ops/` tree anywhere in this repo. This feature MUST add a
   new numbered section to that same file, in that same style — not a new
   scripts directory. This was raised as a deliberate choice (not a default)
   because Principle IV (DRY/YAGNI) would be violated by introducing new
   deploy tooling with no existing precedent or stated need for a
   single-appliance repo.
2. **Subsonic server location — stays external.** This feature provisions
   only the MPD daemon on the Pi. The Subsonic-compatible catalog server
   (Navidrome or equivalent) continues to run wherever it already runs
   (LAN/NAS), per feature 008's existing assumption. No change to
   `SUBSONIC_URL`/credentials or their validation.
3. **Audio output path — shared PipeWire output, not exclusive ALSA.** MPD
   runs in the same user PipeWire session as Soloist and shairport-sync and
   accepts PipeWire's resampling, consistent with the constitution's stated
   default tradeoff. The Appendix B.1 caution about bit-perfect/exclusive-DAC
   handoff (pausing Spotify/AirPlay and waiting for the PipeWire sink to idle
   before MPD opens the hardware device directly) remains explicitly
   deferred/out of scope for this feature, exactly as before.
4. **Service type — systemd user service, not a system service.** MPD must
   run under `~/.config/systemd/user/` (with the existing `loginctl
   enable-linger`), matching Soloist and shairport-sync, for the identical
   reason documented in the build guide: PipeWire only runs in the user
   session, so a system-level `mpd.service` could not reach the already-
   running PipeWire sink. Any distro-packaged system-level `mpd.service`
   and/or `mpd.socket` enabled by `apt install mpd` MUST be explicitly
   disabled/masked in the new section to prevent a second MPD instance
   fighting over port 6600 or the audio device.

**Required content of the new build-guide section (not yet drafted — Phase 3
territory to turn into a formal spec with acceptance criteria; Phase 5 to turn
into the actual guide prose)**, per the user's original ask:

- Install MPD (`apt install mpd` or equivalent) without relying on its
  default system-service enablement; mask/disable the packaged system service
  unit so it cannot auto-start and compete with the user-service instance.
- Configure MPD to bind only to `127.0.0.1:6600` (loopback-only — this must
  match, not merely coincide with, the `require_loopback_mpd` validator
  already enforced by the backend).
- Configure MPD's audio output to target the existing PipeWire sink (ALSA/
  Pulse output plugin into the user PipeWire session), sharing the DAC with
  Soloist and shairport-sync.
- Install and enable the MPD user systemd unit (`~/.config/systemd/user/
  mpd.service` or equivalent), ordered/wanted relative to `pipewire.service`/
  `pipewire-pulse.service`/`wireplumber.service` the same way Soloist's unit
  is (`After=`/`Wants=`).
- State verification steps, matching the existing guide's `> **VERIFY:**`
  convention, covering all four of the user's explicit acceptance criteria:
  1. MPD starts automatically after a full device reboot (no manual
     intervention, no login required, consistent with the linger setup).
  2. The backend's existing health/status surfacing (already implemented by
     `MpdSource`/`available`/`health_status`) reports MPD reachable once the
     daemon is running — this is an observation of already-shipped backend
     behavior, not new backend work.
  3. The existing Subsonic stream-queue handoff (feature 008's "replace MPD's
     queue with an authenticated Subsonic stream URL and start playback")
     succeeds end-to-end against the real local MPD daemon and the existing
     external Subsonic server.
  4. Spotify (Soloist) and AirPlay (shairport-sync) playback and switching
     continue to work unmodified after MPD is added to the shared PipeWire
     graph — i.e., no "device busy" regression, matching §1.9's existing
     claim extended to three concurrent sources instead of two.
- This is Real-Hardware Verification per constitution Principle I: these are
  manual/scripted checks against the physical Pi, not a substitute for (and
  not expected to add any new) automated backend/frontend tests, since no
  application code changes are in scope for this half of the feature.

### B. Reorder Home view source cards (small, already-scoped frontend code change)

**Grounding in existing code (confirmed by direct reading):**

- `backend/web/helpers/playback-helpers.js`'s `deriveHomeSources(...)`
  currently returns source entries in the order `[spotify, airplay, local]`.
- `backend/web/tests/playback-helpers.test.js` asserts that exact array order
  and the individual `enabled` flags at specific indices (`[0]` spotify,
  `[2]` local today).
- `backend/web/views/home-view.js`'s `homeSourceList` renders whatever order
  `sources` arrives in — it has no independent ordering logic, so reordering
  is entirely a `deriveHomeSources` change.
- `specs/009-home-redesign-wake-fix/data-model.md`'s "Source Entry" section
  documents the three entries but does not hard-code an order in prose beyond
  the existing code's de facto order.

**Locked requirement**: Reorder to `[spotify, local, airplay]` — Local second,
AirPlay third, Spotify remains first. This was the user's literal, unambiguous
original request; no clarification was needed.

**Scope of the code change**:
- `backend/web/helpers/playback-helpers.js`: reorder the array literal in
  `deriveHomeSources`.
- `backend/web/tests/playback-helpers.test.js`: update the expected array
  order and any index-based assertions to match.
- Check `backend/web/tests/shared-view.test.js`'s `homeSourceList` test and
  any other fixture arrays that hard-code the current `[spotify, airplay,
  local]` order for index-based assertions that would silently pass/fail
  incorrectly after reordering.
- `specs/009-home-redesign-wake-fix/data-model.md` and
  `specs/009-home-redesign-wake-fix/contracts/home-recent.md`: update any
  prose/table that documents or implies the current order, for documentation
  accuracy (these are historical feature docs for an already-merged feature;
  only touch if they assert a specific display order as a requirement).
- This still follows Test-First Development (Principle I): update/add the
  failing test assertion for the new order before changing
  `deriveHomeSources`.
- No Hub arbitration, generic transport, or backend changes — this is a pure
  presentation-ordering change, consistent with Principle II (source-agnostic
  hub/UI) since it does not add source-identity branching, only reorders
  static display metadata that already existed per-source.

## Explicitly out of scope / unchanged

- No change to `backend/app/config.py`'s MPD/Subsonic field definitions or
  validators — they already match the target topology (loopback MPD, external
  Subsonic).
- No change to `backend/app/sources/mpd.py`, `backend/app/subsonic.py`,
  `backend/app/local_browse.py`, or any `/api/local/*` endpoint — the client
  side of local playback is already fully implemented and merged.
- No provisioning of a local Subsonic/Navidrome server on the Pi.
- No implementation of the Appendix B.1 exclusive-ALSA/bit-perfect handoff.
- No new checked-in deployment scripts, Ansible/shell-script tooling, or
  `deploy`/`ops` directory.
- No change to Hub arbitration logic, the generic `/api/control/{cmd}`
  endpoint, or any other Home-view content besides the three source-card
  positions (Now Playing summary, recent history, etc. from feature 009 are
  unaffected).
- No rewording of source labels ("Spotify"/"Local"/"AirPlay") or their
  availability/destination logic in `SOURCE_LABELS`/`deriveHomeSources` beyond
  array order.

## Key files referenced during Discovery (for Phase 3/5 re-indexing)

- `countertop_streamer_build_guide_option_b_soloist.md` — the target document
  for the new MPD provisioning section; read §1.5 (PipeWire user service),
  §1.6–1.7 (Soloist user service + updater), §1.8 (shairport-sync user
  service), §1.9 (shared PipeWire output), and Appendix B.1 (deferred MPD/NAS
  section this feature supersedes for the local-Pi case) before drafting.
- `backend/app/config.py` — `mpd_host`/`mpd_port`/`require_loopback_mpd`,
  `subsonic_url`/`require_safe_subsonic_url` (read-only reference; confirms
  the daemon topology this provisioning must match, no edits expected).
- `backend/app/sources/mpd.py` — `MpdSource` (read-only reference; confirms
  client-side health/availability reporting already exists).
- `specs/008-mpd-navidrome-playback/spec.md` — prior feature's Assumptions
  section, the origin of the "provisioned outside this repository" gap this
  feature closes for MPD only.
- `backend/web/helpers/playback-helpers.js` — `deriveHomeSources`, the single
  source of the Home source-card order to change.
- `backend/web/tests/playback-helpers.test.js` — order-dependent assertions
  to update alongside the reorder (test-first: update/add failing assertion
  first).
- `backend/web/tests/shared-view.test.js` — `homeSourceList` test fixtures
  that hard-code source order; check for index-based assertions that need
  updating.
- `backend/web/views/home-view.js` — `homeSourceList` (read-only reference;
  confirms no independent ordering logic exists here).
- `specs/009-home-redesign-wake-fix/data-model.md`,
  `specs/009-home-redesign-wake-fix/contracts/home-recent.md` — prior
  feature's documentation of the Source Entry shape; check for order-specific
  prose to keep accurate.

## Phase 3 Definition Output

- Active feature directory:
  `specs/010-provision-local-mpd-daemon`.
- Feature specification:
  `specs/010-provision-local-mpd-daemon/spec.md`.
- Quality checklist:
  `specs/010-provision-local-mpd-daemon/checklists/requirements.md`.
- Active feature pointer:
  `.specify/feature.json`.
- The specification contains no clarification markers. It records the two
  locked deliverables, existing production asset size limits, all confirmed
  scope exclusions, and manual hardware acceptance requirements.

## Phase 4 Investigation Output

- Clarification confidence: greater than 90%.
- Appendix B.1 must replace its obsolete MPD setup steps with a cross-reference
  to the new provisioning section while retaining only deferred NAS and
  exclusive-ALSA guidance.
- The MPD user service must run as the existing appliance user that owns the
  PipeWire, Soloist, shairport-sync, and Countertop user services.
- The MPD user service must use the established always-restart policy with a
  short restart delay.
- No further high-impact specification ambiguities remain. Audio-plugin and
  exact unit-file syntax are planning decisions constrained by the specified
  shared PipeWire topology and existing build-guide conventions.

## Next Phase

Phase 5 (`/speckit.plan`, followed by `/speckit.tasks`) requires a **new
session** with GPT-5.6 (Terra). Bootstrap from this snapshot, the constitution,
and `specs/010-provision-local-mpd-daemon/spec.md`.
