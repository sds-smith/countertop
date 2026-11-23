# Context Snapshot: Fix Playback UI/Metadata Accuracy Bugs

**Status**: Phase 5 planning and task generation completed on 2026-11-23. The
current clarified specification is `.specify/memory/spec.md`, synchronized
with the active feature copy at `specs/016-fix-playback-accuracy/spec.md`.
The Phase 6 validation handoff is now required before implementation.

## Source of truth for this snapshot

This file records conversational nuance and architectural findings from Phases
2 through 4. The next session must read this file and the clarified feature
specification before producing planning artifacts.

## User's original request (verbatim intent)

Fix four reported bugs:
1. Dirty Spotify "Now Playing" and "Recently Played" — both may display
   Spotify tracks played on a different device; they should display only
   tracks actually played on Countertop.
2. Volume pointer and slider fill do not match.
3. Elapsed time is not accurate. Returns to 0 on volume adjustment;
   pause/play seems to correct it.
4. Artwork not changing on AirPlay when song changes.

## Architecture findings (load-bearing — do not re-derive from scratch)

### Bug 1 — Dirty Now Playing / Recently Played

- `backend/app/sources/soloist.py` (`SoloistSource.handle_event`) parses
  `playback_state`, `track_changed`, `playback_changed`, `position_sync`, and
  `volume_changed` events from the Soloist WebSocket, but **never reads or
  acts on the `is_active` field** that Soloist's `playback_state` (and a
  separate `device_changed`) events carry per the official Soloist WebSocket
  API reference (`developer.spotify.com/documentation/soloist/reference`).
- Per that API and corroborating real-world integrator reports (Volumio's
  Soloist Connect plugin, `foonerd/alsa_soloist_connect`), Soloist's
  WebSocket broadcasts **account/session-wide** Spotify Connect state to
  every paired device, not just the one actually producing audio. A device
  only knows it is the one actually playing when `is_active: true` is
  present. Treating any `status: "playing"` as "Countertop is playing" is
  the root cause: Countertop can show a track that's actually playing on the
  user's phone or another Connect device.
