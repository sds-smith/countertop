# Context Snapshot — Premium Audiophile UI Aesthetic

**Feature intent:** Replace the current warm/paper light theme across the
Countertop Streamer Preact touch UI with a premium, dark, "audiophile"
aesthetic driven by CSS custom-property tokens (colors, typography, spacing),
plus a redesigned Now Playing layout/scrubber/transport-control treatment, per
Constitution v1.1.0.

## User Intent

Start a new Spec-Kit feature. The prior `006-esbuild-production-build`
feature is complete and no longer active; its conversation-specific context
has been purged from this file per explicit user instruction. Its artifacts
remain on disk at `specs/006-esbuild-production-build/` as a historical
record (not deleted), consistent with how `005-frontend-separation-concerns`
was retired previously.

This feature is purely a frontend presentation/CSS-architecture change. It
does not add new backend endpoints, data fields, or source-adapter behavior.

## Vibe Brief (verbatim intent from user, as design direction — not literal spec text)

1. **Core Visual & Aesthetic Philosophy**
   - Palette: true-black base (`#070709`), frosted panels
     (`rgba(20, 20, 26, 0.65)`), subtle borders (`rgba(255, 255, 255, 0.08)`),
     high-contrast white text (`#f1f5f9`), muted secondary text (`#94a3b8`),
     signature cool-blue accent (`#38bdf8`) with soft glow
     (`rgba(56, 189, 248, 0.15)`).
   - Typography: sans-serif hierarchy for editorial metadata (title, artist,
     album, labels), monospace strictly for all numeric/time/stream-spec
     values to avoid layout jitter.
   - Atmosphere: immersive ambient background derived from the current
     track's album artwork, heavily blurred and darkened (approximated —
     see Technical Constraints below).
2. **Layout & Spatial Hierarchy**
   - Asymmetrical landscape split layout optimized for kiosk displays
     (1024x600 / 1280x800): left column = square album art (12px rounded
     corners, subtle vignette overlay) with a lower badge row; right column =
     vertical stack of track metadata, a high-precision progress scrubber
     with live time codes, and transport controls.
3. **UI Components & Interaction States**
   - Scrubber: linear track with gradient fill (`#38bdf8` → `#818cf8`) and a
     glowing thumb; current time (left), center label, total duration
     (right).
   - Transport controls: minimalist SVG icons, hover scale (`1.05`), active
     color shifts.
   - Primary Play/Pause: elevated circular button (`64x64px`, solid white
     background, dark icon), heightened hover scale and shadow bloom.

## Technical Constraints Established During Discovery

- **Scope is CSS/visual only for this feature.** `NowPlaying` today (see
  `backend/app/sources/base.py` `NowPlaying` dataclass) carries only
  `source`, `state`, `title`, `artist`, `album`, `art_url`, `position_ms`,
  `duration_ms` — no format/codec, sample rate, bit depth, or release year.
  **Do not add these fields to the spec or imply they exist.** The stream-spec
  badge row and "Year" metadata called out in the vibe brief are explicitly
  **out of scope**: no hardcoded/placeholder fake data, and no new backend
  plumbing in this feature. The badge row concept may be deferred to a future
  feature once real format/sample-rate/bit-depth/year data is available from
  a source adapter. The existing real, available fields (source label via
  `source-badge`, title/artist/album) remain in scope for restyling.
- **Redesign scope is app-wide.** The new dark/frosted token system
  (colors, typography) replaces the current light "paper" theme consistently
  across every view: Now Playing, Home, Library/browse, Search, Collection
  Detail, and the Idle/dim overlay. The new **asymmetrical split layout**,
  scrubber, and transport-control treatment described in the brief apply
  specifically to the **Now Playing** screen; other screens adopt the new
  tokens/typography but keep their existing structural layouts (card grids,
  detail headers, etc.) restyled to match, not rebuilt wholesale.
- **Fonts — system stack only, no new dependencies/assets.** Per
  Constitution Principle V (resource budget, no runtime CDNs), Inter and
  JetBrains Mono are **not** added as font files or npm packages. Approved
  CSS font-family token values:
  - Sans ("Inter-like"): `-apple-system, BlinkMacSystemFont, "Segoe UI",
    Roboto, Helvetica, Arial, sans-serif`
  - Mono ("JetBrains Mono-like", used for all numeric/time values):
    `ui-monospace, "Cascadia Code", "Roboto Mono", Consolas, monospace`
