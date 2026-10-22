# Implementation Plan: Backend and Source Adapters

**Branch**: `001-backend-and-source-adapters` | **Date**: 2026-10-22 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-backend-and-source-adapters/spec.md`

**Note**: This template is filled in by the `/speckit-plan` command. See `.specify/templates/plan-template.md` for the execution workflow.

## Summary

Deliver a lightweight FastAPI backend for the countertop streamer. The service
normalizes Spotify/Soloist and AirPlay state behind a common async source
interface, arbitrates the shared DAC, exposes validated HTTP/WebSocket
interfaces, and provides cached Spotify browse operations. It runs as a
Raspberry Pi user service and has deterministic, test-first coverage with all
external I/O mocked.

## Technical Context

<!--
  ACTION REQUIRED: Replace the content in this section with the technical details
  for the project. The structure here is presented in advisory capacity to guide
  the iteration process.
-->

**Language/Version**: Python 3.11  
**Primary Dependencies**: FastAPI, Uvicorn, Pydantic Settings, Spotipy, websockets  
**Storage**: Local Spotify token cache and transient AirPlay artwork file; bounded in-memory TTL/LRU cache only  
**Testing**: pytest, pytest-asyncio, httpx ASGI transport; unittest.mock for all external I/O  
**Target Platform**: Raspberry Pi OS Bookworm (64-bit Linux) on Raspberry Pi 3B+, plus CI Linux runners  
**Project Type**: Async web service serving a static placeholder page  
**Performance Goals**: State delivery to responsive clients within 3 seconds; source switching and control requests must not block unrelated sources  
**Constraints**: 1 GB shared RAM; no runtime CDN; no source polling; 256-entry bounded cache; 2-second per-WebSocket send timeout; source services may be absent; secret-bearing protocols remain loopback/local  
**Scale/Scope**: One appliance, a few simultaneous LAN UI clients, three source registrations (Spotify, AirPlay, MPD placeholder), and 11 HTTP/WebSocket routes across six interface groups (WebSocket state, control, health, Spotify browse, Spotify commands, artwork/landing)

## Constitution Check

*GATE: Passed before Phase 0 research; re-checked after Phase 1 design.*

| Principle | Design response | Status |
|---|---|---|
| I. Test-first development | Each behavior task creates and observes a failing test before its implementation; protocol, file, subprocess, and Spotify I/O are mocked. | PASS |
| II. Pluggable source abstraction | `Source` owns lifecycle and all transport methods. Hub and API dispatch through source capabilities without provider-specific control branching. | PASS |
| III. Separation of concerns | Adapters translate protocols, Hub arbitrates and broadcasts, Browse owns Spotify Web API/cache, and `main.py` is only transport/lifecycle wiring. | PASS |
| IV. DRY and YAGNI | A reusable bounded cache and shared source contract eliminate duplication. MPD is explicitly a nonfunctional stub; no Phase 3 UI or Phase 4 hardening is included. | PASS |
| V. Lightweight build | Stdlib `asyncio`, `logging`, `OrderedDict`, and `time` implement concurrency/cache behavior. Dependencies are limited to FastAPI runtime requirements and direct protocol clients. Expected memory/CPU impact is quantified against the Pi 3B+ budget via the `free -m`/`pw-top` checks recorded in T042 (quickstart.md). | PASS |
| VI. Secrets and security | Settings load only required configuration, redact nothing by logging no settings, ignore secret files, enforce and test a loopback-only Soloist URL (T006/T007/T021), and expose unauthenticated APIs only on the trusted LAN. | PASS |
| VII. Resilience | Source startup errors are isolated, Soloist reconnects, AirPlay retries missing metadata, malformed events are ignored, and failed/stalled client sends are independently evicted. | PASS |

**Post-design result**: PASS. The design introduces no constitution exception or
complexity requiring tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-backend-and-source-adapters/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)
<!--
  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout
  for this feature. Delete unused options and expand the chosen structure with
  real paths (e.g., apps/admin, packages/something). The delivered plan must
  not include Option labels.
-->

```text
backend/
├── app/
│   ├── __init__.py
│   ├── browse.py
│   ├── config.py
│   ├── hub.py
│   ├── main.py
│   └── sources/
│       ├── __init__.py
│       ├── airplay.py
│       ├── base.py
│       ├── mpd.py
│       └── soloist.py
├── tests/
│   ├── conftest.py
│   ├── contract/
│   └── unit/
├── web/
│   └── index.html
└── pyproject.toml
```

**Structure Decision**: Use one isolated Python web-service project under
`backend/`. This preserves a clean repository root for a later kiosk UI,
keeps adapters one module each, and lets `backend/web/` serve only the Phase 2
placeholder.

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| None | N/A | N/A |

## Implementation Status

Phase 7 implementation completed on 2026-10-22. Tasks T001-T041 are reflected
in the `backend/` service and mocked test suite. The final automated gate passes
with 54 tests plus Ruff lint and format verification. T042 remains an explicit
deployment gate because Raspberry Pi service, audio-source restart,
`free -m`, and `pw-top` checks require the physical target appliance.
