# Tasks: Clean up miscellaneous listener-visible labels in the kiosk UI

**Branch**: `020-cleanup-ui-labels` | **Plan**: `specs/020-cleanup-ui-labels/plan.md`

Task format: `- [ ] T001 [P] [US1] Description (files) - satisfies FR-001; depends on T000; makes TT-01 pass`
`[P]` means it can run in parallel (different files, no dependencies). `[US1]` is optional.

## Human steps

none.

## Tests prerequisites

none. Existing Node unit and Playwright mock infrastructure covers this presentation-only change.

## Test targets

| ID | Requirement | Level | Must verify |
| :--- | :---------- | :---- | :---------- |
| TT-01 | FR-001, FR-009 | unit | `pageHeader("Home")` returns `header.page-header` with exactly one child: `h1` containing `Home`; it renders neither an eyebrow nor a description and accepts no description argument. |
| TT-02 | FR-003–006 | unit | `libraryView` renders `Spotify Library` in browse state and `Search Spotify` in search state without any removed string; `localLibraryView` renders title-only Local browse, artist, and search headings while retaining `Local Library` where applicable. |
| TT-03 | FR-001–007, FR-009 | Playwright | At 800×480, navigate from Home to Spotify and Local, including Spotify Search plus Local artist/search states; page headers contain the required direct headings and none of the four removed strings, while `Library collections`, Local titles, primary navigation, and detail `Back to Library` behavior remain usable. |
| TT-04 | FR-008 | source assertion/unit regression | In `backend/web/tests/shared-view.test.js`, statically assert the changed `views/shared.js`, `views/home-view.js`, and `views/library-view.js` sources contain no `fetch`, `WebSocket`, or timer API; existing view tests continue to exercise supplied callbacks rather than I/O. |
| TT-05 | FR-010–011 | release verification | `npm run verify:release` rebuilds production assets, runs production Playwright coverage, reports JavaScript/CSS raw and gzip sizes relative to the 46,738/15,884 and 18,681/4,661 baselines, and enforces unchanged 47,750/16,300 and 18,900/4,800 limits. |

## Tasks

### Shared header interface and styling

- [x] T001 [US1] Simplify `pageHeader` to its title-only `pageHeader(title)` interface; remove unused eyebrow/description markup and header grid/eyebrow/paragraph CSS while retaining title/header spacing, and preserve the static presentation/no-I/O constraint. (`backend/web/views/shared.js`, `backend/web/app.css`) - satisfies FR-001, FR-008, FR-009; makes TT-01, TT-04, TT-05 pass

### Home and source-library surfaces

- [x] T002 [P] [US1] Remove the obsolete Home description argument while preserving all Home content and callbacks, including the existing role/ARIA names, labels, classes, test IDs, navigation semantics, and DOM behavior required by FR-007. (`backend/web/views/home-view.js`) - satisfies FR-002, FR-006–008; makes TT-03, TT-04, TT-05 pass
- [x] T003 [US1] Update Spotify and Local page-header callers for the title-only interface; use `Spotify Library` for Spotify browse while retaining `Search Spotify`, Local titles, artist title derivation, tabs, callbacks, and the existing role/ARIA names, labels, classes, test IDs, navigation semantics, and DOM behavior required by FR-007. (`backend/web/views/library-view.js`) - satisfies FR-003–008; depends on T001; makes TT-02, TT-03, TT-04, TT-05 pass

### Release verification

- [x] T004 [US1] Run `NODE_OPTIONS=--max-old-space-size=1536 npm run check`, `NODE_OPTIONS=--max-old-space-size=1536 npm run test:e2e`, and `NODE_OPTIONS=--max-old-space-size=1536 npm run verify:release`; report raw/gzip output and deltas against the specified baseline without changing release budgets. - satisfies FR-010, FR-011; depends on T001–T003; makes TT-05 pass

## Completion checks

| Success criterion | Verified by |
| :---------------- | :---------- |
| SC-001 | TT-02 and TT-03 confirm title-only Home, Spotify browse/search, and Local browse/artist/search surfaces contain none of the four removed strings. |
| SC-002 | TT-02 and TT-03 confirm Spotify browse renders `Spotify Library` and Spotify search remains `Search Spotify`. |
| SC-003 | TT-03 confirms retained detail Back label, `Library collections`, Local titles, primary navigation, and existing browser DOM behavior remain usable. |
| SC-004 | T004 records successful `npm run check`, explicit `npm run test:e2e`, and `npm run verify:release` runs. |
| SC-005 | TT-05/T004 report rebuilt JavaScript and CSS raw/gzip sizes and deltas versus baseline, all within unchanged approved limits. |