- **Ambient background — cheap approximation, not literal `blur(80px)`.**
  Render a small (~64px) scaled-down copy of the current album art, apply a
  modest blur (~20-24px) to that small box, then CSS `transform: scale()` it
  up to fill the background area, layered under a dark overlay/gradient for
  contrast. This avoids running an expensive large-radius blur filter over a
  full-size/full-viewport layer on the Raspberry Pi 3B+ GPU, per Constitution
  Principle V.
- Preserve Constitution v1.1.0 in full: test-first development with mocked
  external I/O (Principle I), source-agnostic transport controls (Principle
  II), layered separation of concerns (Principle III), DRY/YAGNI (Principle
  IV), the Pi 3B+/1GB resource budget and esbuild production-build discipline
  already established by feature 006 (Principle V — this feature's CSS/markup
  changes flow through the existing esbuild pipeline and are subject to its
  size-budget gate), and same-origin artwork/secret handling (Principle VI).
- This feature does not reopen or modify the esbuild build pipeline itself
  (006 is complete); it only changes the CSS/markup content that pipeline
  bundles. Any resulting change to production JS/CSS size baselines
  established in 006 must be re-measured and documented, not silently
  ignored.

## Intent Lock (confirmed with user)

1. Metadata scope: do not include unsupported stream-spec/year fields in the
   spec; restyle only real, currently-available data.
2. Redesign scope: new tokens/typography app-wide; new split-layout/scrubber
   treatment on Now Playing specifically.
3. Fonts: approved system font stacks as listed above (no new assets).
4. Ambient background: approved small-scaled-blur approximation as described
   above.

## Explicitly Deferred / Open (NOT decided in Discovery)

- Exact token naming conventions/CSS custom-property structure (e.g. a
  `:root` token layer vs. per-component variables) — implementation detail
  for planning.
- Exact production size-budget re-baseline numbers (depends on final CSS
  output; to be measured during planning/implementation per Principle V).

## Phase State

Phase 1 anchor is complete: `constitution.md` (v1.1.0) was read and its
Immutable Laws acknowledged for this feature. Phase 2 Discovery is complete:
intent was explicitly confirmed with the user (see Intent Lock above).
Phase 3 Definition is complete: `specs/007-premium-ui/spec.md` defines the
user journeys, functional requirements, production-asset requirements,
measurable outcomes, assumptions, and scope boundaries. Its quality checklist
at `specs/007-premium-ui/checklists/requirements.md` passes with no
clarification markers.

Phase 3 decisions made from established reasonable defaults:

- The idle/dim overlay adopts the shared dark palette while preserving its
  existing dimmed purpose and behavior.
- Non-essential motion supports the user's reduced-motion preference.
- Foreground content must meet WCAG AA contrast over supported artwork and
  backgrounds; this is a design target, not a separate compliance
  certification.

Phase 4 Investigation is complete with clarity confidence above 90%. The user
confirmed these testable constraints, now encoded in
`specs/007-premium-ui/spec.md`:

- The no-overlap/no-clipping acceptance gate covers 800x480, 1024x600, and
  1280x800 landscape kiosk resolutions.
- Every interactive control provides a minimum 44x44 CSS-pixel touch target.
- Automated WCAG AA verification covers worst-case light and dark artwork
  fixtures so contrast does not depend on favorable cover art.
- `prefers-reduced-motion: reduce` disables non-essential animation and
  transitions while immediate, perceptible control-state feedback remains.

## Phase 5 Planning Decisions

Phase 5 planning and task generation are complete for
`specs/007-premium-ui/`. `plan.md`, `tasks.md`, and linked `research.md`,
`data-model.md`, `contracts/ui-rendering.md`, and `quickstart.md` are the
implementation design source of truth.

- The existing `backend/web/app.css` remains the single app-wide style
  boundary. It will expose semantic root-level tokens for the dark/frosted
  palette, approved system sans/mono stacks, spacing, geometry, contrast, and
  reduced-motion behavior.
