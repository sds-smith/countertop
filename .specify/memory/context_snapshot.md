# Context Snapshot: Align AirPlay and Local Library (MPD) Volume to Spotify

**Status**: Phase 5 planning completed on 2026-11-23. The implementation
manifest is `specs/015-align-source-volume/plan.md`; its actionable roadmap is
`specs/015-align-source-volume/tasks.md`. The active feature remains
`specs/015-align-source-volume` in `.specify/feature.json` and
`.specify/memory/spec.md`.

## Source of truth for this snapshot

This file records conversational nuance and architectural findings from Phases
2 through 4 that are not fully represented in the feature specification.

## User's original request (verbatim intent)

"The intent is to increase airplay and mpv volume to match spotify volume."

Clarified during Discovery: "mpv" does not exist in this codebase — the
Local Library player is **MPD** (`backend/app/sources/mpd.py`). Treat "mpv"
as referring to MPD throughout this feature unless the user says otherwise.

## Architecture findings (load-bearing — do not re-derive from scratch)

Traced how volume is applied per source:

- **Spotify (`backend/app/sources/soloist.py`, `SoloistSource`)**: full
  `set_volume` capability; Soloist's own volume command maps onto the
  PipeWire sink/mixer volume per the build guide
  (`countertop_streamer_build_guide_option_b_soloist.md` section ~1.6/2.x),
  so Spotify's volume slider is effectively driving real output level. This
  path is NOT the one being changed — it's the reference/target loudness.
- **AirPlay (`backend/app/sources/airplay.py`, `AirPlaySource`)**: the app
  has **no `set_volume` capability at all** today — `AirPlaySource` never
  overrides `can.volume`, so it stays `False` (inherited from
  `empty_capabilities()` in `base.py`). Per the build guide (lines ~424-439),
  AirPlay volume is applied entirely in software by `shairport-sync` itself,
  driven by the AirPlay sender (the phone), via its `alsa { output_device =
  "default"; }` config routing through pipewire-alsa. There is no
  `shairport-sync.conf` committed anywhere in this repo as version-controlled
  config — it only exists as documentation inside the build guide markdown
  and lives on the Pi's filesystem at `/etc/shairport-sync.conf`.
- **Local Library (`backend/app/sources/mpd.py`, `MpdSource`)**: real MPD
  (Music Player Daemon) protocol, not mpv. `set_volume` sends MPD's `setvol`
  (0-100 int, validated by `_volume()`). Per the build guide (lines
  ~500-517), MPD is configured with `audio_output { type "pulse"; mixer_type
  "software"; }` — a separate software-attenuation stage on top of whatever
  gain the PipeWire/pulse sink itself applies. Like shairport-sync, `mpd.conf`
  is not committed as version-controlled config in this repo; only documented
  in the build guide markdown.
- Both AirPlay's shairport-sync config and MPD's mpd.conf are plain
  markdown-documented provisioning steps (Phase 0/1 per the constitution,
  "complete and out of scope for this repository's code" as application
  code) — but the build guide `.md` file itself IS tracked in this repo, so
  edits to its documented config values are an in-repo, versionable
  deliverable even though the live `/etc/shairport-sync.conf` and
  `~/.config/mpd/mpd.conf` files on the physical Pi are not.

## Locked Decisions (confirmed by user 2026-11-23)

1. **Symptom being fixed**: AirPlay and/or Local Library (MPD) playback is
   too quiet **even at maximum volume** compared to Spotify — not merely
   "quieter at the same %." This rules out a pure app-layer scaling/offset
   function as a full fix for MPD (its `setvol` already tops out at 100 with
   nowhere higher to request), and is moot for AirPlay since the app has no
   volume lever into it at all.
2. **AirPlay app-level volume control**: Explicitly **out of scope**. AirPlay
   remains fully sender-driven (the phone/iOS AirPlay volume control via
   shairport-sync), exactly as today. Do NOT add `set_volume`/`can.volume`
   support for `AirPlaySource`, DACP/remote-control volume, or any
   per-stream PipeWire volume hook for AirPlay as part of this feature.
