# Implementation Plan: Frontend Separation of Concerns

**Branch**: `005-frontend-separation-concerns` | **Date**: 2026-10-28 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/005-frontend-separation-concerns/spec.md`

## Summary

Replace the monolithic browser `App` implementation with native ES modules
organized around cohesive state hooks, screen views, and pure helpers. Preserve
all current UI behavior and backend contracts: `app.js` stays the sole static
module bootstrap and composition root, while each concern owns only its state,
side effects, actions, or presentation. No backend, provider, CSS, runtime
dependency, or startup-path changes are planned.

## Technical Context

**Language/Version**: JavaScript ES modules; Node.js >=20 for test tooling  
**Primary Dependencies**: Vendored Preact 10.27.2 and Preact hooks; no additions  
**Storage**: N/A; browser-only ephemeral Preact state  
**Testing**: Node built-in test runner for pure helpers; Playwright 1.56.1 browser journeys with in-page fetch/WebSocket mocks  
**Target Platform**: Chromium kiosk on Raspberry Pi 3B+ (800x480), served by Starlette static assets  
**Project Type**: Existing static frontend within a Python web application  
**Performance Goals**: Preserve current interaction/loading behavior; runtime first-party browser JavaScript <=44,850 bytes (110% of the 40,773-byte `app.js` + `client-core.js` baseline)  
**Constraints**: Native browser modules only; one `/assets/app.js` entry; no build pipeline, new dependencies, backend/API contract, external I/O in tests, external artwork requests, or secret exposure  
**Scale/Scope**: One Preact composition root; five concern hooks, five route views, shared presentation components, and concern-aligned pure helpers/tests

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Plan compliance |
|---|---|
| I. Test-First Development | Split and run the existing pure-helper assertions before moving production helpers. Add focused regression coverage before each extracted behavior whose test does not already prove its contract. Keep all browser I/O mocked through the existing Playwright harness. |
| II. Pluggable Source Abstraction | Transport derives every enabled control from `playback.can` through `maySend`; it does not branch on provider identity. The existing AirPlay informational message remains presentation-only and derives from capabilities. |
| III. Separation of Concerns | Hooks own connection, transport, browse, detail, and idle state/action boundaries. Views own markup only. Helpers own validation, state transitions, and formatting. `app.js` only composes these public interfaces. |
| IV. DRY & YAGNI | Reuse a small shared view module for repeated state panels/cards/headers/control buttons. Do not add a router, global store, fetch client, TypeScript, or provider abstraction. |
| V. Lightweight & Resource-Conscious Builds | Keep Preact and native ES modules; add no runtime dependency or bundler. Measure runtime source JavaScript against the explicit 44,850-byte ceiling and preserve interval, reconnect, and throttling behavior. |
| VI. Secrets & Security Discipline | Preserve same-origin artwork normalization and generic UI errors. Do not read secrets, change bindings, expose provider failures, or introduce remote assets. |
| VII. Resilience & Graceful Degradation | Preserve WebSocket reconnection, health fallback, loading/unavailable/empty states, request de-duplication, stale-request guards, and idle wake behavior. |

**Gate result (pre-design): PASS.** No constitution exception or complexity
justification is required.

## Project Structure

### Documentation (this feature)

```text
specs/005-frontend-separation-concerns/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   └── frontend-module-contract.md
└── tasks.md
```

### Source Code (repository root)

```text
backend/
├── app/
│   └── main.py                         # unchanged static mount/API contracts
└── web/
    ├── app.js                          # sole bootstrap and composition root
    ├── hooks/
    │   ├── use-playback-connection.js  # WebSocket, health polling, live state
    │   ├── use-transport-controls.js   # capability-gated transport actions
    │   ├── use-browse-collections.js   # Home/Library/Search state and actions
    │   ├── use-collection-detail.js    # drill-down, paging, contextual play
    │   └── use-idle-mode.js            # activity timer, dimming, wake state
    ├── helpers/
    │   ├── playback-helpers.js         # playback normalization/progress/capabilities
    │   ├── browse-helpers.js           # browse/search normalization and transitions
    │   ├── detail-helpers.js           # detail normalization and transitions
    │   ├── idle-helpers.js             # idle-mode transition rules
    │   └── shared-helpers.js           # clamp, formatTime, shared constants
    ├── views/
    │   ├── shared.js                   # reusable markup helpers
    │   ├── navigation-view.js
    │   ├── now-playing-view.js
    │   ├── home-view.js
    │   ├── library-view.js
    │   ├── search-view.js
    │   ├── collection-detail-view.js
    │   └── idle-overlay-view.js
    ├── tests/
    │   ├── playback-helpers.test.js
    │   ├── browse-helpers.test.js
    │   ├── detail-helpers.test.js
    │   ├── idle-helpers.test.js
    │   └── now-playing.spec.js         # retained browser-level regression journeys
    ├── package.json                    # scripts expanded for nested files
    ├── eslint.config.js
    ├── index.html                      # unchanged /assets/app.js entry
    └── vendor/                         # unchanged vendored Preact
```

**Structure Decision**: Use concern-named `hooks/`, `helpers/`, and `views/`
directories under the existing `backend/web/` static root. This makes
ownership discoverable without changing how Starlette serves native modules.
Views receive data/actions as props and have no fetch, WebSocket, or timer
ownership. The hook modules can share only explicit public values/actions
through `app.js`, preventing hidden cross-concern dependencies.

## Implementation Sequence

1. Establish the runtime-size baseline (40,773 bytes, maximum 44,850 bytes)
   and make Node/ESLint/Prettier scripts discover nested modules and tests.
2. Partition pure helpers and move their existing assertions into
   concern-aligned test files first; keep results and imports behaviorally
   identical.
3. Extract stateful hooks one concern at a time, retaining request guards,
   cleanup, capability checks, and public action semantics.
4. Extract reusable presentation helpers and one screen view at a time; keep
   the existing DOM roles, labels, test IDs, strings, and CSS classes unless a
   current test proves an equivalent selector.
5. Reduce `app.js` to composition: route state, concern-hook wiring, screen
   selection, overlays, and the existing `render(h(App), ...)` bootstrap.
6. Run unit, browser, lint, format, and size checks; compare against the
   baseline and perform the documented Pi hardware smoke check separately.

## Post-Design Constitution Check

**PASS.** The selected native-module layout preserves the architecture's
source-agnostic control contract, test-first workflow, mocked external I/O,
same-origin validation, single static bootstrap, and Pi budget. Native module
requests replace no existing logic and add no runtime dependency; source bytes
are capped before merge. No exception is needed.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |
