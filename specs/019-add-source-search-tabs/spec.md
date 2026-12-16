# Spec: Add Search tabs to the Spotify and Local views

**Branch**: `019-add-source-search-tabs`

## Intent

# Intent Brief (confirmed)

Feature: Add Search tabs to the Spotify and Local views.

Goal and user value: Let a listener at the kiosk find music by typing a query on a physical keyboard, within whichever source they are browsing, and act on results using the existing card behaviors.

Users and situations: Countertop listener with a physical keyboard attached; used for deliberate lookup beyond saved playlists/albums/artists, while playback continues.

In scope:
- A "Search" tab inside the Spotify view (beside Playlists, Albums) and the Local view (beside Artists, Albums, Playlists); top-level navigation stays exactly Home, Now Playing, Spotify, Local.
- Submit-only search on a physical keyboard; trim input; empty/whitespace submission sends no request and prompts for a phrase.
- Spotify results grouped Tracks, Albums, Playlists; Local results grouped Artists, Albums, Songs — only categories already returned by the existing endpoints.
- Reuse existing card behaviors for results: Spotify track play + queue, album/playlist open/play per current card contracts; Local artist opens artist albums, album/playlist opens detail, song plays.
- Loading, empty, unavailable/retry, no-artwork fallback states consistent with existing browse views; search-scoped Retry, no timed retries.
- Session retention of query and results across tab/navigation changes; explicit Clear control; no new request on revisit.
- Backend changes permitted if required; any API change gets a contract test and a contracts doc under this spec.

Non-scope: On-screen/virtual keyboard; top-level Search destination; new search categories (e.g. local playlists); changes to host MPD/audio/systemd; new source adapters; auto-search-as-you-type.

Constraints: Views/helpers make no network calls (hooks only); same-origin artwork only; no provider errors or credentials exposed; 800x480 touch targets/accessible names/focus; existing release gate runs against built assets. Production JS/CSS budget WILL be increased: implement first, measure output, then set new approved limits in verify-release.mjs with matching test/policy update — existing limits are not a ceiling for this feature.

Success criteria: Search tab present and usable in both views at 800x480 with physical keyboard; grouped results and all states covered by tests (mocks only); existing non-search journeys unchanged; make check, npm run check, and npm run verify:release pass against rebuilt production assets with the new measured limits; raw/gzip sizes reported against the 42,046/14,779 JS and 18,534/4,703 CSS baseline.

Host-affecting actions: none.

Related specs: 011 (removed Search surfaces to fit budget — this reverses that decision and its navigation/release contract); 003 (prior Spotify search interaction contract to restore/adapt); 008 (Local search endpoint and category shape); 006 (release budget mechanism); 004/013/014/017/018 (existing card/detail behaviors to reuse — verify during specify).

Unknowns: Exact revised budget numbers (determined by measurement after implementation); whether Local search needs any backend change for the retained UI states (determined during planning).

## User scenarios

### US1 - Search Spotify from its source view

While browsing Spotify, a listener uses the physical keyboard to submit a phrase in the Spotify Search tab and can act on the grouped music results without interrupting playback.

**Acceptance scenarios**

1. **Given** the listener is in the Spotify view, **when** they select the Search tab, **then** they can enter and submit a search phrase while the top-level navigation remains Home, Now Playing, Spotify, and Local.
2. **Given** a non-empty Spotify phrase is submitted, **when** results are available, **then** Tracks, Albums, and Playlists are presented as separate groups and each result provides its established card behavior.
3. **Given** Spotify search results are visible, **when** the listener changes tabs or navigates away and later returns during the same session, **then** the query and results remain available without another request.

### US2 - Search Local from its source view

While browsing Local, a listener uses the physical keyboard to submit a phrase in the Local Search tab and can open or play the grouped local results using established behaviors.

**Acceptance scenarios**

1. **Given** the listener is in the Local view, **when** they select the Search tab and submit a non-empty phrase, **then** Artists, Albums, and Songs are presented as separate groups when returned by the existing local search capability.
2. **Given** local search results are visible, **when** the listener selects an artist, album, playlist, or song result, **then** the established Local behavior applies: an artist opens that artist's albums, an album or playlist opens its detail, and a song plays.
3. **Given** Local search results are visible, **when** the listener changes tabs or navigates away and later returns during the same session, **then** the query and results remain available without another request.

### US3 - Recover from incomplete or unavailable searches

A listener receives clear, source-scoped feedback for invalid, loading, empty, unavailable, and artwork-missing search states, and can manually retry an unavailable search.

**Acceptance scenarios**

1. **Given** the search field contains only whitespace, **when** the listener submits it, **then** no search request is made and the interface prompts them to enter a phrase.
2. **Given** a non-empty search is in progress, **when** the listener waits for it to complete, **then** a loading state is shown for that search.
3. **Given** a submitted search returns no results, **when** the result state is shown, **then** the interface communicates that no results were found.
4. **Given** a source search is unavailable, **when** its unavailable state is shown, **then** a Retry control retries only that search and no timed retry is initiated.
5. **Given** a result has no artwork, **when** it is displayed, **then** the established no-artwork fallback is used.

## Edge cases

- A submitted phrase has leading or trailing whitespace: the request and retained query use the trimmed phrase.
- The listener revisits a source Search tab after a completed search: the retained result state is shown without an automatic request.
- The listener uses Clear: the retained query and results for that source are removed.
- A result category is not returned by the source: no unsupported category is shown.
- Source or provider failures occur: the interface exposes neither provider error details nor credentials.

## Requirements

### Functional requirements

