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

## Frontend Production Assets

Run frontend commands from `backend/web/`:

```bash
npm ci
npm run build:production
```

The build bundles and minifies `app.js` and `app.css` into the ignored
`backend/web/dist/` directory, copies the production HTML entry point, and
writes a canonical `manifest.json`. It stages the complete set before replacing
an existing build, so a failed rebuild preserves the last valid output.

Set `COUNTERTOP_PRODUCTION_ASSETS=true` in the protected runtime environment to
serve only the validated files in `dist/`. The backend deliberately refuses to
start if the manifest is missing, malformed, or names an absent output. Rerun
`npm run build:production` to recover; do not copy source modules into `dist/`
or fall back to development assets.

Before deployment, run the mandatory release gate:

```bash
npm run verify:release
```

It rebuilds the assets, reports and enforces JavaScript/CSS raw and gzip limits,
and runs the mocked browser journey against the production output. CI runs the
same command rather than maintaining a separate release path.

## User Service

Install the package in a dedicated virtual environment on the appliance. Store
runtime settings outside the repository in a mode-600 file:

```bash
install -m 600 /dev/null "$HOME/.config/countertop.env"
```

Define `SPOTIFY_CLIENT_ID` there. Set `COUNTERTOP_PRODUCTION_ASSETS=true` for a
deployed build. Other optional settings are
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
