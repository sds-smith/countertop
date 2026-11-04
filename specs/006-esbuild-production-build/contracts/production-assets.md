# Production Asset Delivery Contract

## Configuration

| Name | Values | Default | Effect |
|---|---|---|---|
| `COUNTERTOP_PRODUCTION_ASSETS` | Pydantic boolean values | `false` | Selects the validated generated asset set when true |

`false` serves raw development files from `backend/web/`. `true` selects only
`backend/web/dist/`; it never falls back to development after validation fails.

## Manifest

`backend/web/dist/manifest.json` is UTF-8 JSON with canonical compact
serialization:

```json
{"files":["index.html","app.js","app.css"],"version":1}
```

Startup rejects an absent or invalid manifest, a different version/list, an
unsafe path, or a declared absent/non-regular file.

## Served Paths

| Path | Development | Production |
|---|---|---|
| `/` | `backend/web/index.html` | `dist/index.html` |
| `/assets/app.js` | Raw ES module entry | Bundled/minified asset |
| `/assets/app.css` | Source stylesheet | Bundled/minified stylesheet |
| `/assets/vendor/*` | Existing transitional files before implementation | Not served |
| `/assets/**/*.map` | Not applicable to current sources | Not present or served |
| `/assets/<source-module>.js` | Raw source module | Not served |

The import-map dependency mount exists in development only.

## Production Size Limits

| Asset | Raw limit | Deterministic gzip limit |
|---|---:|---:|
| `app.js` | 33,659 bytes | 12,365 bytes |
| `app.css` | 11,512 bytes | 3,271 bytes |

Release verification measures only generated production assets against these
checked-in limits. A limit increase requires an explicit source-controlled
change; verification never recalculates limits from development sources or
from the output under test.

## Commands

| Command | Contract |
|---|---|
| `npm run build:production` | Creates/replaces a complete valid set or exits non-zero without replacing the prior set |
| `npm run test:e2e` | Runs the existing journey against development source assets |
| `npm run test:e2e:production` | Runs the same journey against built assets |
| `npm run verify:release` | Builds, reports output bytes against checked-in raw/gzip production limits, enforces each limit, and runs production E2E |
