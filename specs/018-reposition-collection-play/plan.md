# Plan: Reposition collection Play

**Branch**: `018-reposition-collection-play` | **Spec**: `specs/018-reposition-collection-play/spec.md`

## Summary

Move the existing collection Play control alongside the title/copy in shared Spotify and Local detail headers. At desktop and landscape widths, artwork spans the header's left grid column while `.detail-header-copy` is above its sibling `.collection-play` in the right grid column. At the existing narrow portrait breakpoint, the header becomes a three-column art, copy, Play row. Preserve the existing button component, accessible label, callbacks, state logic, and inline errors; change only view markup, stylesheet layout rules, and focused automated coverage.

## Technical context

- **Affected areas**: `backend/web/views/`, `backend/web/app.css`, and `backend/web/tests/`
- **New dependencies**: none
- **Storage or data changes**: none
- **Performance or resource impact**: no runtime I/O, timers, state, or material bundle-size impact expected; `verify:release` must remain within its existing JavaScript (42,046 raw / 14,779 gzip bytes) and CSS (18,534 raw / 4,703 gzip bytes) limits. No budget change is proposed.

## Rules Check

_GATE: completed before this plan and re-checked against the finished design._

| Rule | Source file | Status (pass / waived / n/a) | Evidence |
| :--- | :---------- | :--------------------------- | :------- |
| Keep source layers and source adapters isolated | `AGENTS.md` | n/a | Frontend presentation-only change; no backend or source files are affected. |
| Do not add speculative abstractions or configuration | `AGENTS.md` | pass | Existing shared collection Play renderer and existing breakpoint are reused. |
| Behavior requires a failing test first; external I/O is mocked | `AGENTS.md` | pass | TT-01 and TT-02 add focused mocked view/browser assertions before implementation. |
| Ship minified generated assets only; never edit `dist/` | `AGENTS.md` | pass | Only source view, stylesheet, and tests are changed; release verification regenerates assets. |
| No CDN, runtime internet, large framework, or dependency | `AGENTS.md` | pass | No dependency or network change. |
| Views and helpers have no I/O; hooks own I/O | `AGENTS.md`, `backend/web/AGENTS.md` | pass | The plan changes only presentation structure and CSS; existing callbacks pass through unchanged. |
| Preserve frontend module boundaries and public UI compatibility | `backend/web/AGENTS.md` | pass | `collectionDetailView` and `localCollectionDetailView` retain their existing public arguments/properties, labels, CSS classes, and callbacks. |
| Preserve role/ARIA names, labels, CSS classes, test IDs, and Playwright DOM behavior | `backend/web/AGENTS.md` | pass | `.collection-play`, `aria-label="Play <collection>"`, button text, and existing error markup are retained and asserted. |
| Test views with mocked network/WebSocket I/O | `backend/web/AGENTS.md` | pass | Browser tests use existing `openWithMocks` interception; unit tests render VNodes without I/O. |
| State the production-size effect; do not raise release budget | `backend/web/AGENTS.md` | pass | CSS/markup-only reordering has no expected material increase; existing limits are recorded above. |
| Schedule `npm run check`, `npm run verify:release`, and Playwright for a view change | `backend/web/AGENTS.md` | pass | T003 schedules the required commands; TT-02 runs under source and generated production assets through `verify:release`. |
| No generated `dist/` file in the diff | `backend/web/AGENTS.md` | pass | `dist/` is absent from Affected files and explicitly excluded from tasks. |
| No API contract change requires a backend contract document | `backend/AGENTS.md` | n/a | No HTTP/WebSocket endpoint, payload, or backend code changes. |

## Decisions

| Decision | Alternatives rejected | Why |
| :------- | :-------------------- | :-- |
| Reuse the existing `collectionPlayButton` renderer as the third direct child of each `.detail-header`; assign `.detail-header-copy` to the existing title/copy `<div>`. | Nest Play in the copy wrapper; duplicate a new header-only button; change hook or callback APIs. | A stable three-child header supports the portrait art → copy → Play grid and places the copy wrapper above its sibling button in the right desktop/landscape column; the existing button preserves text, `aria-label`, disabled/pending state, callback identity, and error behavior. |
| Use `.detail-header-copy` and CSS Grid to control layout. | Source-specific markup/CSS; absolute positioning; JavaScript viewport detection. | Both detail variants already share the same three-child header structure; CSS media queries are responsive, preserve module boundaries, and require no new state. |
| Keep the current desktop/landscape two-column header, with artwork spanning the left column and the copy wrapper above its sibling Play button in the right column. | Make artwork/title/Play three peer columns at all widths. | It delivers art left and title-over-Play to its right while retaining wrap space for long titles. |
| At the existing `max-width: 600px` narrow portrait breakpoint, set `.detail-header` to art / `.detail-header-copy` / Play columns. | Add/change a breakpoint; use viewport orientation scripting. | The spec explicitly adopts the existing portrait breakpoint and prohibits breakpoint changes; the layout has no viewport-dependent behavior beyond CSS. |
| Add focused source and Playwright layout assertions using VNode hierarchy, computed grid placement, and element bounding boxes. | Snapshot-only tests; unit tests that inspect CSS text; manual-only responsive testing. | Unit tests verify the required header VNode structure and preserved behavior; Playwright verifies every Spotify/Local album/playlist fixture with a long title at 800x480, 667x375 landscape, and 360x760 portrait, including generated production assets through the release gate. |
| Modify only `collection-detail-view.js`, `app.css`, and their focused tests. | Change hooks, helpers, APIs, or unrelated cards/styles. | Those paths contain the current control position and styles; this enforces FR-008 and leaves collection-play behavior intact. |

