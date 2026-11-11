# Quickstart: Verify Local MPD Provisioning and Home Ordering

## Automated application verification

Run these checks before and after the source-order implementation. The browser
and service data are mocked; do not substitute a real MPD, catalog service, or
Pi for these tests.

```bash
cd /workspaces/countertop/backend/web
npm run test:unit
npm run test:e2e
npm run verify:release
```

Record the four raw/deterministic-gzip measurements printed by
`verify:release`. They must not exceed JavaScript 33,971/12,455 bytes or CSS
15,622/4,135 bytes. The production journey must execute using
`COUNTERTOP_WEB_ASSET_ROOT=dist`, and source maps must be absent from `dist/`.

## Real-hardware MPD verification

These checks apply only after an operator follows the new build-guide section
on a representative Pi. They are not automated test commands.

1. Perform three full reboot cycles without logging in. After the Pi is
   reachable on each cycle, verify the user services and exactly one MPD
   process:

   ```bash
   systemctl --user status pipewire pipewire-pulse wireplumber mpd --no-pager
   pgrep -a mpd
   ```

2. On each cycle, confirm only loopback owns the expected MPD endpoint:

   ```bash
   ss -ltnp | grep ':6600'
   ```

   The listener must show `127.0.0.1:6600`. Inspect `systemctl status mpd
   mpd.socket` as root if a package-managed unit unexpectedly appears active.

3. On each cycle, open Countertop and confirm the existing backend
   health/availability response reports Local as reachable. Select one Local
   catalog track and confirm the existing Subsonic stream-queue flow starts it
   through MPD. The external catalog, credentials, and topology remain
   unchanged.

4. Start Local, then Spotify and AirPlay in turn. Confirm each uses the shared
   PipeWire output and that switching does not report a device-busy failure.
   Use `wpctl status` and `journalctl --user -u mpd -b --no-pager` for bounded
   diagnosis if audio fails.

5. Confirm Home source rows are Spotify, Local, AirPlay. Test representative
   available and unavailable Spotify/Local states: labels, availability text,
   destinations, and disabled AirPlay behavior must remain unchanged.

## Expected evidence

Record three reboot results, listener output, service status, one successful
Local track, Spotify/AirPlay switching, the Home ordering result, and the four
release-size measurements in the deployment record. Do not record credentials,
stream URLs, or catalog tokens.

## Implementation evidence

Automated checks may be recorded from this development workspace. Real-hardware
rows must be completed by an operator on the representative Pi; do not infer
them from mocked tests.

| Check | Result | Evidence |
|---|---|---|
| Unit tests | PASS | `npm run test:unit`: 47 passed |
| Source browser tests | PASS with one flaky retry | Home order/navigation tests passed; the full run had 30 passed, 1 skipped, and an unrelated Local playback timeout that passed immediately when retried |
| Generated-asset browser tests | PASS | `npm run test:e2e:production`: 32 passed, including Home ordering |
| Release gate | BLOCKED by pre-existing baseline overage | JavaScript: 45,213 raw / 15,077 gzip; CSS: 18,326 raw / 4,586 gzip |
| Reboot 1: one daemon, loopback listener, Local playback | PASS | Operator confirmed one `127.0.0.1:6600` MPD listener and successful Local playback |
| Reboot 2: one daemon, loopback listener, Local playback | PASS | Operator confirmed one `127.0.0.1:6600` MPD listener and successful Local playback |
| Reboot 3: one daemon, loopback listener, Local playback | PASS | Operator confirmed one `127.0.0.1:6600` MPD listener and successful Local playback |
| Spotify/AirPlay switching through shared output | PASS | Operator confirmed Local, Spotify, and AirPlay switching without a device-busy failure |

The release measurements exceed the frozen 33,971/12,455 JavaScript and
15,622/4,135 CSS limits. A clean build from `HEAD`, before this feature's
source-order change, produced the same four measurements, so the reorder adds
no bytes but cannot satisfy the currently checked-in gate. Do not raise the
frozen limits as part of this feature; reconcile the stale baseline separately.
