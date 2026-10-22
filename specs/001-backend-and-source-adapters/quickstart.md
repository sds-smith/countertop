# Quickstart: Backend and Source Adapters

## Prerequisites

- Python 3.11 on a development machine or the target Raspberry Pi.
- No live Spotify, Soloist, shairport-sync, or PipeWire service is needed for
  automated checks.
- On the target appliance only, a mode-600 environment file supplies the
  required Spotify client ID and optional paths/URLs. Do not copy its content
  into the repository, tests, or logs.

## Local Verification

```bash
cd backend
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install -e ".[dev]"
pytest
ruff check app tests
ruff format --check app tests
```

Run tests before implementation changes, observe the relevant new test fail,
then implement the smallest behavior that makes it pass. Tests must mock
WebSocket, Spotify, metadata-pipe, filesystem, and subprocess interactions.

## Target-Appliance Smoke Test

After automated checks pass and a local settings file exists:

1. Start the FastAPI service as the documented user systemd service, binding
   its HTTP API to port 8000 on the trusted LAN.
2. Open `/` and `/docs` from a LAN client, then inspect `/api/health`; neither
   must reveal credentials.
3. Confirm a Spotify state event appears on `/ws`, then issue supported control
   requests.
4. Check browse, search, play-by-URI, and queue operations with the authorized
   Spotify account.
5. Start AirPlay, verify metadata/artwork and source arbitration in both
   directions.
6. Restart Soloist and temporarily remove/recreate the AirPlay metadata source;
   verify health/degraded behavior and recovery.
7. Record `free -m` and `pw-top` observations to confirm normal operation
   remains within the Pi's shared resource budget.

Manual target validation is a deployment gate, not a replacement for mocked
automated tests.

## Target Validation Record

Phase 7 implementation environment: Linux development container, 2026-10-22.

- Mocked backend suite: completed in the development environment.
- Ruff lint and format gates: completed in the development environment.
- Raspberry Pi service startup, LAN, and source-restart checks: pending target
  appliance access.
- `free -m` and `pw-top` observations: pending target appliance access.

Record the target run below before merging:

```text
Date / operator:
Service startup and LAN health:
Spotify state/control/browse:
AirPlay metadata/artwork/arbitration:
Soloist restart recovery:
AirPlay metadata restart recovery:
free -m:
pw-top:
Result:
```
