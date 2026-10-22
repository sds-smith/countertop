# Countertop Streamer Backend

The backend normalizes local Soloist and AirPlay playback, arbitrates the
shared audio output, and exposes the trusted-LAN HTTP and WebSocket API.

## Development

```bash
python3.11 -m venv .venv
. .venv/bin/activate
python -m pip install -e ".[dev]"
make check
```

Automated tests mock Soloist, Spotify, metadata-pipe, file, and subprocess I/O.
They do not require appliance services or credentials.

## User Service

Install the package in a dedicated virtual environment on the appliance. Store
runtime settings outside the repository in a mode-600 file:

```bash
install -m 600 /dev/null "$HOME/.config/countertop.env"
```

Define `SPOTIFY_CLIENT_ID` there. Optional settings are
`SPOTIFY_REDIRECT_URI`, `SOLOIST_WS`, `SPOTIFY_CACHE_PATH`,
`AIRPLAY_METADATA_PATH`, and `AIRPLAY_ARTWORK_PATH`. Keep `SOLOIST_WS` on a
loopback host. Never put tokens or environment-file contents in source control,
logs, unit files, or command-line arguments.

Example `~/.config/systemd/user/countertop.service`:

```ini
[Unit]
Description=Countertop Streamer backend
After=network-online.target soloist.service shairport-sync.service

[Service]
Type=simple
WorkingDirectory=%h/countertop/backend
EnvironmentFile=%h/.config/countertop.env
ExecStart=%h/countertop/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=2
NoNewPrivileges=true
PrivateTmp=false

[Install]
WantedBy=default.target
```

`PrivateTmp=false` is required because the AirPlay metadata and artwork paths
are shared through `/tmp`. The HTTP API intentionally binds to the trusted LAN;
Soloist remains loopback-only.

```bash
systemctl --user daemon-reload
systemctl --user enable --now countertop
journalctl --user -u countertop -f
```
