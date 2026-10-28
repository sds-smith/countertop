# Quickstart: Validate the Frontend Refactor

Run all commands from `backend/web/`.

Module ownership boundaries are authoritative in
[`contracts/frontend-module-contract.md`](./contracts/frontend-module-contract.md);
production files intentionally omit restated boundary comments to stay
within the runtime JavaScript budget below.

1. Record the baseline before modifying browser source:

   ```sh
   wc -c app.js client-core.js
   # Expected baseline: 40773; maximum post-refactor runtime source: 44850.
   ```

   Measure production runtime JavaScript (excluding `tests/`, `vendor/`,
   `node_modules/`, and configs) at any point with:

   ```sh
   find . \( -path ./node_modules -o -path ./vendor -o -path ./tests \
     -o -path ./playwright-report -o -path ./test-results \) -prune \
     -o -name "*.js" -print | xargs wc -c | tail -1
   ```

2. Work test-first: move/create the focused helper test, run it to verify its
   current behavior, then move the production helper and make the test pass.

   ```sh
   npm run test:unit
   ```

3. Run mocked listener journeys. This starts only the local Playwright static
   server and uses test-provided fetch/WebSocket responses.

   ```sh
   npm run test:e2e
   ```

4. Validate all frontend checks:

   ```sh
   npm run check
   ```

5. Measure browser runtime JavaScript after extraction. Sum only production
   files under `hooks/`, `helpers/`, `views/`, and `app.js`; exclude
   `tests/`, `vendor/`, `node_modules/`, and configs. The total must be
   `<= 44850` bytes.

   Measured post-refactor total: **44,773 bytes** (within the 44,850-byte
   ceiling). Per-module breakdown (bytes):

   | Module | Bytes |
   |---|---|
   | `helpers/idle-helpers.js` | 389 |
   | `views/navigation-view.js` | 506 |
   | `helpers/shared-helpers.js` | 573 |
   | `views/idle-overlay-view.js` | 578 |
   | `views/home-view.js` | 872 |
   | `views/library-view.js` | 1,239 |
   | `views/search-view.js` | 1,590 |
   | `hooks/use-idle-mode.js` | 1,706 |
   | `helpers/browse-helpers.js` | 1,807 |
   | `hooks/use-transport-controls.js` | 2,372 |
   | `hooks/use-playback-connection.js` | 2,770 |
   | `helpers/playback-helpers.js` | 2,887 |
   | `app.js` | 3,175 |
   | `views/collection-detail-view.js` | 3,671 |
   | `hooks/use-collection-detail.js` | 3,704 |
   | `views/shared.js` | 3,974 |
   | `views/now-playing-view.js` | 3,995 |
   | `helpers/detail-helpers.js` | 4,193 |
   | `hooks/use-browse-collections.js` | 4,772 |
   | **Total** | **44,773** |

6. Before deployment, manually smoke-test the existing single entry on the Pi:
   connection recovery, supported/unsupported controls, Home/Library/Search,
   detail paging, same-origin artwork fallback, and dim/wake. This is a
   deployment check, not a substitute for the automated mocks.
