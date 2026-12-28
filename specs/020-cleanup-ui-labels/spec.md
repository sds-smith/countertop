# Spec: Clean up miscellaneous listener-visible labels in the kiosk UI

**Branch**: `020-cleanup-ui-labels`

## Intent

Feature: Clean up miscellaneous listener-visible labels in the kiosk UI.

Goal and user value: Remove redundant marketing-style eyebrow/description copy and clarify the Spotify library heading, leaving a quieter, more direct interface.

Users and situations: A listener browsing Home, Spotify, and Local on the 800×480 kiosk.

In scope:
- Remove the "Countertop collection" eyebrow from all page headers (Home, Spotify, Spotify Search, Local, Local Search).
- Remove Home's "Playback, sources, and the latest listening in one place." description.
- Remove Spotify's "Your saved shelves, kept simple." description.
- Remove Local's "Albums, artists, and playlists from your music server." description (all Local sub-states: browse, artist, search).
- Rename the Spotify view heading from "Library" to "Spotify Library".
- Update affected unit and Playwright assertions; verify the production build.

Non-scope: No changes to "Back to Library" in collection detail, the "Library collections" aria-label, Local "Local Library" titles, internal library* state/function names, top-level nav labels, or any backend/API contract. No new layout or styling beyond removing now-unused markup/CSS.

Constraints: Views/helpers stay presentation-only (no I/O). Preserve all other role/ARIA names, test IDs, and DOM behavior exercised by now-playing.spec.js. Production assets must remain within existing approved limits (47,750/16,300 JS, 18,900/4,800 CSS) — no budget raise. Verify against rebuilt production assets via verify:release.

Success criteria: None of the four removed strings appear in any view; Spotify heading reads "Spotify Library"; npm run check, npm run test:e2e, and npm run verify:release pass; raw/gzip sizes reported against the 46,738/15,884 JS and 18,681/4,661 CSS baseline.

Host-affecting actions: none.

Related specs: 012 (label-only precedent and release gate), 019 (current budget baseline), 003 (original Library/Home copy), 009 (Home surface).

Unknowns: Whether the now-empty description row should be dropped from pageHeader entirely or left as an empty paragraph — a layout question to resolve by checking spacing at 800×480.

## User scenarios

### US1 - Browse quieter Home and library surfaces

A listener moves among Home, Spotify, Spotify Search, Local browse, Local artist, and Local Search on the 800×480 kiosk and sees direct page headings without redundant marketing copy.

**Acceptance scenarios**

1. **Given** the listener is on Home, **when** the page header renders, **then** it does not display the "Countertop collection" eyebrow or Home description.
2. **Given** the listener is on Spotify, **when** the page header renders, **then** it displays "Spotify Library" and does not display the "Countertop collection" eyebrow or Spotify description. Spotify Search retains its "Search Spotify" heading while the eyebrow and description are removed.
3. **Given** the listener is in Local browse, artist, or search, **when** the page header renders, **then** it does not display the "Countertop collection" eyebrow or Local description while retaining the Local Library title.

## Requirements

### Functional requirements

- **FR-001**: The kiosk UI MUST remove the listener-visible "Countertop collection" eyebrow from the Home, Spotify, Spotify Search, Local browse, Local artist, and Local Search page headers.
- **FR-002**: The kiosk UI MUST remove the listener-visible Home description "Playback, sources, and the latest listening in one place.".
- **FR-003**: The kiosk UI MUST remove the listener-visible Spotify description "Your saved shelves, kept simple.".
- **FR-004**: The kiosk UI MUST remove the listener-visible Local description "Albums, artists, and playlists from your music server." from Local browse, artist, and search states.
- **FR-005**: The Spotify browse surface MUST display the heading "Spotify Library" in place of "Library"; the Spotify Search surface MUST retain its "Search Spotify" heading.
- **FR-006**: The four removed strings MUST be absent from rendered kiosk UI views and kiosk UI view source files; unit and Playwright assertions MUST verify that absence. `specs/` is exempt because it records feature history.
- **FR-007**: The change MUST preserve "Back to Library" in collection detail, the "Library collections" aria-label, Local "Local Library" titles, internal `library*` state and function names, top-level navigation labels, and all other role/ARIA names, test IDs, and DOM behavior exercised by `backend/web/tests/now-playing.spec.js`.
- **FR-008**: Views and helpers affected by this change MUST remain presentation-only and MUST not make network calls, create WebSockets, or create timers.
- **FR-009**: `pageHeader` MUST render only the title, removing the now-empty description row along with its now-unused markup and CSS styles.
- **FR-010**: Production web assets MUST remain within the existing raw/gzip limits of 47,750/16,300 bytes for JavaScript and 18,900/4,800 bytes for CSS, without increasing a budget.
- **FR-011**: The change MUST be verified against rebuilt production assets through the existing release verification.

## Out of scope

No changes to "Back to Library" in collection detail, the "Library collections" aria-label, Local "Local Library" titles, internal library* state/function names, top-level nav labels, or any backend/API contract. No new layout or styling beyond removing now-unused markup/CSS.

## Success criteria

- **SC-001**: On the Home, Spotify, Spotify Search, Local browse, Local artist, and Local Search kiosk surfaces, none of the four removed strings is displayed.
- **SC-002**: The Spotify browse surface displays "Spotify Library" as its page heading, while Spotify Search retains "Search Spotify".
- **SC-003**: The affected UI continues to preserve the explicitly retained labels, aria-label, navigation labels, and tested DOM behavior.
- **SC-004**: The web unit/lint/format check, browser end-to-end suite, and release verification complete successfully against rebuilt production assets.
- **SC-005**: The rebuilt production JavaScript and CSS asset raw and gzip sizes remain at or below their existing approved limits and are reported relative to the 46,738/15,884-byte JavaScript and 18,681/4,661-byte CSS baseline.

## Assumptions

- No host configuration, backend behavior, API contract, or data model changes are needed.

## Clarifications

- **Q**: Should the now-empty description row be removed from `pageHeader`, or retained as an empty paragraph?
  **A**: Remove the row. Render only the title in `pageHeader` and remove now-unused description markup/styles.
- **Q**: Should the Spotify Search heading also become "Spotify Library"?
  **A**: No. Only the Spotify browse heading changes; Spotify Search retains "Search Spotify".
- **Q**: How should the removal checks treat test assertions and the renamed Spotify heading?
  **A**: Four strings are removed; unit and Playwright assertions must verify their absence. "Library" is renamed rather than removed, and assertions may contain the removed strings for that purpose.
