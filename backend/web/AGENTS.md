# Countertop Web UI

Preact touch UI bundled with esbuild. Source of truth for module boundaries:
`specs/005-frontend-separation-concerns/contracts/frontend-module-contract.md`.

## Structure

- `app.js` — entry point; the only intended cross-hook composer. Renders
  `App` into `#app`; `index.html` loads `/assets/app.js` and nothing else.
- `views/` — presentation only. Views accept props and render markup.
- `hooks/` — state and I/O. One hook per concern:
  - `use-playback-connection.js` — WebSocket state, reconnect, health polling
  - `use-transport-controls.js` — capability-gated transport posts and previews
  - `use-browse-collections.js` — Home/Library/Search loads and actions
  - `use-collection-detail.js` — detail fetch, paging, contextual play, Back
  - `use-idle-mode.js` — inactivity interval and wake handling
  - `use-local-browse.js` — local library browsing
- `helpers/` — pure logic, unit-tested (`*-helpers.js`).
- `scripts/` — `build-production.mjs`, `verify-release.mjs`.
- `tests/` — `*.test.js` (node --test) plus `now-playing.spec.js` (Playwright).

When constructing `localLibraryView(local)` props, read `use-local-browse.js`'s
returned object first. The view consumes that object directly (`category`,
`collection`, `detail`, `screen`, `chooseCategory`, search state and
callbacks); do not infer props from older test fixtures.

## Import and I/O rules

- Views and helpers make **no** network calls, construct no `WebSocket`, and
  create no timers. All `fetch`, WebSocket, health polling, and interval work
  lives in hooks. ESLint enforces this boundary as an error for every file in
  `views/` and `helpers/`; `tests/view-boundary.test.js` proves the rule stays
  configured and covers the tree.
- Hooks expose plain values and callbacks; they do not own markup or each
  other's lifecycles (see the per-hook "must not own" table in the contract).
- Views may import helpers and `views/shared.js`. `app.js` composes hooks and
  views; helpers stay dependency-free.
- Fixed wire contracts: WebSocket same-origin `/ws` accepting only
  `{ type: "state", data }`; `GET /api/health`;
  `POST /api/control/{play|pause|next|prev|seek|volume}` via source-agnostic
  capability checks; `/api/spotify/*` browse/detail preserved. Artwork renders
  only same-origin normalized values — never an external host.
- Preserve role/ARIA names, labels, CSS classes, test IDs, and DOM behavior
  exercised by `tests/now-playing.spec.js`.

## Test conventions

- Unit tests: `tests/*.test.js` (node --test), run with `npm run test:unit`.
  Helpers are pure and unit-tested. Run one file with
  `NODE_OPTIONS=--max-old-space-size=1536 timeout 300 node --test tests/<file>.test.js`.
- Browser tests: Playwright `tests/now-playing.spec.js`, run with `npm run test:e2e`; `test:e2e:production` builds, then runs against `dist/` with `COUNTERTOP_WEB_ASSET_ROOT=dist`. Preserve role/ARIA names, labels, CSS classes, test IDs and DOM behavior exercised by that spec.
- Tests mock all network and WebSocket I/O. Renamed accessible names use
  `exact: true` unless substring matching is required; grep the existing suite
  for assertions on the old label and update them in the test stage.
- Before returning DONE, the test stage runs each changed test file, then the
  suite, plus `npm run lint` and `npm run format` for changed files. A fixture,
  locator, or formatting failure is a test defect and must be fixed in the
  test stage, not deferred to implementation.

## Build and release

- Lint/format: `npm run lint`, `npm run format`
- Production build: `npm run build:production` → `dist/` (minified, no source
  maps, `manifest.json`; `dist/` is generated — never edit it)
- Release gate: `npm run verify:release` (rebuilds, enforces raw/gzip budgets,
  e2e on production output)

## Discovery prompts

- Which views or states change? What does it look like on the 800x480 touch kiosk?
- What is the expected effect on the production bundle size?

## Spec requirements

- A change to production web assets must include requirements stating which
  user-visible surfaces change, that production size stays within the existing
  release budget (spec 011), and that behavior is verified against the
  production build.

## Plan requirements

- State the expected effect on the production bundle size against the
  `verify:release` budget. Never propose a new or raised budget.
- Schedule the `Verification` steps, and the Playwright run when views or playback state change.

## Verification

- Run `npm run check` and `npm run verify:release`. If the size budget fails,
  report the sizes and the cause; never raise the budget (that needs a spec,
  see spec 011).
- ESLint enforces the view/helper I/O boundary as an error; warnings do not
  count as enforcement. When a check already catches a defect, wire it into
  the existing lint/test command instead of adding a source-scanning test.

## Review checks

- Views and helpers make no network calls, create no `WebSocket` and no timers.
- Nothing under `dist/` is in the diff.
- `verify:release` passes and the bundle is within the budget (spec 011).
