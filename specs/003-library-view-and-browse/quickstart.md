# Quickstart: Library View and Browse Validation

## Dev/CI checks

Run from the repository root after installing the existing frontend
development dependencies:

```bash
cd backend
make check
cd web
npm ci
npm run check
```

Automated tests must mock all Spotify, WebSocket, health, and browser API
traffic. They must not need a Pi, Soloist connection, Spotify credentials, or
internet access.

## Automated acceptance coverage

- Backend unit tests prove approved Spotify artwork is rewritten to an
  `/art/spotify` path and missing/unapproved artwork becomes `null`.
- API contract tests retain the existing browse/search/play/queue shapes and
  suppress upstream detail on errors.
- Node tests prove whitespace search suppression, response normalization, and
  collection/request-state transitions.
- Playwright tests mock Home, Library, Search, play, queue, health, and the
  WebSocket. They cover populated/loading/empty/unavailable states, scoped
  Retry, direct play, track queue confirmation, no request before submit,
  artwork fallback/no remote image request, navigation, preserved live
  Now-Playing controls, 48px named focusable controls, and no overflow at
  800x480 and phone widths.

## Manual Raspberry Pi validation

1. At 800x480, navigate all four destinations without horizontal scrolling.
2. Confirm Home and Library cards are readable and touchable; confirm missing
   artwork uses the local fallback.
3. Submit a physical-keyboard search, Play each result kind, and Queue a track.
4. Stop/restart Soloist and verify the reconnect/health state remains visible
   while any browse view is selected.
5. Inspect `free -m`, `top -o %CPU`, and `pw-top`; confirm browsing does not
   produce audio xruns or unacceptable memory/CPU headroom loss.

## Implementation validation results

Validated on 2026-10-27:

- Backend: 65 mocked tests passed; Ruff lint and format checks passed.
- Frontend: 14 Node unit tests and 11 mocked Playwright scenarios passed;
  ESLint and Prettier checks passed.
- Automated browser traffic remained same-origin. Spotify browse, search,
  play, queue, health, and WebSocket behavior used route/socket mocks only.
- The 800x480 and phone viewport checks reported no horizontal overflow, and
  the implementation adds no dependency, polling loop, or unbounded result
  set beyond the existing plan.
- A target Raspberry Pi snapshot at 16:22 EDT, after approximately 29 minutes
  of uptime, reported load averages of 0.36/0.40/0.29, 395 MiB available of
  905 MiB RAM, 49 MiB of 904 MiB swap in use, 19% root-filesystem use, a
  temperature of 46.2 C, and no firmware throttling (`throttled=0x0`).
- In that snapshot, the backend used approximately 1% CPU and 6.4% memory.
  Soloist used approximately 7.2% CPU and 7.6% memory; Chromium remained the
  largest consumer, as expected for the kiosk.
- Interactive checks in steps 1-4 and `pw-top`/audio-xrun confirmation from
  step 5 were not included in the captured output and remain pending.
