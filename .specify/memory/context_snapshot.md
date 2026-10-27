# Context Snapshot — Phase 3a: Now Playing Touch UI

**Feature**: Countertop Streamer — Phase 3a (new active feature; supersedes
the completed `001-backend-and-source-adapters` feature, whose snapshot has
been purged from this file per Phase 2 Discovery scoping)
**Guide section**: `## Phase 3: Chromium kiosk touch UI` (guide file
`countertop_streamer_build_guide_option_b_soloist.md`), narrowed per the
scope decision below — this feature covers only the Now Playing / transport
subset of that section.
**Constitution version**: 1.0.0 (ratified 2026-10-21) — unchanged, still
governing.
**Snapshot written**: After Phase 6 Analysis (Claude Sonnet 5).
**Next action**: Start a **new session** and confirm you want to proceed to
Implement (Phase 7).

---

## Phase Status

| Phase | Status |
|---|---|
| 0 — Baseline & Spotify keys | Complete (out of scope for this repo) |
| 1 — Headless audio (PipeWire, Soloist, shairport-sync) | Complete and validated on physical Pi |
| 2 — Backend & source adapters | **Complete.** Implemented, tested, merged to `main` (branch `001-backend-and-source-adapters` fast-forwarded into `main`). All Phase 2 exit criteria satisfied. |
| 3a — Now Playing touch UI (THIS FEATURE) | Discovery through Analysis complete; ready for Implement |
| 3b — Spotify browse/search + on-screen keyboard (future feature) | Not started; deliberately deferred, see below |
| 4 — Polish & reliability | Pending |

---

## Prior Feature Context Carried Forward (Phase 2, for reference only)

The backend is implemented and is the fixed foundation this feature builds
against. Relevant, stable facts (full historical detail intentionally dropped
— this is the new source of truth going forward):

- **Backend location**: `backend/app/` (FastAPI, Python 3.11). Static files
  served from `backend/web/` via `GET /` (currently a placeholder
  `index.html` — this feature replaces it).
- **Live API surface this feature consumes** (see
  `specs/001-backend-and-source-adapters/contracts/http-api.md` for the
  authoritative, already-implemented contract):
  - `GET /ws` — WebSocket; server sends `{"type":"state","data":<NowPlaying>}`
    immediately on connect and on every source-state change.
  - `POST /api/control/{cmd}` — `cmd` ∈ `play|pause|next|prev|seek|volume`.
    `seek` takes integer `value` ms (`0..duration_ms`); `volume` takes
    integer `value` percent (`0..100`). Returns `404` unknown cmd, `409` no
    active source, `422` unsupported/invalid value.
  - `GET /api/health` → `{"soloist_connected": bool, "soloist_logged_in": bool, "active": "spotify"|"airplay"|"mpd"|"none"}`.
  - `GET /art/airplay` → current AirPlay artwork binary, or `404` if none.
  - Spotify browse/command endpoints (`/api/spotify/*`) exist and work, but
    are **out of scope for this feature** (see 3b below).
- **NowPlaying shape** (from `app/sources/base.py` / hub broadcasts):
  includes at least `state` (`playing`/`paused`/`stopped`), `position_ms`,
  `duration_ms`, title/artist/album fields, and a `can` capability map (e.g.
  `can.pause`, used to gate transport controls per source — AirPlay sets
  these `False`).
- **Source-agnostic UI constraint (Principle II)**: the frontend must branch
  only on `can.*` capability flags to show/hide/disable transport controls,
  never on `active` source name, except for the one explicitly-allowed
  cosmetic exception: showing a source badge/label (e.g. "Spotify" vs
  "Pandora via AirPlay") and an AirPlay-specific hint text to control
  playback from the phone app. This is display-only, not transport branching.
- **LAN trust boundary (Phase 2, unchanged)**: HTTP/WebSocket API has no
  application-layer auth for LAN clients; this feature does not add auth.

---

## Scope Decision for This Feature (Phase 3a)

Reached via Discovery interview; **confirmed/locked by the user**.