3. **Fix location: system audio configuration, not application code.**
   - For AirPlay: raise `shairport-sync`'s own software-attenuation
     baseline/range through source-specific configuration only, so the full
     sender-driven volume range can approach Spotify's reference level.
   - For MPD: adjust only MPD-specific `audio_output`/mixer configuration so
     that `setvol 100` can approach Spotify's reference level, rather than
     attempting an app-layer volume-request scaling workaround in
     `backend/app/sources/mpd.py` or the hub.
   - Do not change shared PipeWire sink gain, DAC-mixer gain, or compensate by
     changing Spotify's gain path. If safe source-specific settings cannot
     meet parity, reject and roll back the calibration.
   - No change is planned to `backend/app/sources/soloist.py` or Spotify's
     volume path — it is the reference level other sources must be raised
     to match, not itself adjusted.
   - This repo's only version-controlled deliverable for the config change
     is updates to `countertop_streamer_build_guide_option_b_soloist.md`
     (the documented `shairport-sync.conf`/`mpd.conf` calibration and
     provisioning steps). The live config files on the physical Pi
     (`/etc/shairport-sync.conf`, `~/.config/mpd/mpd.conf`) are not
     committed anywhere and must be hand-applied/verified on hardware per
     the constitution's existing Phase 0/1 carve-out — this is consistent
     with how `010-provision-local-mpd-daemon` and the Phase 0/1 sections of
     the build guide were already handled as documentation-only, non-app-code
     changes.
4. **Verification approach: measured level parity, not pure ear-tuning.**
   - The acceptance metric is 30-second A-weighted equivalent sound level
     (LAeq) at the normal listening position. Spotify at maximum source volume
     is the unchanged reference; AirPlay and MPD at maximum must each be
     within an absolute difference of 3 dB.
   - PipeWire/ALSA readings (`wpctl get-volume @DEFAULT_AUDIO_SINK@`,
     `amixer`/`alsamixer -c BossDAC`) are supporting diagnostics only and do
     not establish loudness parity.
   - All measurements use the same recording, recording version, and exact
     30-second segment across Spotify, AirPlay, and MPD.
   - The operator has no dedicated sound meter. Use one phone running one
     A-weighted LAeq app for every measurement in a session, with unchanged
     app settings, placement, and orientation. This is a relative comparison;
     it does not claim calibrated absolute sound-pressure accuracy.
   - A final manual listening A/B pass remains required as the human
     acceptance step — this does not replace the constitution's existing
     requirement for manual hardware acceptance testing before a
     hardware/provisioning-facing change is considered deployed; it just
     means the starting calibration point is objective/measured rather than
     guessed.
   - Every calibration session must save a dated copy of a reusable
     calibration-record template included in the build guide.

## Phase 3 Specification Decision

Discovery was explicitly locked without a numeric parity threshold. Phase 3
therefore adopts the following documented default in FR-005:

- AirPlay and Local Library maximum output must each have a 30-second LAeq
  within 3 dB of Spotify at maximum source volume.
- Each source uses the same recording, recording version, and exact 30-second
  segment.
- Gain-control readings alone are not evidence of source loudness parity; the
  required record must include the acoustic comparison and a final listening
  A/B check.

The quality checklist at
`specs/015-align-source-volume/checklists/requirements.md` now passes in full.

## Phase 4 Clarification Record

Five questions were answered and integrated into the canonical specification:

1. Spotify at maximum source volume is the unchanged reference.
2. Parity uses 30-second LAeq with an absolute difference no greater than 3 dB.
3. Calibration may change only source-specific AirPlay and MPD gain settings;
   shared PipeWire, DAC, and Spotify gain remain unchanged.
4. Every source uses the same recording, recording version, and exact
   30-second segment.
