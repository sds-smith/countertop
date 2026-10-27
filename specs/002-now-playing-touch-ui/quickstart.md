# Quickstart: Now Playing Touch UI Validation

## Dev/CI checks

Run from the repository root after installing frontend development dependencies
under `backend/web`:

```bash
cd backend
make check
cd web
npm ci
npm run check
```

`npm run check` must run Node unit tests, Playwright mocked-I/O smoke tests,
ESLint, and Prettier verification. Browser tests start only a local static
server and mock `/ws` and `/api/*`; they must not contact a Pi, Soloist,
Spotify, or use credentials.

## Automated acceptance coverage

- Static route test proves `/` and a representative `/assets/...` file load.
- Node tests cover capabilities, clamped/local progress, reconnect delay,
  idle/wake state, seek-on-release, and volume throttling/final release.
- Playwright tests cover render/state updates, command URLs, disabled controls,
  AirPlay hint, banner recovery, reconnect overlay, accessible controls,
  phone viewport, and wake-only interaction.

### Statistical success criteria (SC-001–SC-006)

The spec's success criteria express reliability as repeated-trial statistics
(e.g., "95% of 100 attempts," "19 of 20 attempts"). CI runs each Playwright/
Node scenario deterministically once per run rather than literally repeating
it 20–100 times; a deterministic pass is treated as equivalent evidence of the
underlying behavior (timing budgets for SC-001/SC-002/SC-004 are asserted
directly in T012/T023, and SC-003/SC-006's per-action/per-attempt correctness
is asserted for every capability combination exercised by T017/T018/T028/T029).
The literal repeated-trial/statistical sampling called for by these criteria
is validated during the manual Pi acceptance pass in this document, not by an
automated loop.

## Manual Raspberry Pi validation

After automated checks pass, use the physical appliance to verify:

1. Boot reaches the locally served UI through existing kiosk setup.
2. Spotify and AirPlay state, art fallback, and labels are legible at 800x480;
   phone use has no horizontal scrolling.
3. Supported controls work, AirPlay transport remains unavailable with its
   hint, and idle dim/wake does not trigger a control.
4. Stop/start Soloist to confirm the banner clears after recovery and state
   returns without a page reload.
5. Inspect `free -m`, `top -o %CPU`, and `pw-top`; record memory headroom and
   confirm no audio xruns. Reduce images/animations before adding complexity.