- `is_active` is reported as being **omitted on some events**, not just set
  to `false`. Other integrators that treated a missing `is_active` as
  `false` suffered a play/pause loop (Volumio Soloist Connect plugin notes:
  "is_active is only trusted when the event actually carries it... treating
  a missing field as false used to end the session and cause a play/pause
  loop").
- `backend/app/recent_history.py` (`RecentHistory.observe`) is called from
  `backend/app/main.py`'s `observe_update` for every hub state update,
  including ones sourced from `SoloistSource`, and currently has no
  awareness of `is_active` either — so Recently Played inherits the same
  contamination.
- Separately, `backend/app/browse.py` (`Browse.recent`) populates part of
  `GET /api/home/recent` via Spotify's Web API `current_user_recently_played`
  (`backend/app/main.py` route `/api/spotify/recent`, merged into
  `/api/home/recent`). This endpoint is **account-wide** with no per-item
  device field, so it cannot be filtered after the fact — it is a second,
  independent contamination source for Recently Played specifically.
- There is no other Spotify Web API "currently playing" call anywhere in the
  frontend or backend (confirmed via search of `browse.py`, `main.py`, and
  all `web/views/*`). The live Now Playing tile (`homePlaybackSummary` in
  `web/views/home-view.js`, `nowPlayingView` in
  `web/views/now-playing-view.js`) is driven entirely by the hub's broadcast
  `playback` state over the `/ws` WebSocket, which in turn is driven by
  `Hub.update()` in `backend/app/hub.py` receiving `NowPlaying` objects from
  the source adapters. So fixing Now Playing for bug 1 is purely a
  `SoloistSource`/hub-arbitration change; fixing Recently Played needs that
  plus addressing (or dropping) the Web API `recent()` provider path.

### Locked decisions for Bug 1

- Gate **both** the live Now Playing tile (via what `SoloistSource` publishes
  into the hub) and `RecentHistory.observe()` on Soloist's `is_active` signal
  — same gate for both, not divergent logic.
- When Spotify is the hub's current `active_source` and `is_active` becomes
  `false`: Spotify should present as "nothing playing" (falls back to idle
  for the Spotify slot). This does not override AirPlay or Local if one of
  those is already the hub's active source — the existing
  `Hub.update()`/`active_source` arbitration between sources is unaffected;
  this is specifically about what `SoloistSource` itself reports when it is
  not actually the active Connect device.
- When `is_active` is **missing/omitted** from an event: do not treat it as
  a transition. Preserve Countertop's current believed active/inactive
  status for Spotify until an event explicitly carries `is_active` again.
  Do not default missing-to-false (this reproduces the known play/pause-loop
  failure mode from other integrators) and do not default missing-to-true
  from a cold/unknown state either — "preserve current belief" is the rule.
- User confirmed: it is acceptable that the Recently Played list built from
  `RecentHistory` (in-memory, Soloist-observed, currently capacity 30)
  becomes the right way to show "played on Countertop" history, accepting
  that it resets on backend restart and only has the configured retention —
  traded off against correctness (no cross-device contamination). The
  Discovery conversation did not finalize whether the Spotify Web API
  `recent()`/`/api/spotify/recent` provider-sourced entries should be
  entirely dropped from `/api/home/recent`, filtered, or left for a
  non-Spotify-only display — Phase 3 must decide and state this explicitly,
  consistent with "accurate over complete" being the user's stated
  preference for Spotify's contribution to that merged list.

### Bug 2 — Volume pointer and slider fill mismatch

- `backend/web/app.css`, `.range::-webkit-slider-runnable-track` (around
  lines 799-809): the "fill" is a **hardcoded** `linear-gradient` with fixed
  color stops at `42%`/`43%`, completely independent of the input's actual
  `value`/`max`. The native thumb (`.range::-webkit-slider-thumb`) positions
  correctly per the real value, but the visual track fill never moves — this
  is the mismatch.
- Both the **volume** slider and the **seek/elapsed** progress slider in
  `backend/web/views/now-playing-view.js` share the single `.range` /
  `.range::-webkit-slider-runnable-track` CSS rule. User confirmed the fix
  should cover **both** sliders, not just volume.
- No JS currently sets any `--value`/`--percent`-style custom property or
  inline style on either `<input type="range">` to drive a dynamic fill —
  this needs to be added (e.g., a computed CSS custom property per input,
  or an equivalent mechanism), not just a CSS constant swap.

### Bug 3 — Elapsed time inaccurate / resets on volume adjustment

- `backend/web/helpers/playback-helpers.js` `currentProgress(state,
  receivedAt, now, connected)` computes displayed position as
  `state.position_ms + (now - receivedAt)` while playing, clamped to
  duration.
- `backend/web/hooks/use-playback-connection.js`: `receivedAt` (the
  extrapolation anchor, via `performance.now()`) is reset on **every**
  incoming `{"type": "state", ...}` WebSocket message, regardless of whether
  that message carries a freshly-synced position or not. The hub
  (`backend/app/hub.py` `Hub.update`/`broadcast`) re-broadcasts the full
  merged `NowPlaying` state on any update to the active source, including
  ones that don't refresh position (e.g., Soloist's `volume_changed` event
  handler in `backend/app/sources/soloist.py` only updates `volume`/`can`,
  never touching `position_ms`; `replace()` preserves whatever `position_ms`
  was last known).
- For Spotify specifically: `SoloistSource._position()` only updates
  `position_ms` on `playback_state`/`position_sync` event types, not
  continuously. Between those events, any other broadcast (e.g. a
  `volume_changed`-triggered one) causes the frontend to re-anchor against
  whatever `position_ms` was last synced — if that is stale or still at its
  dataclass default (`0`), the displayed elapsed can visibly jump backward
  toward that stale/zero value, matching "returns to 0." A play/pause
  transition causes Soloist to emit a fresh `playback_state` event with a
  real position, which is why play/pause "corrects" it.
- For MPD specifically: `MpdSource.set_volume()` only issues the MPD
  `setvol` command and does **not** call `refresh()`/publish a new state;
  `MpdSource.refresh()` (which does carry accurate `elapsed`) only runs on
  its own ~1s poll loop (`backend/app/sources/mpd.py`). The user confirmed
  seeing this bug on MPD too, but the above-described contamination
  mechanism does not obviously explain an MPD-side reset the same way it
  does for Spotify, since MPD's periodic polls should already carry
  accurate elapsed independent of a volume command. **This needs on-hardware
  / deeper investigation during Phase 5 planning or implementation** — do
  not assume the Spotify-side mechanism is the complete explanation for MPD;
  it may share the same frontend symptom (anchor resets on unrelated
  broadcasts) via a different backend trigger, or have a distinct cause
  (e.g., an MPD/software-mixer interaction under `mixer_type "software"`)
  that can only be confirmed against the real device.
