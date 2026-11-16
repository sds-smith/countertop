# Quickstart: Validate Kiosk Refresh and Local Label

## Production asset baseline

Pre-change `npm run verify:release` measurement:

```text
javascript: output 41037 raw / 14041 gzip bytes; approved limit 41100 raw / 14100 gzip bytes
css: output 17536 raw / 4434 gzip bytes; approved limit 17600 raw / 4500 gzip bytes
```

The pre-change generated `dist` inventory contains exactly four files:

```text
app.css       17536 bytes
app.js        41037 bytes
index.html      659 bytes
manifest.json    56 bytes
```

The size measurement and production build completed. Browser verification could
not start in the implementation environment because Playwright's ARM64 Chromium
binary was not installed; final verification must rerun this gate after the
browser is available.

Post-change `npm run verify:release` measurement:

```text
javascript: output 40268 raw / 14072 gzip bytes; approved limit 41100 raw / 14100 gzip bytes
css: output 17505 raw / 4435 gzip bytes; approved limit 17600 raw / 4500 gzip bytes
```

The post-change release contains only `index.html`, `app.js`, `app.css`, and
manifest schema v2, with no source maps. The automated implementation gates
completed with 48 frontend unit tests, 34 production Playwright tests, and 139
backend tests passing; frontend/backend lint and format checks also pass.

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

**Status**: Failed acceptance run; remediation pending retest. On the physical
Pi, `Reload display` passed, but the pointer remained visible and
`Ctrl`+`Alt`+`F2` did not switch to tty2. The VT failure exposed a missing Cage
`-s` option: Cage disables VT-switch key bindings unless explicitly enabled.
The cursor check also needs to cover the complete document, not only descendants
of the application shell.

Remediation applied after this run:

- Cursor suppression now covers `html`, `body`, and every body descendant.
- The documented Cage launch is `cage -s -- ...`; existing installations must
  add `-s` to the `exec cage` line in `~/.bash_profile` and reboot.
- If keyboard switching still fails, use the guide's `chvt` and
  `getty@tty2` checks to distinguish keyboard/Cage configuration from tty
  availability.
- The VT round-trip hid the pointer, but `Reload display` restored it. Cage
  0.3.1 was confirmed, and the user approved the guide's per-user transparent
  Xcursor theme as the durable compositor-level remediation.
- Hardware retest passed after adding the per-user `default` theme alias:
  the pointer is hidden after boot and remains hidden after both `Reload
  display` and a tty2/tty1 VT round-trip. Touch and the remaining full
  acceptance sequence must still be confirmed before closing T029.

1. For the first refresh-capable deployment, use the existing Chromium reload/reboot procedure. On a later deploy, a stale kiosk refreshes through WebSocket reconnect; a current kiosk does not refresh after only a backend restart.
2. Use `Reload display` from Home, Now Playing, Spotify, and Local, including without an automatic signal.
3. Confirm pointer movement shows no cursor. Start local playback and confirm Now Playing/recent badges say `Local`, while Spotify and AirPlay behavior stays unchanged.
4. With a physical keyboard, use `Ctrl`+`Alt`+`F2`, then `Ctrl`+`Alt`+`F1`; do not imply touchscreen-only terminal access.
