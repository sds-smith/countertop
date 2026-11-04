# Research: Esbuild Production Build

## Decision: Use a checked-in Node ESM build script with esbuild's API

- **Rationale**: A script can build explicit JS and CSS entry points, create
  deterministic manifest bytes, validate staging, and safely swap directories.
- **Alternatives considered**: esbuild CLI flags alone cannot express the
  manifest and staged replacement transaction. A browser-side build is
  prohibited by the Constitution and Pi resource budget.

## Decision: Bundle Preact for production; use an import map in development

- **Rationale**: Source modules change imports to `preact` and `preact/hooks`.
  esbuild resolves and embeds both at build time. Development maps those
  specifiers to installed `node_modules` files through a dev-only static mount,
  removing the manually copied vendor artifacts.
- **Alternatives considered**: Retaining `web/vendor/` duplicates
  dependencies; a CDN violates offline operation; bundling local development
  violates the required raw-module path.

## Decision: Select production assets with `COUNTERTOP_PRODUCTION_ASSETS`

- **Rationale**: A boolean setting is explicit in a systemd environment and
  easy to construct in tests. `create_app` resolves its static root before
  mounting assets and fails with an actionable error when production output is
  invalid.
- **Alternatives considered**: Inferring production from deployment paths is
  fragile. Falling back to source assets exposes development modules.

## Decision: A canonical manifest declares every served production file

- **Rationale**: `manifest.json` has a fixed key order and exact list
  (`index.html`, `app.js`, `app.css`), allowing startup to prove output
  completeness deterministically.
- **Alternatives considered**: Checking only JS/CSS cannot establish that the
  HTML belongs to the completed build. Timestamps are non-reproducible.

## Decision: Enforce checked-in production limits per asset kind

- **Rationale**: The resource gate governs only bytes deployed to the Pi.
  Verification measures generated `app.js` and `app.css` and compares each
  raw and deterministic `gzip` value with an approved checked-in limit. The
  first deterministic build establishes the initial limits; any increase is
  an explicit source-controlled review decision.
- **Alternatives considered**: Comparing the bundle with first-party
  development sources is asymmetric because the bundle embeds Preact while
  that source measurement excludes it. Including development dependency files
  would still measure a non-production payload. Automatically refreshing a
  limit would make the gate unable to detect production growth.

## Decision: Reuse Playwright with a configurable asset root

- **Rationale**: The existing journey already mocks all API and WebSocket I/O.
  The Playwright static server serves either raw `web/` or `web/dist/` from an
  environment-controlled root, preserving the same assertions.
- **Alternatives considered**: A second smoke suite duplicates behavior and
  risks drift. Source-only verification misses built-output regressions.