### In scope
- Now Playing view: album art, title, artist, progress bar with local
  client-side interpolation between WebSocket state pushes (per the guide's
  `currentPos()` pattern — reimplemented idiomatically, not copied verbatim
  per the constitution's preamble), previous/play-pause/next transport
  buttons, volume control.
- Transport buttons gated by `can.*` capability flags from the current
  `NowPlaying` state (Principle II — no source-name branching for behavior).
- Source badge (display-only) and an AirPlay-specific hint when transport
  controls are hidden/disabled.
- Health polling (`GET /api/health`, ~15 s interval per the guide) driving a
  visible "Spotify unavailable" (or equivalent) banner that appears when
  Soloist is disconnected/not logged in and clears when it recovers.
- WebSocket client with automatic reconnect on close (per the guide's
  `ws.onclose` pattern).
- Idle behavior: after a configurable idle timeout with nothing playing,
  dim to a clock/art screen; first touch/interaction wakes it without
  triggering an underlying control.
- Responsive/phone-usable layout: the same static page must be usable both
  as the 800×480 kiosk view and as a phone-based remote (per the guide's
  "same page, opened on a phone, works as a remote").
- Replaces the current placeholder `backend/web/index.html` with the real
  Now Playing page (served by the existing, unchanged `GET /` route).

### Explicitly out of scope for this feature (deferred to future "Phase 3b")
- Spotify Home/Library/Search browsing views (`/api/spotify/playlists`,
  `/albums`, `/recent`, `/search`) and the `POST /api/spotify/play` /
  `/queue` UI flows.
- On-screen keyboard (`keyboard.js`) — only needed for search/text entry,
  which is deferred with 3b.
- Rationale: keeps this feature's test-first surface small and independent;
  3b is purely additive UI against already-implemented, unchanged backend
  endpoints and can be speced later without blocking or reworking 3a.

### Explicitly out of scope for this feature (stays a manual/ops activity, not repo code)
- OS/kiosk provisioning: Cage compositor install, Chromium kiosk flags,
  `raspi-config` autologin, `~/.bash_profile` autostart logic, systemd
  recovery wrapper for Chromium exits. These remain **manual steps
  documented in the guide**, consistent with how Phases 0–1 (OS imaging,
  PipeWire/Soloist/AirPlay provisioning) were treated as out-of-repo setup
  rather than versioned application code.
- The guide itself is treated as a **living document**: if this feature's
  implementation changes any detail of those manual steps (e.g. a corrected
  Chromium flag, a different kiosk recovery approach), the guide file
  (`countertop_streamer_build_guide_option_b_soloist.md`) should be updated
  to match, even though the steps themselves aren't executed by this repo's
  automated tooling.
- Backlight/dimming hardware control (`/sys/class/backlight/`) — the guide
  flags this as unconfirmed hardware support; this feature only needs the
  in-page dim-screen fallback (always applicable regardless of backlight
  hardware).

---

## Technology & Testing Decisions (Locked)

- **Frontend library**: Preact, vendored locally (no CDN dependency, per
  constitution Technology & Platform Constraints and Principle V). No heavy
  bundler/SPA toolchain.
- **Structure** (per guide §3.4, as a starting point, not prescriptive):
  `backend/web/index.html`, `app.css`, `app.js` (WS client, state, Now
  Playing view, idle/dim logic). `keyboard.js` and browse views are 3b.
- **Automated frontend tests — run on the dev machine/CI only, never on the
  Pi**:
  - **Unit tests**: lightweight runner (`node:test` or Vitest — exact choice
    deferred to Plan) for pure logic: WebSocket state-message handling,
    progress-interpolation math (`currentPos()`-equivalent), idle-timer
    state machine, capability-gating logic (`can.*` → enabled/disabled
    controls).
  - **E2E smoke tests**: Playwright, headless, against the statically served
    page (serving `backend/web/` locally, mocking/stubbing the `/ws` and
    `/api/*` backend responses — no real Soloist/Spotify/Pi). Covers:
    connect → render initial state, tapping transport controls calls the
    right `/api/control/*` endpoint, unavailable banner appears/clears,
    AirPlay source hides/disables transport per `can.pause=false`.
  - Both suites satisfy Principle I (test-first, mocked external I/O) for
    the *frontend* layer; they do not need and must not require the
    physical Pi, a real Soloist instance, or live Spotify credentials.
- **Pi/hardware verification**: remains a separate, documented **manual**
  smoke-test checklist (mirroring the guide's existing Phase 3 "Exit
  criteria" list — boot straight to UI, live Now Playing updates, idle
  dimming + wake, memory under budget, no audio xruns while interacting,
  banner appears/clears on Soloist stop/start). This is explicitly
  sanctioned by constitution Principle I ("Real-hardware verification ... is
  a separate, documented activity and never a substitute for automated
  tests") and will be captured as this feature's `quickstart.md` in Plan.
- **Resource budget**: Pi 3B+, 1 GB RAM shared with PipeWire/Soloist/
  shairport-sync/backend/Chromium — frontend must avoid heavy
  animation/effects (no backdrop-blur, big shadows, full-screen animated
  gradients per guide §3.4 design rules), pre-sized/lazy-loaded images, and
  a small DOM.

---

## Open Questions / Decisions Deferred to Plan

- Exact unit-test runner choice: `node:test` (zero new dependency) vs
  Vitest (nicer DX, one new dev dependency) — Plan should weigh against
  Principle V's "prefer stdlib/already-used dependency" guidance, noting
  this is a dev-only dependency (never ships to the Pi) so the bar is lower
  than for a runtime dependency.
- Exact idle-timeout duration (configurable — default value and whether it's
  a backend-served setting or a frontend constant) — Plan/Spec to decide.
- Whether progress-bar interpolation needs a dedicated reusable module or
  can stay inline in `app.js` given the feature's small scope (YAGNI check).
- Exact Preact vendoring mechanism (single-file ESM import vs. a small
  `vendor/` directory) — Plan to decide, must avoid a CDN runtime fetch.

---

## Constitution Cross-Check (Preliminary — Specify/Plan to confirm in full)

| Principle | Status |
|---|---|
| I — Test-first | Unit + E2E tests planned, dev/CI-only, mocked `/ws` and `/api/*`; manual Pi checklist is the sanctioned non-automated complement |
| II — Pluggable Source | UI branches only on `can.*` capability flags, never on source identity, except the explicitly-allowed cosmetic badge/hint |
| III — Separation of concerns | Frontend only consumes the existing HTTP/WebSocket contract; it does not parse Soloist/AirPlay wire formats directly |
| IV — DRY & YAGNI | 3b (browse/search/keyboard) deliberately deferred rather than built speculatively now |
| V — Lightweight | Preact vendored, no SPA toolchain, design rules avoid heavy effects, small DOM, lazy-loaded images |
| VI — Secrets discipline | Frontend never touches Spotify tokens/Soloist keys directly; it only calls the already-secret-safe backend API |
| VII — Resilience | WS auto-reconnect on close; health-polling banner surfaces degraded state instead of failing silently |

---

## Phase 2 Discovery Record

- **Completed**: 2026-10-26 by Claude Sonnet 5.
- **Method**: Interactive multiple-choice + free-text discovery interview
  covering scope boundary (web-app-only vs. including kiosk/OS scripts),
  frontend stack, test strategy, and feature breadth.
- **User explicitly confirmed intent lock** on: web-app-only scope (guide
  treated as a living document for the manual kiosk steps), Preact
  (vendored), unit tests + Playwright E2E run on dev machine/CI only, Pi
  limited to manual exit-criteria smoke testing, and splitting Phase 3 into
  3a (this feature: Now Playing/transport/health/idle) and a deferred 3b
  (Spotify browse/search/keyboard).
- **`.specify/memory` purge**: Per explicit user instruction, the prior
  `001-backend-and-source-adapters` context snapshot content has been
  removed from this file (superseded by this document). The feature's own
  artifacts remain intact and unaffected at
  `specs/001-backend-and-source-adapters/` for historical reference — only
  the *active* memory snapshot was purged, not the completed feature's
  specs.
- **Phase 3 handoff**: Start a new session, switch to GPT-5.6 (Terra), and
  run `/speckit.specify` to produce `spec.md` for this feature (suggested
  feature slug: `002-now-playing-touch-ui`, continuing the existing
  sequential numbering convention).

---

## Phase 3 Definition Record

- **Completed**: 2026-10-27 by GPT-5.6 (Terra).
- **Artifact**: `specs/002-now-playing-touch-ui/spec.md`; the active feature
  pointer in `.specify/feature.json` now names that directory.
- **Definition decisions captured**: This feature delivers only the Now
  Playing display, capability-gated transport, local progress presentation,
  service-unavailable indication and recovery, responsive countertop/phone
  use, and a five-minute default idle dim/wake flow. Spotify browse/search,
  keyboard/text entry, queue UI, and OS kiosk provisioning remain excluded.
- **Quality result**: The specification quality checklist at
  `specs/002-now-playing-touch-ui/checklists/requirements.md` passed with no
  clarification markers. The completed feature remains compatible with the
  fixed backend contract and all Constitution principles.
- **Next action**: Start a new session, select **GPT-5.6 (Sol)**, and confirm
  you want to proceed to Clarify.

---

## Phase 4 Clarification Record

- **Completed**: 2026-10-27 by GPT-5.6 (Sol).
- **Artifact updated**: `specs/002-now-playing-touch-ui/spec.md`.
- **Five decisions integrated**: capped exponential WebSocket reconnect with
  recovery within 10 seconds; idle dimming for every non-playing state;
  48-by-48 CSS-pixel accessible controls with names, focus, and WCAG AA
  contrast; frozen last-known state with disabled controls while reconnecting;
  and bounded request behavior for seek and volume dragging.
- **Clarification confidence**: 94%. Remaining details such as the unit-test
  runner, vendoring layout, health-request timeout, logging, and localization
  are lower-risk planning decisions or explicitly deferred concerns.
- **Next action**: Completed in the Phase 5 record below.

---

## Phase 5 Planning and Task Generation Record

- **Completed**: 2026-10-27 by GPT-5.6 (Terra).
- **Artifacts created**: `specs/002-now-playing-touch-ui/plan.md`,
  `research.md`, `data-model.md`, `contracts/frontend-api.md`,
  `quickstart.md`, and `tasks.md`; `AGENTS.md` now points to this feature.
- **Planning decisions resolved**: Node 20's built-in test runner covers pure
  client logic; Playwright supplies mocked-HTTP/WebSocket browser smoke tests;
  ESLint and Prettier are dev-only quality gates; local Preact production ESM
  assets are vendored in `backend/web/vendor/`; and FastAPI serves the
  co-located frontend under a bounded `/assets` prefix.
- **Implementation boundary**: Only `backend/app/main.py` (static-asset mount),
  its contract test, and the planned `backend/web/` assets/tooling may change.
  No source adapter, hub, API semantics, secret configuration, Soloist
  loopback behavior, OS kiosk provisioning, browse/search, keyboard, or
  hardware backlight control is in scope.
- **Task plan**: 36 dependency-ordered tasks, organized as setup,
  foundational work, then US1 view, US2 controls, US3 resilience, US4
  idle/responsive behavior, and validation. Tests are explicitly first in each
  behavior increment and all browser I/O is mocked.
- **Constitution result**: Both pre-design and post-design checks pass. The
  only tracked complexity is dev-only Playwright/ESLint/Prettier, justified by
  browser/accessibility coverage and the required JS lint/format gate. No
  runtime build pipeline or CDN is introduced.
- **Next action**: Completed in the Phase 6 record below.

---

## Phase 6 Analysis Record

- **Completed**: 2026-10-27 by Claude Sonnet 5.
- **Method**: `/speckit-analyze` cross-artifact review of spec.md, plan.md,
  tasks.md, and `.specify/memory/constitution.md`, cross-checked against the
  already-implemented backend contract (`backend/app/main.py`,
  `backend/app/hub.py`) and `contracts/frontend-api.md`/`data-model.md`.
- **Findings**: 0 critical, 0 high. Two medium findings — FR-010's
  phone-sized-screen requirement lacked a quantified breakpoint, and
  FR-011/the control-request contract did not explicitly state non-fatal
  handling of `409`/`422`/network failures in any task. One medium
  coverage-quality note — SC-001, SC-002, SC-003, SC-004, and SC-006 express
  repeated-trial/percentage thresholds that the Playwright/Node task suite
  validates via single deterministic assertions rather than literal repeated
  sampling. Two low findings — two edge cases (in-flight request during a
  source change; a rejected control request) were not explicitly named in any
  task description, and "Transport capability" (spec.md) vs. `can` (
  data-model.md) is a cosmetic terminology variance. No constitution
  violations, no unmapped tasks, and all 18 functional requirements/success
  criteria trace to at least one task.
- **Remediation applied**: `spec.md` FR-010 now specifies a 360–430 CSS-pixel
  portrait phone range with no horizontal scrolling; FR-011 now explicitly
  requires non-fatal handling of `409`/`422`/network control-request
  failures. `tasks.md` T012, T017, T020, and T028 were updated to reference
  these clarified requirements and the two previously-implicit edge cases
  directly. `quickstart.md` now documents how the statistical success
  criteria are validated (deterministic CI assertions plus the manual Pi
  pass for literal repeated-trial confirmation).
- **Analysis confidence**: 97%. Every finding from the initial pass was
  resolved by direct edits to spec.md/tasks.md/quickstart.md in this session;
  the only residual, by-design gap is that SC-001–SC-006's literal
  repeated-trial statistics are fully exercised only during the manual Pi
  quickstart pass, not by automated CI.
- **Next action**: Start a **new session** and confirm you want to proceed to
  Implement (Phase 7).
