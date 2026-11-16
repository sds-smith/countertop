# Implementation Plan: Kiosk Refresh and Local Label

**Branch**: `012-kiosk-refresh-local` | **Date**: 2026-11-15 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/012-kiosk-refresh-local/spec.md`

## Summary

Make the installed kiosk self-refresh after a frontend release without adding polling, deployment tooling, or a second live transport. The production build derives a deterministic SHA-256 release identity from the generated asset set, puts it in the checked manifest and generated HTML, and continues atomic output publication. The browser reports it through the existing `/ws` connection; the generic Hub instructs only a valid stale client to refresh. Browser-session state permits one automatic reload per target identity; a visible manual control remains available.

The same frontend increment hides the browser cursor through document-wide CSS and maps the internal `mpd` source identifier to the listener label `Local`. Hardware acceptance additionally requires a per-user transparent Xcursor theme because Chromium reload recreates Cage's compositor cursor. The physical-keyboard terminal procedure is documented in the existing tty1/Cage kiosk guide only.

## Technical Context

**Language/Version**: Python 3.11+ backend; Node.js 20+ ESM scripts; modern JavaScript for Chromium 120
**Primary Dependencies**: FastAPI/Starlette, Pydantic, Preact 10, esbuild 0.28, Playwright, Node built-in `crypto`
**Storage**: Atomic filesystem publication of `backend/web/dist/manifest.json` and static assets; browser-session state only for automatic-refresh deduplication
**Testing**: pytest/pytest-asyncio FastAPI contract and unit tests; Node `node:test`; Playwright browser tests; mock all external I/O
**Target Platform**: Raspberry Pi 3B+ Chromium kiosk via Cage on tty1; trusted-LAN FastAPI service
**Project Type**: Static Preact frontend served by Python web service
**Performance Goals**: No new polling, file watching, runtime dependency, or source-specific connection; one small handshake and at most one automatic reload per target identity/browser session
**Constraints**: Offline runtime; source-agnostic Hub; generated-only production assets, no source maps; JS <= 41,100 raw / 14,100 deterministic gzip bytes and CSS <= 17,600 raw / 4,500 deterministic gzip bytes
**Scale/Scope**: One appliance kiosk connection (independent behavior for concurrent connections), four-view UI, current `dist` asset set

**Frontend Build Impact**: `backend/web/app.js`, `app.css`, and `index.html` remain the esbuild/copy entry points. `build-production.mjs` writes only `backend/web/dist/{index.html,app.js,app.css,manifest.json}` through rename-based replacement. The manifest advances to a validated schema containing a SHA-256 release identity; generated HTML exposes the same identity. No source maps are emitted. `verify-release.mjs` retains the checked-in limits above and invokes Playwright against `dist`; repeat builds must be byte-identical, including identity.

## Constitution Check

*GATE: Passed before Phase 0 research; re-checked after Phase 1 design.*

- Principle I: Add failing unit, contract, and Playwright coverage before each implementation change. Use fake WebSocket clients, FastAPI's test client, and Playwright routes rather than live sources or Pi I/O.
- Principle II: The Hub remains source-agnostic. Release comparison accepts client metadata independently of Spotify, AirPlay, and `mpd`; no adapter or source-priority behavior changes.
- Principle III: Browser reload/deduplication, build identity generation, production validation/Hub messaging, and keyboard documentation stay in their respective layers.
- Principle IV: Preserve reconnect, state-snapshot, availability, and transport fallbacks. A malformed/missing identity never triggers refresh. A refresh-send failure cannot prevent the state snapshot attempt or change playback behavior.
- Principle V: esbuild remains the only production bundler. Generated output stays four canonical files without maps. Record before/after raw and deterministic-gzip output from `npm run verify:release`. Expected memory/CPU impact is negligible: the change adds one small handshake message per connection/reconnect, a single `sessionStorage` read/write, and a static transparent cursor file loaded by Cage, with no polling, file watching, runtime process, or new background task.
- Principle VI: Do not read or document secrets. The identity hashes public generated assets only.
- Principle VII: WebSocket loss retains the reconnect UI; manual reload is independent of automatic signaling.

## Project Structure

### Documentation

```text
specs/012-kiosk-refresh-local/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/frontend-refresh-and-kiosk.md
└── tasks.md
```

### Source Code

```text
backend/
├── app/
│   ├── hub.py
│   └── main.py
├── tests/
│   ├── contract/test_status_and_static_api.py
│   ├── contract/test_websocket_api.py
│   └── unit/test_hub.py
└── web/
    ├── app.js
    ├── app.css
    ├── index.html
    ├── hooks/use-playback-connection.js
    ├── views/now-playing-view.js
    ├── scripts/build-production.mjs
    ├── scripts/verify-release.mjs
    └── tests/{build-production.test.js,now-playing.spec.js,verify-release.test.js}

countertop_streamer_build_guide_option_b_soloist.md
```

**Structure Decision**: Keep the existing backend/web split. Identity generation is a build concern, manifest validation and connection admission are service concerns, and reload receipt/UI affordances are frontend concerns. No new package, service, endpoint, or transport is introduced.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| Per-user transparent Xcursor theme | Hardware acceptance proved Cage/Chromium restores its compositor cursor after every browser reload despite computed `cursor: none`; the user approved this narrow provisioning exception | More CSS cannot control the Wayland compositor cursor, automated VT switching is disruptive, and replacing system cursor files is destructive |
