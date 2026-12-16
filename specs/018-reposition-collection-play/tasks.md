# Tasks: Reposition collection Play

**Branch**: `018-reposition-collection-play` | **Plan**: `specs/018-reposition-collection-play/plan.md`

Task format: `- [ ] T001 [P] [US1] Description (files) - satisfies FR-001; depends on T000; makes TT-01 pass`
`[P]` means it can run in parallel (different files, no dependencies).

## Human steps

none.

## Tests prerequisites

none. Existing Node unit-test rendering and Playwright `openWithMocks` infrastructure cover this presentation-only change.

## Test targets

| ID | Requirement | Level | Must verify |
| :-- | :---------- | :---- | :---------- |
| TT-01 | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007 | Node unit view | Render Spotify and Local detail headers. For each rendered header, assert direct children are artwork/fallback, `div.detail-header-copy`, then the existing `.collection-play`; assert the copy contains the existing `h1` and content. With a long collection name, assert the `h1` text and `Play <collection>` aria-label are unmodified. Assert the portrait-ready three-peer hierarchy as the unit-level structural coverage for art → title → Play. Preserve disabled/pending expressions and click callbacks; assert no Play button in loading/unavailable states. Assert the inline-error contract: truthy Spotify `detail.playbackError` and truthy Local `local.message` each render `p.detail-error[role="alert"]` with that value as text. |
| TT-02 | FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 | Playwright browser | For each of the existing mocked Spotify album, Spotify playlist, Local album, and Local playlist fixtures, use a long collection title and test 800x480, 667x375, and 360x760. At 800x480 and 667x375, verify via element bounding boxes that artwork spans the left grid column and the heading is above its sibling Play button in the right column. At 360x760, verify artwork, heading, and Play are visible, non-overlapping, and left-to-right; optionally assert the header uses grid display and the expected column count. Assert only the specified Spotify and Local album/playlist detail headers exhibit the repositioned surface. Do not depend on exact `grid-row` or `grid-column` syntax. Locate Play by its unchanged accessible name, exercise existing success/failure behavior, and let `verify:release` repeat the suite against generated assets. |

## Tasks

### Header presentation

- [x] T001 [US1] [US2] Add `.detail-header-copy` to the existing title/copy `<div>` in both `collectionDetailView` and `localCollectionDetailView`; retain artwork/fallback, copy wrapper, and the existing `collectionPlayButton` as the three direct `.detail-header` children in that order. Do not change public function signatures, button attributes, disabled expressions, callbacks, error markup, source order, or loading/unavailable branches. Confirm the changed view file has no `fetch`, `WebSocket`, `setTimeout`, or `setInterval` outside the relevant `collectionDetailView` and `localCollectionDetailView` symbols. (`backend/web/views/collection-detail-view.js`) - satisfies FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-008; makes TT-01, TT-02 pass
- [x] T002 [US1] [US2] Update only detail-header and `.detail-header-copy` layout rules: at desktop and landscape widths make artwork span the left grid column and place the copy wrapper above its sibling Play button in the right column; at the existing narrow portrait media query use direct art/copy/Play columns. Preserve the existing touch target and add no rules for browse cards or library views. (`backend/web/app.css`) - satisfies FR-001, FR-002, FR-003, FR-006, FR-008; depends on T001; makes TT-02 pass

### Focused verification

- [x] T003 [US1] [US2] Run `NODE_OPTIONS=--max-old-space-size=1536 npm run check` and `NODE_OPTIONS=--max-old-space-size=1536 npm run verify:release` from `backend/web/`; report the JavaScript and CSS raw/gzip results against the unchanged limits, confirm the production Playwright run exercises TT-02, and confirm the changed frontend view and stylesheet files are limited to the Spotify and Local detail-header surface (with no generated `dist/` file in the implementation diff). (`specs/018-reposition-collection-play/tasks.md`) - satisfies FR-007, FR-008, FR-009; depends on T001, T002; makes TT-01, TT-02 pass

## Completion checks

| Success criterion | Verified by |
| :---------------- | :---------- |
| SC-001 | TT-02 at 800x480 and 667x375: each long-title Spotify/Local album/playlist fixture has artwork spanning the left column and a title-over-sibling-Play grouping in the right column. |
| SC-002 | TT-02 at 360x760: each long-title Spotify/Local album/playlist fixture has artwork, heading, and named Play button visible, non-overlapping, and ordered left-to-right. |
| SC-003 | TT-01 preserves accessible names, disabled/pending properties, callbacks, and inline error nodes; TT-02 exercises existing collection-play success/failure journeys. |
| SC-004 | TT-01 and TT-02 both pass through the documented unit/browser suites. |
| SC-005 | T003 records a passing `verify:release` result with raw/gzip outputs at or below the unchanged approved limits. |

## Verification record

| Command | Result |
| :------ | :----- |
| `NODE_OPTIONS=--max-old-space-size=1536 npm run check` | pass: unit suite, source Playwright suite (TT-02 included), lint, and format checks passed. |
| `NODE_OPTIONS=--max-old-space-size=1536 npm run verify:release` | pass: JavaScript 42,004 raw / 14,757 gzip (limits 42,046 / 14,779); CSS 18,241 raw / 4,586 gzip (limits 18,534 / 4,703); production Playwright suite passed 49 tests including TT-02. |

The implementation diff contains only the Spotify/Local detail-header view and stylesheet changes plus this task record and the spec index; it contains no generated `backend/web/dist/` files.