5. Every session saves a dated copy of the build guide's reusable
   calibration-record template.

Clarification confidence is greater than 90%. Planning must verify which
documented source-specific `shairport-sync` and MPD settings can safely add the
required headroom. If neither source can meet parity without clipping,
dropouts, instability, or shared-gain changes, the documented result is
rejection and rollback rather than an unsafe workaround.

## Phase 5 Planning Record

Phase 5 generated the following artifacts:

- `plan.md`: documentation-only implementation boundary, constitution gates,
  and the no-application-code/no-shared-gain decision.
- `research.md`: the key technical constraint that Shairport Sync
  `volume_max_db` can only remove a negative source-local ceiling up to 0.0 dB,
  while MPD software volume at 100 cannot create additional headroom.
- `data-model.md` and `contracts/calibration-procedure.md`: operator-recorded
  measurement/acceptance/rollback contract, not an application data model/API.
- `quickstart.md`: existing mocked regression gates plus mandatory
  target-Pi/manual acoustic validation.
- `tasks.md`: user-story-ordered guide-edit, AirPlay, MPD, and safety/rollback
  work. It deliberately plans no source, hub, API, UI, PipeWire, DAC, or
  Spotify code/config changes.

The planned guide must never promise a gain boost that the source-local
software path cannot safely deliver. Absence of a safe source-local candidate
is an expected, valid **rejected and rolled-back** outcome, not a reason to
alter Spotify or shared PipeWire/DAC gain.

## Phase 6 Verification Record

**Result: GO — 96% confidence.**

The cold-eyes review checked `spec.md`, `plan.md`, `tasks.md`, the calibration
contract, and the constitution after task generation. It found no critical,
high, or unremediated medium-severity inconsistency:

- FR-001 through FR-012 and SC-001 through SC-005 are covered by the common
  measurement/record work (T004-T006), the independent AirPlay and MPD
  calibration paths (T007-T012), and the safety, regression, and final
  validation tasks (T013-T018).
- The tasks preserve the plan's documentation-only scope: no task changes an
  application adapter, API, UI, source capability, shared PipeWire sink, DAC
  mixer, or Spotify path.
- The user-story ordering is valid: the shared acceptance/rollback procedure
  precedes the independently testable AirPlay and MPD steps; target-Pi
  acoustic measurements remain serial to preserve their common reference.
- The task list explicitly treats an inability to reach parity through a safe
  source-local change as a rejected-and-rolled-back result, rather than
  silently broadening scope.
- The user refinements to T001, T006, and T013 close the scope-preamble,
  staged-review, substituted-reference-material, and inactive-AirPlay-sender
  details. No further remediation is required.

**Residual risk**: Acoustic parity and source-service stability can only be
accepted on the target Pi with the specified phone/app setup, reference
material, and dated calibration record. The existing mocked application gates
remain regression checks only; they cannot prove LAeq.

## Phase 7 Entry Gate

- New session: satisfied by the invoking session.
- `/speckit.implement` on GPT-5.6 Sol: satisfied by the invoking session.
- Phase 6 confidence: **satisfied** — this record persists a 96% GO result,
  exceeding the required 90% threshold.
- Implementation boundary: edit only
  `countertop_streamer_build_guide_option_b_soloist.md` while executing
  `specs/015-align-source-volume/tasks.md`; do not broaden into application
  code or shared audio gain changes.

## Phase 7 User Revision

The operator has no dedicated sound meter. The accepted procedure now uses one
phone and one A-weighted LAeq app for relative within-session comparison, with
unchanged app settings, placement, and orientation. A separate AirPlay sender
is required when the measurement phone cannot measure while sending. The
build guide also provides the exact editor commands, configuration snippets,
service restart commands, and verification commands for the only permitted
source-local changes: AirPlay `volume_max_db` up to `0.0` dB and MPD
`replaygain "off"`. This revision does not authorize shared gain or application
changes.