- `backend/web/views/now-playing-view.js` may add only presentation markup for
  the asymmetric screen, decorative ambient artwork, and a timeline label. It
  preserves existing normalized playback data, native range semantics,
  `data-testid="seek"`, accessible labels, fallback strings, and
  capability-based transport controls.
- Ambient art is a decorative duplicate of the existing same-origin `art_url`,
  rendered at a small source size, modestly blurred, then scaled behind dark
  overlays. It is omitted for missing/failed art; no full-viewport large-radius
  blur, canvas processing, proxy route, or new artwork data is allowed.
- The existing mocked Playwright suite is the frontend test boundary. It will
  gain light/dark art, supported-kiosk-resolution, contrast, touch target,
  stable-time, and reduced-motion assertions and must pass for both source and
  esbuild-built assets.
- `npm run verify:release` remains mandatory. Current checked-in limits are JS
  33,659 raw / 12,365 gzip bytes and CSS 11,512 raw / 3,271 gzip bytes. Any
  post-change limit adjustment must be measured, explicitly justified, and
  tested; it cannot be silently ignored.

## Phase 6 Verification (`/speckit-analyze`) — Complete

The repo-local `speckit-analyze` skill ran a read-only cross-artifact review of
`spec.md`, `plan.md`, `tasks.md`, and `constitution.md` v1.1.0. Findings and
the remediation applied directly to `plan.md`/`tasks.md` (owned by this Phase
6 step, per the spec-kit skill's remediation contract):

- **E1 (HIGH, Coverage Gap)**: SC-003 requires automated WCAG AA contrast
  checks across every main view's normal/loading/empty/unavailable states, not
  just Now Playing, but only T008 (Now Playing) exercised the reusable
  contrast assertions from T002. **Remediated**: added `T013a` to
  `tasks.md` (Phase 4/US2) to apply those reusable assertions to Home,
  Library, Search, Collection Detail, and idle states; T018 now re-runs
  T013a's assertions.
- **C1 (MEDIUM, Constitution Alignment, Principle V)**: `plan.md` did not state
  expected memory/CPU impact for the new decorative blurred/scaled ambient-art
  `<img>` and app-wide CSS change. **Remediated**: added an "Expected
  Memory/CPU Impact" note to `plan.md`'s Technical Context stating the impact
  is negligible (small-image CSS blur, no new network/polling/caches) and that
  any regression surfaced by `verify:release`/manual kiosk review must be
  recorded and justified there.
- **D1 (LOW, Terminology Drift)**: "idle display" (spec.md) vs. "idle
  overlay"/"dim-overlay" (plan.md, tasks.md, `idle-overlay-view.js`).
  **Remediated**: added a terminology note to `plan.md`'s Project Structure
  section and clarified T017 in `tasks.md` that both terms name the same
  component.
- **D2 (LOW, Task Parallelism Note)**: `[P]` tasks T002/T003, T008/T009,
  T013/T014, T019/T020 all edit the same `now-playing.spec.js` file.
  **Remediated**: added an explicit note to `tasks.md`'s Parallel
  Opportunities section that this is safe only because each task appends an
  independent, non-overlapping test block, and such tasks should be
  sequenced instead if that can't be kept.

No CRITICAL findings (no constitution MUST-principle violation, no missing
core artifact, no zero-coverage requirement blocking baseline functionality).
Requirement/success-criteria coverage is 100%/86%-full-plus-one-partial
pre-remediation, fully closed post-remediation.

**GO/NO-GO**: GO. **Confidence: 95%** post-remediation (all HIGH/MEDIUM/LOW
findings resolved directly in `plan.md`/`tasks.md`; remaining 5% reflects
normal implementation-time risk inherent to any CSS/browser-test work, not an
open spec-kit gap).

## Next Phase

Phase 7 Execution (`/speckit.implement`) requires a **new session** on
**GPT-5.6 (Sol)**. `tasks.md` (including remediated `T013a`) and `plan.md`
(including the Principle V impact note and terminology clarification) are the
implementation manifest; `context_snapshot.md` (this file) records the Phase
6 confidence score of 95% (≥90% threshold met). Use `plan.md` as a strict
manifest — do not modify files it does not list.
