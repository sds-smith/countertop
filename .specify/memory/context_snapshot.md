# Context Snapshot: Kiosk UX & Local Badge Rename

**Status**: Phase 4 Clarify complete (2026-11-15, GPT-5.6 Sol). Five
high-impact release-lifecycle ambiguities were resolved and integrated into the
active specification. Clarification confidence is 96%; ready for Phase 5 Plan
in a new session under GPT-5.6 (Terra).

## Superseded feature

Feature `011-restore-production-budget` is complete, merged, and shipped to
`main` (esbuild production bundle restored to within the approved
`APPROVED_PRODUCTION_LIMITS` in `backend/web/scripts/verify-release.mjs`). It
is no longer the active feature. This snapshot replaces all 011-specific
context; refer to `specs/011-restore-production-budget/` only as historical
record, not as active guidance. `.specify/memory/spec.md` no longer points to
011's spec.

## Feature description (as given by the user)

1. Remove or hide the cursor pointer on the attached display.
2. Develop a way to refresh the frontend on the attached display without
   using the terminal.
3. Develop a way to access the terminal when a physical keyboard is
   connected.
4. Change the Now Playing badge label from "MPD" to "Local" for local
   playback.

## Relevant existing architecture (read during Discovery)

- Kiosk stack (per `countertop_streamer_build_guide_option_b_soloist.md`
  Phase 3A, lines ~1268-1379): Raspberry Pi OS Lite, no desktop. Console
  autologin on tty1 launches `cage` (minimal Wayland compositor) running
  Chromium in `--kiosk` mode pointed at `http://127.0.0.1:8000/`. This is
  OS/provisioning (Phase 0/1 equivalent setup), largely outside this repo's
  application code, documented only in the build guide.
- Production frontend build: `backend/web/scripts/build-production.mjs` runs
  esbuild (bundle + minify, no source maps) and writes
  `backend/web/dist/{app.js,app.css,index.html,manifest.json}`. The manifest
  today is `{ files: ["index.html","app.js","app.css"], version: 1 }` with no
  content hash.
- Release gate: `backend/web/scripts/verify-release.mjs` measures raw/gzip
  sizes against checked-in `APPROVED_PRODUCTION_LIMITS` and (optionally) runs
  a production Playwright E2E check.
- Source-agnostic hub/WebSocket: the frontend already maintains a live
  WebSocket/hub connection for Now Playing state (see
  `backend/web/tests/now-playing.spec.js`, `backend/web/app.js`); this is the
  existing transport to reuse for any reload-signal push, per Principle II/III
  (no new transport, no source-specific branching).
- "MPD" today appears as: the internal source id `"mpd"` (used in
  `backend/web/helpers/browse-helpers.js`, `backend/web/helpers/
  playback-helpers.js`, `backend/web/views/home-view.js` for logic/branching)
  and as user-visible label text in views (Now Playing badge, confirmed via
  `backend/web/tests/now-playing.spec.js` references at lines 51-52, 149,
  331, 362, 459, 515). The internal id must not change (data-model/contract
  stability); only display strings change.
- No `*.service`/provisioning scripts are tracked in this repo (confirmed via
  search) — kiosk/OS setup lives only in the build-guide markdown, consistent
  with the constitution's Phase 0/1 scope boundary.

## Locked feature intent (explicitly confirmed by user)

1. **Cursor hiding**: CSS-only. Add `cursor: none` to the kiosk app shell/root
   element so the pointer is always invisible over the page. No idle-tracking
   JS, no Cage/Chromium launch-flag change, no new dependency. Pure frontend
   CSS change, testable with existing frontend test tooling.

2. **Frontend refresh without terminal**: Two parts, both in scope:
   - **Auto-reload on new deploy**: Extend the existing production build
     manifest (`backend/web/scripts/build-production.mjs` output,
     `dist/manifest.json`) with a content hash of the built assets. The
     backend serves/exposes this hash; it compares the hash each connected
     kiosk client last loaded against the current one, and pushes a reload
     signal over the **existing** hub/WebSocket connection when they differ
     (i.e., a new build was deployed). This is deliberately *not* tied to
     every backend process restart, since restarts can also happen for crash
     recovery and must not force a reload mid-playback.
   - **Manual fallback**: An on-screen reload control (e.g., a small
     button/affordance in the UI) that triggers `location.reload()` (or
     equivalent) on demand, independent of the auto-detect path.
   - Both must respect Principle V (no new runtime dependency, no added
     polling loops beyond what the existing WebSocket connection already
     does) and Principle VII (graceful degradation — reload signal failure
     must not break Now Playing functionality).

3. **Terminal access via physical keyboard**: Documentation-only. Update the
   build guide (`countertop_streamer_build_guide_option_b_soloist.md`, Phase
   3A kiosk section) to document how to reach a terminal when a physical
   keyboard is attached (e.g., VT-switch keystroke). No application code, no
   systemd/provisioning script, no repo-tracked config changes for this item.
   This explicitly stays within the constitution's existing Phase 0/1
   out-of-scope boundary.

4. **Badge rename ("MPD" → "Local")**: Replace all user-facing occurrences of
   the "MPD" label (Now Playing badge, and any other view currently showing
   "MPD" as a label, e.g. Home recent-history/Library if applicable) with
   "Local". The internal source id `"mpd"` used for branching/logic in
   `browse-helpers.js`, `playback-helpers.js`, `home-view.js`, and tests is
   **unchanged** — only display strings change.

## Explicit non-goals / scope boundaries

- Do not touch MPD/Subsonic backend behavior, source adapters, backend health
  reporting, or playback application behavior (per `AGENTS.md` /
  constitution carry-forward constraint).
- Do not add deployment tooling beyond what's needed for the manifest
  content-hash + reload-signal (no new CI jobs, no new bundler).
- Do not introduce a new dependency for hashing — prefer Node's built-in
  `node:crypto` (already implicitly available; no new package).
- Do not change the esbuild production-build gate's size-budget behavior;
  this feature does not touch `APPROVED_PRODUCTION_LIMITS`.
- Terminal-access item produces no tracked repo changes other than the build
  guide documentation edit.

## Phase 4 clarification decisions

1. The first deployment uses the existing reload/reboot procedure because the
   legacy frontend cannot report a release identity or handle the new refresh
   instruction. Automatic refresh applies after that bootstrap.
2. Release identities are compared for equality, not order. Any valid mismatch
   is stale, including a rollback to an earlier build.
3. Comparison occurs when the existing live application connection connects or
   reconnects. The documented atomic asset replacement and backend restart
   trigger that reconnect; no polling, file watcher, or deployment signal is
   added.
4. A missing or malformed loaded identity fails open: no automatic refresh is
   sent, playback remains usable, and manual refresh remains available.
5. The display attempts at most one automatic reload for a target release
   during a browser session. A changed target or new browser session permits
   another attempt; manual refresh remains available.

Planning may choose the release-message schema, deterministic hash encoding and
inputs, refresh-control placement, and exact documented VT keystrokes. Those
are implementation/design details bounded by the clarified behavior rather than
remaining product ambiguities.

## Phase 3 artifacts

- Active specification:
  `specs/012-kiosk-refresh-local/spec.md`
- Quality checklist:
  `specs/012-kiosk-refresh-local/checklists/requirements.md`
- Active feature pointer:
  `.specify/feature.json`
- Feature branch created by the mandatory pre-specification hook:
  `012-kiosk-refresh-local`

## Next step

Start a **new session**, switch to **GPT-5.6 (Terra)**, and confirm you want to
proceed to Plan.
