# Quickstart: Validate the Frontend Refactor

Run all commands from `backend/web/`.

1. Record the baseline before modifying browser source:

   ```sh
   wc -c app.js client-core.js
   # Expected baseline: 40773; maximum post-refactor runtime source: 44850.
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

6. Before deployment, manually smoke-test the existing single entry on the Pi:
   connection recovery, supported/unsupported controls, Home/Library/Search,
   detail paging, same-origin artwork fallback, and dim/wake. This is a
   deployment check, not a substitute for the automated mocks.