## Affected files

| Path | New / modify | Requirements |
| :--- | :----------- | :----------- |
| `backend/web/views/collection-detail-view.js` | modify | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-008 |
| `backend/web/app.css` | modify | FR-001, FR-002, FR-003, FR-006, FR-008 |
| `backend/web/tests/collection-detail-view.test.js` | modify | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008 |
| `backend/web/tests/now-playing.spec.js` | modify | FR-001, FR-002, FR-003, FR-004, FR-005, FR-007, FR-008, FR-009 |
| `specs/018-reposition-collection-play/plan.md` | new | Planning record |
| `specs/018-reposition-collection-play/tasks.md` | new | Execution and verification record |

## Data model

none.

## Contracts

No API or module-interface contract changes. The existing presentation interfaces remain:

| Public name | Inputs | Result and preserved behavior |
| :---------- | :----- | :---------------------------- |
| `collectionDetailView(detail, artFailed, onArtError, back, loadMore, retry, playEntry, playCollection, playState, playPending)` | Existing Spotify detail state and callbacks | Returns the same Preact detail view. When a header is rendered, it retains exactly one `.collection-play` button with `type="button"`, visible text `Play`, accessible name `Play ${detail.collection.name}`, existing disabled expression (`playState !== "ready" || playPending`), and `playCollection` click callback. |
| `localCollectionDetailView(local)` | Existing Local browse/detail object | Returns the same Preact Local detail view. When a successful header is rendered, it retains exactly one `.collection-play` button with `type="button"`, visible text `Play`, accessible name `Play ${local.detail.collection.name}`, existing disabled expression (`!localCollectionPlayable(detail) || local.playPending`), and the existing first-track contextual `local.play` callback. |

For either renderable detail header, the VNode hierarchy is exactly: `header.detail-header` with direct children (1) artwork `img` or `.detail-art-placeholder`, (2) `div.detail-header-copy` containing the existing eyebrow, `h1`, and any existing count text, and (3) the existing `button.collection-play` when it is rendered. The long-name unit fixture must assert that direct child 2 contains an `h1` whose text is the unmodified long collection name and that direct child 3 retains `aria-label: Play <that long collection name>`.

The inline-error unit contract remains: `collectionDetailView` renders `p.detail-error[role="alert"]` with `detail.playbackError` as its text when `detail.playbackError` is truthy; `localCollectionDetailView` renders `p.detail-error[role="alert"]` with `local.message` as its text when `local.message` is truthy. Neither error state changes whether a successfully rendered header retains its collection Play control.

No earlier contract is replaced.

## Requirement coverage

| Requirement | Addressed in | Verified by (test level) |
| :---------- | :----------- | :----------------------- |
| FR-001 | Shared Spotify header markup and desktop/landscape CSS grid | Unit view + Playwright source/production browser |
| FR-002 | Shared Local header markup and desktop/landscape CSS grid | Unit view + Playwright source/production browser |
| FR-003 | Responsive portrait CSS grid | Unit view + Playwright source/production browser |
| FR-004 | Existing shared button renderer remains unchanged | Unit view + Playwright accessibility locator |
| FR-005 | Existing button callbacks/disabled expressions and error markup remain unchanged | Unit view + existing Playwright collection-play success/failure journeys |
| FR-006 | View-only markup and stylesheet changes | Unit view + static changed-file review |
| FR-007 | Focused Spotify/Local header layout coverage | Unit view + Playwright source/production browser |
| FR-008 | Narrow affected-file list, task boundaries, and changed-surface assertion | Playwright source/production browser + static changed-file review |
| FR-009 | Existing release gate rebuilds and tests generated assets without budget changes | `npm run verify:release` |

## Risks and open items

- Long collection titles could reduce horizontal room at target widths. Every Spotify/Local album/playlist fixture uses a long title at 800x480, 667x375, and 360x760; browser assertions confirm the applicable placement, visibility, and non-overlap.
- CSS Grid source order determines accessible reading order. Artwork remains decorative (`alt=""`/`aria-hidden`), and the heading precedes the Play button in DOM order.
- No open items or waiver approvals.
