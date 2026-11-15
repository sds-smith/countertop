# Quickstart: Validate Kiosk Refresh and Local Label

## Test-first sequence

1. Add failing Node tests for deterministic IDs, manifest/HTML agreement, and mismatches before editing the builder.
2. Add failing pytest Hub/WebSocket tests for current, stale, rollback, missing, malformed, and failed refresh delivery before backend changes.
3. Add failing Playwright tests for handshake emission, one automatic reload per target, manual reload, cursor suppression, and `Local` labels before frontend changes.

## Automated verification

```bash
cd /workspaces/countertop/backend/web
npm run test:unit
npm run test:e2e:production
npm run lint
npm run format
npm run verify:release

cd /workspaces/countertop/backend
pytest tests/unit/test_hub.py tests/contract/test_websocket_api.py tests/contract/test_status_and_static_api.py
```

Record the raw/gzip output reported by `npm run verify:release`; it must remain within JS 41,100 / 14,100 and CSS 17,600 / 4,500 bytes. Confirm two unchanged builds produce byte-identical `dist` files and the same identity.

## Manual Pi acceptance

1. For the first refresh-capable deployment, use the existing Chromium reload/reboot procedure. On a later deploy, a stale kiosk refreshes through WebSocket reconnect; a current kiosk does not refresh after only a backend restart.
2. Use `Reload display` from Home, Now Playing, Spotify, and Local, including without an automatic signal.
3. Confirm pointer movement shows no cursor. Start local playback and confirm Now Playing/recent badges say `Local`, while Spotify and AirPlay behavior stays unchanged.
4. With a physical keyboard, use `Ctrl`+`Alt`+`F2`, then `Ctrl`+`Alt`+`F1`; do not imply touchscreen-only terminal access.
