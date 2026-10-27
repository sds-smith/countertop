# Implementation Plan: Now Playing Touch UI

**Branch**: `002-now-playing-touch-ui` | **Date**: 2026-10-27 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `/specs/002-now-playing-touch-ui/spec.md`

## Summary

Replace the placeholder landing page with a responsive, source-agnostic Now
Playing touchscreen and phone remote. A locally vendored Preact ESM runtime
will render normalized `NowPlaying` updates from the existing WebSocket
contract. Small framework-independent client modules will own progress,
capability derivation, reconnect backoff, idle state, and bounded slider
requests so they can be unit-tested with Node's built-in test runner. FastAPI
will serve the static asset directory at `/assets`; it remains authoritative
for playback state, capabilities, health, and control commands.

## Technical Context

**Language/Version**: Python 3.11; browser JavaScript ES modules; Node.js 20+ for dev/CI tooling  
**Primary Dependencies**: Existing FastAPI/Starlette; locally vendored Preact runtime; dev-only Playwright, ESLint, and Prettier  
**Storage**: N/A; client state is in-memory and backend state remains authoritative  
**Testing**: pytest contract test; `node --test` pure-client unit tests; Playwright headless browser smoke tests with mocked HTTP/WebSocket I/O  
**Target Platform**: Chromium kiosk on Raspberry Pi 3B+ (800x480) and modern mobile browsers; Linux dev machine/CI  
**Project Type**: Static browser frontend served by an existing Python web service  
**Performance Goals**: Initial state within 3 seconds; state/control reflection within 1 second; recovery after backend availability within 10 seconds  
**Constraints**: Offline at runtime except trusted-LAN backend; no CDN or bundler; small DOM; 48px controls; no heavy visual effects; external I/O mocked in automated frontend tests  
**Scale/Scope**: One Now Playing route, four user stories, six transport capabilities, one 15-second health poll, and a five-minute idle timeout

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Pre-design gate: PASS**

| Principle | Planned compliance |
|---|---|
| I. Test-first | Each backend static-asset route and client behavior starts with a failing pytest, Node test, or Playwright test. E2E stubs WebSocket and HTTP traffic; no Pi, Soloist, Spotify, or credentials. |
| II. Pluggable source abstraction | UI derives every transport affordance and request solely from `state.can`. Source is presentation-only for the label and AirPlay hint. |
| III. Separation of concerns | FastAPI serves immutable assets; `client-core.js` owns state/transport logic; Preact views render it; the client consumes only published HTTP/WebSocket contracts. |
| IV. DRY & YAGNI | One shared capability/control map and request helper avoid duplication. Browse, search, queues, keyboard, and hardware dimming are excluded. |
| V. Lightweight | No runtime CDN or build pipeline. Preact is a small checked-in ESM asset; Node tooling is dev/CI-only. CSS uses tokens and opacity/transform only; art is fixed-size/lazy. |
| VI. Secrets | Frontend has no credential configuration and displays safe fallback text. It calls relative trusted-LAN paths and does not change Soloist binding or settings. |
| VII. Resilience | Capped reconnect, frozen disconnected state, safe asset/art fallbacks, health polling, and visible availability state are explicitly tested. |

## Project Structure

### Documentation (this feature)

```text
specs/002-now-playing-touch-ui/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── frontend-api.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   └── main.py                    # Existing FastAPI route/static-asset host
├── tests/
│   └── contract/
│       └── test_status_and_static_api.py
└── web/
    ├── index.html                 # Accessible document shell
    ├── app.css                    # Responsive, low-cost visual design
    ├── app.js                     # Preact application and browser lifecycle
    ├── client-core.js             # Pure normalized-state/client logic
    ├── vendor/
    │   ├── preact.module.js       # Checked-in local production ESM runtime
    │   └── hooks.module.js
    ├── package.json               # Dev-only scripts and dependency manifest
    ├── package-lock.json
    ├── eslint.config.js
    ├── .prettierrc.json
    └── tests/
        ├── client-core.test.js    # Node unit tests
        └── now-playing.spec.js    # Playwright mocked-I/O smoke tests
```

**Structure Decision**: Keep the frontend co-located at `backend/web` because
the existing FastAPI service is its deployment host. This adds no second
runtime application or build artifact. Split only the pure logic needed for
direct Node testing; Preact rendering and DOM lifecycle remain in one small
browser entry module.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| Dev-only Playwright/ESLint/Prettier dependencies | Headless browser smoke coverage and required JS lint/format checks cannot be supplied by Python tooling or Node's standard library alone. | Manual Pi checks and `node --check` do not validate touch/DOM behavior, accessibility, or browser WebSocket lifecycle. These packages never ship to the Pi runtime. |

**Post-design gate: PASS** — Research and design retain all pre-design
guarantees. The only backend change is a bounded local static-asset mount and
its contract coverage; no source, hub, authentication, secret, or loopback
behavior changes.

## Implementation Status

Phase 7 automated implementation completed on 2026-10-27. Tasks T001-T035 are
reflected in the bounded FastAPI asset mount, locally vendored Preact frontend,
mocked Node/Playwright coverage, and frontend quality tooling. The final
automated gates pass with 55 backend tests, 10 pure-client tests, 6 mocked
browser tests, ESLint, Prettier, and Ruff checks. T036 remains the explicit
physical Raspberry Pi smoke/performance gate from `quickstart.md`.

Post-deployment Pi validation exposed two backend-contract mismatches: Soloist
reported valid volume telemetry without advertising `set_volume`, and supplied
external Spotify artwork URLs while the browser correctly accepted only
same-origin paths. The remediation derives Soloist volume capability from valid
telemetry and adds a bounded, host-restricted same-origin artwork proxy/cache.
The resulting gate passes with 64 backend tests; T036 remains open until the
updated runtime is redeployed and the physical checks are repeated.