- There is an existing, currently **unused** `self.position_anchor =
  time.monotonic()` field on `SoloistSource` (set in `__init__` and updated
  in `_position()`) that is never read anywhere or exposed via
  `NowPlaying`/`to_dict()`. This looks like a half-finished attempt at
  exactly this kind of fix and may be relevant scaffolding for Phase 5
  planning, not something to treat as load-bearing behavior today.
- Locked direction: stop re-anchoring the frontend's elapsed-time
  extrapolation on broadcasts that are not genuine position updates. The
  exact mechanism (e.g., a server-supplied "position is fresh" flag/timestamp
  vs. a frontend heuristic) is left to Phase 3/5, not decided in Discovery.

### Bug 4 — AirPlay artwork not updating on song change

- `backend/app/sources/airplay.py` `AirPlaySource.handle()`: on a `PICT`
  metadata item, writes the new artwork bytes to `self.artwork_path`
  (atomic temp-file-then-replace) and always sets `art_url` to the **fixed**
  string `"/art/airplay"` — the URL never changes between songs.
- `backend/app/main.py`, `/art/airplay` route (~lines 545-566): serves that
  file with `Cache-Control: private, max-age=86400` (24 hours). Because the
  URL is identical across songs, the browser serves its cached copy of the
  previous song's artwork for up to a day even though the backend has
  already overwritten the file on disk.
- Locked fix direction: **cache-busting versioned URL** — e.g.
  `/art/airplay?v=<token>` where `<token>` changes whenever the backend
  writes new AirPlay artwork (a counter or content hash), keeping a
  long-lived `Cache-Control` per distinct version so repeat views of the
  same artwork don't re-fetch. The exact token scheme (counter vs. hash) is
  left to Phase 3/5.

## Explicit out-of-scope boundaries (carried into Phase 3)

- No changes to Spotify's reference volume/gain, AirPlay's sender-driven
  volume model, MPD's existing 0-100 listener-facing volume range, the
  shared PipeWire sink, or the DAC mixer — these are the domain of the
  just-completed and unrelated `015-align-source-volume` feature, not this
  one.
- No changes to source selection, playback/transport commands, browsing, or
  queueing behavior beyond what is needed for the four bugs above.
- Pluggable-source abstraction (constitution Principle II) must be
  respected: any `is_active`-gating logic belongs in `SoloistSource`
  specifically (Spotify-only concept), not generalized into `Source`/`Hub`
  in a way that forces other adapters to implement it.

## Open items Phase 3 must resolve explicitly in `spec.md`

1. Whether `/api/home/recent`'s Spotify Web API (`Browse.recent()`) provider
   path is dropped entirely, filtered, or retained in some reduced form,
   given the user's "accurate over complete" preference.
2. The concrete implementation mechanism for preserving elapsed-time anchoring
   across non-position broadcasts remains a planning decision; the hard spec
   requires only that the client accepts a newer authoritative position and
   otherwise retains its existing basis.
3. MPD's elapsed-time root cause must be confirmed on target hardware before
   planning finalizes an MPD-specific correction; the spec deliberately makes
   no unverified implementation claim.
4. The AirPlay artwork reference must change on new artwork and remain stable
   for unchanged artwork. The exact version-token scheme and query contract are
   implementation decisions for planning.

## Discovery exit confirmation

User explicitly confirmed intent lock on 2026-11-23 for all four bugs and
their resolutions as recorded above ("Yes, lock it in").

## Phase 3 definition decisions

- Created the active feature artifact at
  `specs/016-fix-playback-accuracy/spec.md`, with its completed quality
  checklist at `specs/016-fix-playback-accuracy/checklists/requirements.md`.
- Resolved the Spotify recent-history open item: exclude all provider-sourced
  Spotify history entries that cannot verify Countertop as the playback device.
  This implements the user's locked preference for correctness over account-wide
  completeness. Bounded in-memory Countertop-observed history remains accepted.
- Converted elapsed-time behavior into technology-neutral requirements:
  non-position updates retain the current displayed time basis; newer
  authoritative positions replace it; displayed values remain in range. The
  server/client signaling mechanism remains a plan-phase decision.
- Defined AirPlay artwork freshness as a changed client-visible artwork
  reference whenever new artwork replaces old artwork, while an unchanged image
  may remain cacheable. Token format remains a plan-phase decision.
- The specification retains target-hardware verification for MPD volume changes
  and prohibits claiming an MPD-specific root cause until that verification is
  complete.
- Phase 4 should critically assess feasibility and any remaining behavioral
  ambiguity without reopening the locked scope or unrelated volume/mixer work.

## Phase 4 clarification decisions

