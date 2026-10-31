<!--
Sync Impact Report
==================
Version change: 1.0.0 -> 1.1.0
Rationale: MINOR. Principle V now establishes mandatory, measurable esbuild
production-build discipline for the Pi frontend.

Modified principles:
- V. Lightweight & Resource-Conscious Builds -> V. Lightweight, Resource-
  Conscious Production Builds

Added sections: None.

Removed sections: None.

Templates requiring updates:
- .specify/templates/plan-template.md: ✅ updated
- .specify/templates/spec-template.md: ✅ updated
- .specify/templates/tasks-template.md: ✅ updated
- .specify/templates/checklist-template.md: ✅ no change needed
- .specify/templates/commands/*.md: ✅ no command-template files present

Runtime guidance:
- countertop_streamer_build_guide_option_b_soloist.md: ✅ updated
- backend/README.md: ✅ no frontend build or deployment guidance to update
- AGENTS.md: ✅ no change needed; it correctly limits the active completed
  decomposition feature to its existing plan

Follow-up TODOs: None.
-->

# Countertop Streamer Constitution

Governs the Python backend, source adapters, and Chromium-kiosk/Preact touch UI
developed in this workspace for the Countertop Streamer project (Phases 2-4 of
the build guide). Phases 0 and 1 (OS imaging, DAC/PipeWire/Soloist/AirPlay
provisioning) are complete and out of scope for this repository's code; this
constitution governs application-level software only. Any code shown in the
build guide is illustrative, not prescriptive — it must be redesigned to meet
the principles below, not copied verbatim.

## Core Principles

### I. Test-First Development (NON-NEGOTIABLE)
Every unit of behavior — hub arbitration logic, each source adapter, browse
caching, and every HTTP/WebSocket endpoint — MUST have a failing test written
before the implementation that makes it pass (red-green-refactor). Tests MUST
mock external I/O (the Soloist WebSocket, the `shairport-sync` metadata pipe,
the Spotify Web API, and PipeWire/systemd) so the full suite runs in CI without
real hardware or network access. Real-hardware verification (manual or scripted
checks against the physical Pi, DAC, and touchscreen) is a separate, documented
activity and never a substitute for automated unit/contract tests. A pull
request that adds behavior without a corresponding test is incomplete.
Rationale: the hardware this runs on is slow and shared with audio playback;
fast, deterministic, mocked tests are the only practical way to catch
regressions before they reach the appliance.

### II. Pluggable Source Abstraction
Every audio source (Spotify/Soloist, AirPlay, and future sources such as
MPD/NAS) MUST implement a single common abstract `Source` interface for
lifecycle (`start`) and transport (`play`, `pause`, `next`, `prev`, `seek`,
`set_volume`). The hub and the UI MUST remain source-agnostic: neither may
branch on a specific source's identity to implement core transport behavior,
only to reflect source-specific capability (e.g., disabling transport controls
when `can.pause` is false). Adding a new source MUST require no changes to the
UI and only additive changes to the hub's source registry.
Rationale: this is the central extension point called out for future NAS
support; violating it recreates the per-source special-casing the guide
explicitly designs around.

### III. Separation of Concerns & Encapsulation
The system MUST remain layered: source adapters (I/O with external
players/protocols) → hub (state aggregation and arbitration) → API layer
(HTTP/WebSocket transport) → frontend (presentation and interaction). Each
layer MUST depend only on the abstractions exposed by the layer beneath it,
never on another layer's internal representation (e.g., the frontend MUST NOT
parse Soloist or AirPlay wire formats; only the relevant adapter may). Shared
logic (caching, retry/reconnect, event-to-state translation) MUST be factored
into reusable helpers rather than duplicated per adapter.
Rationale: keeps adapters swappable and testable in isolation and prevents the
UI from becoming coupled to any one backend's protocol quirks.

### IV. Code Quality: DRY & YAGNI
Do not introduce abstractions, configuration knobs, or source adapters for
capabilities not yet required (e.g., do not build out MPD/NAS logic beyond a
stub implementing the `Source` interface until that work is actually
scheduled). Duplicate logic across adapters, endpoints, or frontend views MUST
be extracted into a shared module once it appears a second time. Prefer the
simplest design that satisfies the current, specified requirement; added
complexity MUST be justified in the plan's Complexity Tracking section.
Rationale: constrained hardware and a single-maintainer appliance punish
speculative generality and copy-pasted logic equally.

### V. Lightweight, Resource-Conscious Production Builds
The target device is a Raspberry Pi 3B+ with 1 GB of RAM shared between
PipeWire, Soloist, `shairport-sync`, the Python backend, and the Chromium
kiosk. New dependencies (Python packages, JS libraries, build tooling) MUST be
justified against this budget; prefer the standard library or an already-used
dependency over adding a new one. Production frontend JavaScript and CSS MUST
be bundled and minified by esbuild from documented entry points. The deployed
server MUST serve only those build outputs, never development source modules,
and production output MUST omit source maps. The build MUST be reproducible
through a package script and run in CI or the documented pre-deployment gate;
esbuild is a build-time dependency and MUST NOT run in the kiosk browser.
Runtime CDNs, large JS frameworks, and additional bundlers are prohibited
unless a plan records a constitution exception. Every frontend production-build
change MUST state its raw and gzip-compressed output sizes, compare them with
the prior approved baseline or a declared budget, and run automated browser
verification against the built assets. Backend and frontend code MUST avoid
unnecessary polling, large in-memory caches, or unbounded background tasks.
Any change expected to materially raise idle or active memory/CPU use MUST
record expected impact in the plan and be validated against `free -m` /
`pw-top` style checks before merging.
Rationale: the guide's own go/no-go gates show this hardware is memory- and
CPU-constrained. A deliberately small, reproducible esbuild bundle removes
module-request and source-byte overhead without introducing a runtime toolchain.

### VI. Secrets & Security Discipline
Code MUST NOT read, log, print, or transmit secret material (Spotify Client
ID/token cache contents beyond what the Spotify SDK itself manages, the
Soloist API key, `.env` contents) outside of what is strictly required to
authenticate with the relevant service. Secret-bearing files (`.env`,
`.spotify-cache`, Soloist env files) MUST remain mode 600, MUST be excluded
from version control via `.gitignore`, and MUST never appear in commit
messages, test fixtures, or example output. The Soloist WebSocket and any
other loopback-only control surface MUST stay bound to `127.0.0.1`; tests and
code MUST NOT introduce a `0.0.0.0` binding for internal control protocols.
Rationale: this is a single-user appliance on a home LAN; the attack surface
is small but the secrets (Spotify Premium credentials, API keys) are real and
irreversible if leaked.

### VII. Resilience & Graceful Degradation
The backend MUST tolerate the unavailability or restart of any individual
source (Soloist disconnected, `shairport-sync` not running) without crashing
or blocking other sources, and MUST expose that degraded state through a
health/status mechanism the UI can surface to the user (e.g., an
"unavailable" banner) rather than failing silently. Reconnection logic MUST be
tested (simulated disconnect/reconnect) as part of the adapter's test suite.
UI code MUST render a defined fallback/loading state for every view that
depends on network or WebSocket data.
Rationale: this is an always-on appliance with flaky dependencies (build
expiry, Wi-Fi, phone-side AirPlay state); silent failure is the worst outcome
for an unattended kitchen device.

## Technology & Platform Constraints

- **Backend**: Python, using an async-capable web framework that supports both
  HTTP and WebSocket endpoints (the guide's example uses FastAPI; equivalent
  lightweight frameworks are acceptable if justified). Source adapters MUST be
  implemented as classes conforming to the `Source` abstraction in Principle
  II, under a clearly separated module (e.g., one file per adapter).
- **Frontend**: Served as static assets to a Chromium kiosk running in a
  minimal Wayland compositor. Preact (or an equally small alternative) is the
  default UI library; vanilla JS is acceptable where it reduces footprint
  further. esbuild is the mandated production bundler/minifier; it MUST emit
  the static assets served by the backend from documented entry points. No
  reliance on a CDN or internet access at runtime — the device must work fully
  offline for local playback control.
- **Target hardware**: Raspberry Pi 3B+, 1 GB RAM, 800x480 touchscreen. All
  UI and backend work MUST be validated against this budget, not against
  developer-workstation resource availability.
- **External interfaces treated as fixed, out of scope for redesign**: the
  Soloist local WebSocket protocol, the `shairport-sync` metadata pipe format,
  and the Spotify Web API. Adapters wrap these; they do not get to change them.

## Development Workflow & Quality Gates

- Every feature begins with a spec (`spec.md`) and plan (`plan.md`) before
  implementation, per the spec-kit workflow already in use in this repository.
- Tests MUST be written and observed failing before implementation code is
  written (Principle I). Contract tests for adapters MUST mock the external
  protocol; integration-style tests MAY run against a local fake server/pipe
  but MUST NOT require the physical Pi or live Spotify/Pandora accounts to
  pass in CI.
- Pull requests/changes MUST state, where relevant, the expected memory/CPU
  impact (Principle V), production raw/gzip asset sizes and baseline/budget
  comparison for frontend build changes, and which layer(s) they touch
  (Principle III).
- A frontend production-build change MUST add a failing automated verification
  before the corresponding build configuration or deployment-path change. The
  release gate MUST run the reproducible esbuild command and browser checks
  against its output; source-module-only verification is insufficient.
- Linting/formatting MUST be configured for both the Python backend and the
  JS frontend before non-trivial feature work begins, and CI (or local
  pre-merge checks) MUST run tests plus lint/format checks.
- Manual acceptance testing on the physical hardware (per the build guide's
  Phase 2-4 exit criteria) remains required before a change is considered
  deployed, but is distinct from and does not replace automated tests.

## Governance

This constitution supersedes ad hoc practice for this repository. All plans,
specs, and code reviews MUST verify compliance with the Core Principles above;
any violation MUST be either resolved or explicitly justified in the relevant
plan's Complexity Tracking section before merging.

**Amendment procedure**: Amendments are made by editing this file, updating
the Sync Impact Report at the top, and propagating any resulting changes to
dependent templates (`plan-template.md`, `spec-template.md`,
`tasks-template.md`, `checklist-template.md`) in the same change.

**Versioning policy**: Semantic versioning applies to this document.
- MAJOR: backward-incompatible principle removal or redefinition.
- MINOR: a new principle or materially expanded section is added.
- PATCH: wording, clarification, or non-semantic fixes.

**Compliance review**: Each feature's plan MUST include a Constitution Check
gate before design work and re-check it after Phase 1 design, per
`plan-template.md`. Reviewers MUST reject changes that skip test-first
development, break source abstraction, or regress the memory/CPU budget
without justification.

**Version**: 1.1.0 | **Ratified**: 2026-10-21 | **Last Amended**: 2026-10-31
