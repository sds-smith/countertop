# Tasks: Add Search tabs to the Spotify and Local views

**Branch**: `019-add-source-search-tabs` | **Plan**: `specs/019-add-source-search-tabs/plan.md`

Task format: `- [ ] T001 [P] [US1] Description (files) - satisfies FR-001; depends on preceding work; makes TT-01 pass`
`[P]` means it can run in parallel (different files, no dependencies). `[US1]` is optional.

## Human steps

none.

## Tests prerequisites

Create the planned hook and view unit-test modules using the existing Node test runner and Preact test utilities/patterns; fetch and WebSocket remain mocked. No dependency, runner, fixture, or loader change is needed.

## Test targets

| ID | Requirement | Level | Must verify |
| :-- | :---------- | :---- | :---------- |
| TT-01 | FR-005, FR-014 | helper unit | `normalizeSpotifySearch` accepts only tracks/albums/playlists with existing same-origin Spotify artwork rules and rejects malformed grouped payloads. |
| TT-02 | FR-006, FR-014, FR-016 | helper unit | `normalizeLocalSearch` accepts only artists/albums/songs with existing same-origin Local artwork rules, ignores playlists, and rejects malformed grouped payloads. |
| TT-03 | FR-003–005, FR-009–014 | hook unit | Spotify submit trims and fetches only on form callback; whitespace makes no fetch and prompts; loading/success-empty/unavailable/retry/Clear retain or reset the correct state; stale responses do not replace newer/cleared state. |
| TT-04 | FR-003, FR-004, FR-006, FR-008–014, FR-016 | hook unit | Local search has the equivalent submit-only, retained, generic-failure, retry/Clear, and stale-response behavior while using the existing endpoint and no API change. |
| TT-05 | FR-001, FR-003–FR-015 | view unit | Spotify and Local tabs include accessible Search controls and submitted forms; rendering contains no network calls; grouped/non-art fallback states and named Clear/Retry/result actions invoke supplied callbacks. |
| TT-06 | FR-017 | release-script unit | Explicit approved limits remain deterministic policy values; report compares output to baseline/limits and rejects overages after measured values plus documented headroom are set. |
| TT-07 | FR-001–018 | Playwright development and production | At 800x480, mock both endpoints and verify four-item primary nav, physical-keyboard submit, groups/actions, loading/empty/unavailable/retry/no-art, source-scoped retention, Clear, unchanged browse/detail/playback, same-origin-only I/O, and built-asset behavior. |

## Tasks

### Interfaces and contracts

- [x] T000 [P] Publish the frontend Search-tab contract, including unchanged Spotify/Local endpoint usage and the FR-017 measurement follow-up (`specs/019-add-source-search-tabs/contracts/frontend-search-tabs.md`) - satisfies FR-001–018; makes TT-01–TT-07 pass

### Shared search state and normalization

- [ ] T001 [P] Add source-specific grouped search normalizers (`backend/web/helpers/browse-helpers.js`, `backend/web/helpers/local-browse-helpers.js`) - satisfies FR-005, FR-006, FR-009, FR-014, FR-016; makes TT-01, TT-02 pass

### US1 — Search Spotify from its source view

- [ ] T003 [US1] Add retained Spotify search state and submit/retry/Clear I/O callbacks, guarded against stale completions (`backend/web/hooks/use-browse-collections.js`) - satisfies FR-003–005, FR-009–014; depends on T001; makes TT-03 pass

- [ ] T004 [US1] Render the Spotify Search tab, physical-keyboard submitted form, status states, grouped existing card actions, and Clear/Retry controls through view props (`backend/web/views/library-view.js`) - satisfies FR-001, FR-003–FR-015; depends on T003; makes TT-05 pass

### US2 — Search Local from its source view

- [ ] T005 [US2] Add retained Local search state and submit/retry/Clear I/O callbacks, guarded against stale completions, while preserving existing local browse/detail/play behavior (`backend/web/hooks/use-local-browse.js`) - satisfies FR-003, FR-004, FR-006, FR-008–014, FR-016; depends on T001; makes TT-04 pass

- [ ] T006 [US2] Render the Local Search tab and grouped artists/albums/songs using existing artist-detail, collection-detail, and track-play callbacks (`backend/web/views/library-view.js`) - satisfies FR-001, FR-003–FR-015; depends on T005; makes TT-05 pass

### Composition, kiosk presentation, and release policy

- [ ] T007 Wire both extended hook interfaces through the app composer without adding a primary destination or altering non-search routing (`backend/web/app.js`) - satisfies FR-001, FR-002, FR-007, FR-008, FR-011, FR-018; depends on T003, T005; makes TT-07 pass

- [ ] T008 Add responsive search-control/result styling with visible keyboard focus and touch-usable targets at 800x480 (`backend/web/app.css`) - satisfies FR-009, FR-015, FR-018; depends on T004, T006; makes TT-05, TT-07 pass

- [ ] T010 Measure rebuilt production JS/CSS, document small headroom in the release policy, and replace explicit limits with measured approved values (`backend/web/scripts/verify-release.mjs`) - satisfies FR-017; depends on T004, T006, T007, T008; makes TT-06, TT-07 pass

## Completion checks

| Success criterion | Verified by |
| :---------------- | :---------- |
| SC-001 | TT-07 at 800x480 with keyboard submit, labelled tabs/actions, and result activation. |
| SC-002 | TT-01–TT-05 and TT-07 with all endpoint I/O mocked. |
| SC-003 | TT-07 regression journeys plus existing unit coverage. |
| SC-004 | From `backend/`, `make check`; from `backend/web/`, `NODE_OPTIONS=--max-old-space-size=1536 npm run check` and `NODE_OPTIONS=--max-old-space-size=1536 npm run verify:release`; use the repository’s configured command timeout and do not rerun an exhausted cap. |
| SC-005 | TT-06 and `NODE_OPTIONS=--max-old-space-size=1536 npm run verify:release` report measured JS/CSS raw/gzip sizes, baseline deltas, and enforce the post-measurement source-controlled limits. |