- **FR-001**: The system MUST provide a Search tab in the Spotify view alongside Playlists and Albums, and in the Local view alongside Artists, Albums, and Playlists.
- **FR-002**: The system MUST keep top-level navigation limited to Home, Now Playing, Spotify, and Local; this exclusivity MUST be checked in frontend navigation source files and automated frontend tests, excluding `specs/`.
- **FR-003**: Each source Search tab MUST accept a query submitted from a physical keyboard and MUST NOT initiate a request solely because input text changes.
- **FR-004**: On submission, the system MUST trim the query; if it is empty after trimming, it MUST make no request and MUST prompt the listener to enter a phrase.
- **FR-005**: Spotify search results MUST group only Tracks, Albums, and Playlists returned by the existing search capability.
- **FR-006**: Local search results MUST group only Artists, Albums, and Songs returned by the existing search capability.
- **FR-007**: Spotify search result actions MUST preserve established behavior: tracks play and can be queued, and albums and playlists provide their existing open and play behavior.
- **FR-008**: Local search result actions MUST preserve established behavior: artists open their albums, albums and playlists open their detail, and songs play.
- **FR-009**: Each source Search tab MUST provide loading, empty-result, unavailable, manual retry, and no-artwork fallback states consistent with its existing browse view.
- **FR-010**: An unavailable search state MUST provide a search-scoped Retry control and MUST NOT schedule timed retries.
- **FR-011**: The system MUST retain each source's submitted trimmed query and completed result state for the browser session across changes of source tab or top-level navigation, and revisiting that Search tab MUST NOT make a new request unless the listener submits a query or uses Retry.
- **FR-012**: Each source Search tab MUST provide an explicit Clear control that removes that source's retained query and results.
- **FR-013**: Search views and helpers MUST make no network calls; network interaction MUST be contained in hooks.
- **FR-014**: Search result artwork MUST be served from the same origin, and source/provider errors and credentials MUST NOT be exposed through the search interface or its API responses.
- **FR-015**: Search controls and result actions MUST remain usable on an 800x480 touch display, have accessible names, and provide an appropriate keyboard focus path for physical-keyboard use.
- **FR-016**: No Local search backend or API change is planned or required based on current code (the UI uses only the categories already returned by `GET /api/local/search` and retains search UI state on the frontend); if planning or implementation later discovers a concrete API change, it MUST have a contract test and a contracts document under `specs/019-add-source-search-tabs/`.
- **FR-017**: The production release gate MUST run against rebuilt production assets and enforce revised approved JavaScript and CSS raw and deterministic-gzip limits set after implementation to the measured sizes plus a small documented headroom, source-controlled in `verify-release.mjs` with matching test/policy updates, and reported against the 42,046/14,779 JS and 18,534/4,703 CSS baseline.
- **FR-018**: Existing non-search Spotify and Local browse, detail, and playback journeys MUST retain their current behavior, verified by their existing or updated automated tests.

### Key entities

- **Search query**: A source-scoped, trimmed phrase submitted by the listener and retained for the browser session until cleared or replaced.
- **Search result set**: The source-scoped grouped results and associated state for a submitted query.
- **Search result**: An existing source item returned in a supported category, rendered with its established artwork fallback and action behavior.

## Out of scope

- On-screen/virtual keyboard.
- Top-level Search destination.
- New search categories (e.g. local playlists).
- Changes to host MPD/audio/systemd.
- New source adapters.
- Auto-search-as-you-type.

## Success criteria

- **SC-001**: At 800x480, a listener using a physical keyboard can locate and submit a phrase from Search tabs in both Spotify and Local views, and can identify and activate the resulting groups and actions.
- **SC-002**: Automated tests using mocks cover Spotify Tracks, Albums, and Playlists; Local Artists, Albums, and Songs; and loading, empty, unavailable/retry, no-artwork, whitespace-query, Clear, and session-retention states.
- **SC-003**: Automated regression coverage confirms non-search Spotify and Local browse, detail, and playback journeys remain unchanged.
- **SC-004**: The backend check, web check, and release verification complete successfully against rebuilt production assets.
- **SC-005**: Release verification reports JavaScript and CSS raw and gzip sizes relative to the 42,046/14,779 JavaScript and 18,534/4,703 CSS baseline bytes, and enforces the newly measured approved limits.

## Assumptions

- Retention is limited to the current browser session and is scoped independently to Spotify and Local.
- Categories with no returned results are not rendered as result groups.
- Existing browse-view conventions determine the exact presentation of loading, empty, unavailable, retry, and no-artwork fallback states.

## Clarifications

1. **Q**: What exact revised JavaScript and CSS raw and gzip production-budget limits should be approved after implementation measurement?
   **A**: The exact revised JavaScript and CSS raw/gzip limits are intentionally unresolved at specify time. Implement first, measure production output with the existing `verify-release` measurement, then set the new approved raw and deterministic-gzip limits to the measured JS/CSS sizes plus a small documented headroom. Do not set a speculative ceiling now; the final numbers must be source-controlled in `verify-release.mjs` with matching test/policy updates and reported against the 42,046/14,779 JS and 18,534/4,703 CSS baseline.
2. **Q**: Does Local search require a backend change to support the retained UI states, and if so, what API contract change is required?
   **A**: No Local search backend change is planned or required based on current code: the UI uses only the categories the existing `GET /api/local/search` already returns (artists, albums, songs; playlists empty), and retained search UI states are frontend state requiring no API change. If planning later discovers a concrete need, any API change must get a contract test and a contracts doc under `specs/019-add-source-search-tabs/`.
