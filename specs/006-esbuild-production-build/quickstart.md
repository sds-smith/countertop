# Quickstart: Production Frontend Verification

Run frontend commands from `backend/web/`.

```bash
npm ci
npm run test:unit
npm run test:e2e
npm run build:production
npm run test:e2e:production
npm run verify:release
```

`npm run verify:release` is the required pre-deployment command. It rebuilds
the output, reports generated JavaScript and CSS raw/gzip sizes against the
checked-in approved production limits, enforces each limit, and runs the
existing mocked browser journey against `dist/`.

| Asset | Raw limit | Gzip limit |
|---|---:|---:|
| JavaScript (`app.js`) | 33,659 bytes | 12,365 bytes |
| CSS (`app.css`) | 11,512 bytes | 3,271 bytes |

If verification exceeds a limit, reduce the generated production asset or
make an explicit, justified source-controlled limit change and rerun the full
browser gate. Do not automatically refresh or silently increase a limit.

`npm run build:production` stages and atomically replaces
`backend/web/dist/`. The generated set is exactly `index.html`, `app.js`,
`app.css`, and `manifest.json`; it contains no source maps or raw source
modules. A failed build leaves the previous valid `dist/` unchanged.

Set `COUNTERTOP_PRODUCTION_ASSETS=true` in the existing protected runtime
environment to launch Uvicorn with generated assets. Startup must fail clearly
when `dist/manifest.json` or a declared output is missing; rerun the build
rather than copying files manually or using development assets.

CI runs backend quality checks, frontend development checks, and
`npm run verify:release`. Deployment also retains the existing physical-Pi
acceptance procedure.

## Recorded Quickstart Run

The full sequence above was last run end-to-end on 2026-11-04 from a clean
`npm ci` install:

- `npm run test:unit`: 33/33 passed
- `npm run test:e2e` (development source assets): 15/15 passed
- `npm run build:production`: succeeded, produced `index.html`, `app.js`,
  `app.css`, `manifest.json`
- `npm run test:e2e:production` (built `dist/` assets): 15/15 passed
- `npm run verify:release`: build + size gate + production E2E all passed

Final generated production sizes, matching the checked-in approved limits
exactly:

| Asset | Raw bytes | Gzip bytes | Approved raw limit | Approved gzip limit |
|---|---:|---:|---:|---:|
| `app.js` | 33,659 | 12,365 | 33,659 | 12,365 |
| `app.css` | 11,512 | 3,271 | 11,512 | 3,271 |
