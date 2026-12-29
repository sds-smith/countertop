# Countertop Streamer

A self-hosted countertop music streamer for a Raspberry Pi 3B+ and an 800x480
touchscreen. A Python (FastAPI) backend normalizes Spotify (via Soloist),
AirPlay, and MPD/Navidrome into one playback hub and serves a Preact touch UI
to a Chromium kiosk.

## Architecture

Sources (player and protocol I/O) → hub (state aggregation and arbitration) →
HTTP/WebSocket API → Preact frontend. Each layer only depends on the one below
it, and the UI and hub are source-agnostic: they reflect capabilities rather
than branch on source identity. Adapters never import each other or the hub, so
a new source needs one adapter plus a registry change.

The frontend talks only to the same-origin API. It never parses Soloist or
AirPlay wire formats.

## Repository map

- `backend/app/` — FastAPI app and lifespan (`main.py`), source hub (`hub.py`),
  and source adapters in `sources/` (`base.py` is the `Source` interface;
  `soloist.py`, `airplay.py`, `mpd.py`). Also `subsonic.py`, `browse.py`,
  `local_browse.py`, `artwork.py`, `recent_history.py`, and `config.py`.
- `backend/tests/` — `unit/` and `contract/` (HTTP and WebSocket APIs).
- `backend/web/` — Preact UI. `app.js` is the entry; `views/` is presentation,
  `hooks/` is state and I/O, `helpers/` is pure logic. `dist/` is generated
  build output and must not be edited.
- `specs/` — one directory per feature, indexed in `specs/INDEX.md`.
- `countertop_streamer_build_guide_option_b_soloist.md` — appliance
  provisioning and host-affecting setup.

## Requirements

- Python 3.11
- Node 20+
- A local Soloist service, `shairport-sync`, MPD, and a Subsonic/Navidrome
  server for a full appliance. Automated tests need none of these.