- A newer authoritative position-bearing event supersedes the displayed
  elapsed-time basis even when its numeric position is lower for the same
  track. This permits backward seeks and corrections; numeric position alone
  does not establish freshness.
- A confirmed new track with no authoritative position resets elapsed time to
  zero. The prior track's basis must not carry into the new track.
- Track changes should be established from an explicit source-provided track
  identity or change signal when available. Comparing identifying metadata is
  only a fallback for sources that provide neither.
- On an AirPlay track change, the previous artwork must be replaced immediately
  with the defined fallback. The fallback remains until artwork for the new
  track arrives; the previous song's image must never remain presented as
  current.
- Four clarification questions were answered and integrated into
  `specs/016-fix-playback-accuracy/spec.md`. No critical behavioral ambiguity
  remains; Phase 4 confidence is greater than 90%.
- Planning still owns implementation choices: authoritative-position
  freshness signaling, track-change identity extraction per source, AirPlay
  artwork version-token format, and investigation of the MPD hardware symptom.

## Phase 5 planning decisions

- `plan.md`, `research.md`, `data-model.md`, `contracts/playback-state.md`, and
  `quickstart.md` now define the implementation manifest.
- Add source-neutral `position_revision`, `track_revision`, and optional
  `track_id` state metadata so the Preact client replaces its elapsed anchor
  only for an authoritative position or a confirmed new track. A lower
  position is accepted when its revision is newer.
- Keep Soloist `is_active` interpretation inside `SoloistSource`; do not make
  the hub source-aware. Explicit inactive Spotify state is stopped, omitted
  identity preserves its last explicit value, and provider-sourced Spotify
  recent entries are removed from the home merged history.
- Use a SHA-256 content digest as the AirPlay artwork query version and clear
  `art_url` on a confirmed AirPlay track change until replacement artwork
  arrives.
- Drive both range fills from the same input-derived CSS custom property.
- No MPD adapter or mixer change is planned without the required target-Pi
  evidence. Phase 6 must audit the generated tasks against these decisions and
  the constitution before implementation.
- `tasks.md` contains 37 sequential, file-scoped, test-first tasks organized
  across shared state, the four user stories, and production/hardware
  verification. It validates structurally with no unresolved placeholders.

## Phase 6 verification decisions

- Invoked the repo-local `speckit-analyze` sub-skill (read-only) against
  `spec.md`/`plan.md`/`tasks.md`/`data-model.md`/`research.md`/
  `contracts/playback-state.md` and `.specify/memory/constitution.md`
  (v1.1.0). Result: 0 CRITICAL, 0 HIGH, 2 MEDIUM, 1 LOW coverage gap, 1 LOW
  ambiguity (non-actionable narrative wording). No constitution violations;
  100% functional/production/success-criteria coverage (FR-011's negative
  scope constraint was only indirectly covered).
- Phase 6 remediation applied directly to the artifacts (this phase owns
  remediation even though the sub-skill is read-only):
  1. `tasks.md` Phase Dependencies: removed the spurious "Foundational
     (Phase 2) depends on T001" link — T001 only measures frontend bundle
     size and has no code relationship to the backend `NowPlaying`
     revision/track-id fields added in Phase 2. Phase 1 and Phase 2 are now
     stated as independent.
  2. `tasks.md` T017: retargeted from the shared
     `backend/web/tests/playback-helpers.test.js` (also used by T016) to a
     new dedicated `backend/web/tests/use-playback-connection.test.js`, so
     the two tasks marked `[P]` no longer write to the same file. Confirmed
     no prior feature ever placed hook-specific tests in
     `playback-helpers.test.js`, so this does not conflict with existing
     convention.
  3. `tasks.md` T033: extended its regression-run description to explicitly
     confirm FR-011 (no change to source-selection, transport, queueing,
     Spotify volume calibration, AirPlay volume behavior, MPD's
     listener-facing volume range, PipeWire sink, or DAC mixer behavior).
  4. `spec.md` User Story 2 narrative: reworded "advance smoothly" to
     "advance continuously, without resets or backward jumps" to remove the
     vague adjective; no semantic/requirement change, already backed by
     SC-002/FR-006/FR-007.
- Post-remediation GO/NO-GO: **GO at 96% confidence.** No open CRITICAL or
  HIGH items remain; the two MEDIUM dependency/parallelism inconsistencies
  and the LOW coverage/ambiguity items are resolved directly in `tasks.md`
  and `spec.md`. Phase 7 may proceed under `/speckit.implement` using
  `plan.md` as the strict file-scope manifest.
