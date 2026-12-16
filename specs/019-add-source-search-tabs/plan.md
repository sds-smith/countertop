# Plan: Add Search tabs to the Spotify and Local views

**Branch**: `019-add-source-search-tabs` | **Spec**: `specs/019-add-source-search-tabs/spec.md`

## Summary

Add a source-scoped Search tab to the existing Spotify Library and Local Library tab sets without changing the four-item primary navigation. Extend the two existing browse hooks with submitted-query search state and same-origin fetches; keep the views presentational and reuse existing card actions, normalization, and artwork fallbacks. Search results remain in browser memory until explicitly cleared, and retry only repeats the retained query. Measure rebuilt production output after implementation, record the measured sizes against the stated baseline, and set source-controlled limits with documented small headroom as required by this feature.

## Technical context

- **Affected areas**: `backend/web/` only; `app.js` composes the extended hooks and existing library views, hooks own fetches, helpers normalize search payloads, and `verify-release.mjs` retains release policy.
- **New dependencies**: none.
- **Storage or data changes**: browser-session in-memory state only: one retained search state per source. No backend, HTTP, WebSocket, or persistent-storage change.
- **Performance or resource impact**: one fetch per non-empty form submission or explicit Retry, no polling or timers. The UI adds retained result arrays bounded by the existing Spotify (10/category) and Local (20 artists/albums, 50 songs) endpoint limits. Production JS/CSS are expected to increase from the current 42,046/14,779 JS and 18,534/4,703 CSS raw/gzip baseline; final policy limits are measured after implementation and include documented small headroom.

## Rules Check

_Rechecked against the finished design before deriving tasks._

| Rule | Source file | Status (pass / waived / n/a) | Evidence |
| :--- | :---------- | :--------------------------- | :------- |
| Sources → hub → API → frontend layering | `AGENTS.md` | pass | Frontend consumes only existing same-origin endpoints; no backend-layer change. |
| Shared logic is extracted rather than copied | `AGENTS.md` | pass | Source-specific hook behavior shares helper-level normalizers and the existing card/action functions; only differing response shapes remain in their owning hooks. |
| Mock external I/O; automated coverage is required | `AGENTS.md` | pass | Unit and Playwright tests mock fetch/WebSocket; no hardware or provider access. |
| No CDN, runtime internet, large framework, or new bundler | `AGENTS.md` | pass | No dependency or build-tool change. |
| Views/helpers contain no network, WebSocket, or timer work; hooks own I/O | `AGENTS.md`, `backend/web/AGENTS.md` | pass | `submitSearch`/`retrySearch` are hook callbacks; views receive state and callbacks only. |
| Same-origin artwork; no credentials/provider errors surfaced | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Existing source-specific normalizers accept only `/art/spotify?` or `/art/local/`; hooks turn failures into generic unavailable state. |
| Bounded resource use | `AGENTS.md` | pass | Submit-only fetches; no timed retry, polling, cache, or background task; endpoint result limits bound retained data. |
| Do not edit generated `dist/`, caches, or lockfile | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Plan changes source files and test files only; release commands regenerate `dist/` outside the intended diff. |
| Preserve source-agnostic transport behavior | `AGENTS.md` | pass | Existing Spotify and Local result actions call their existing source-owned callbacks; generic transport is unchanged. |
| `app.js` is the cross-hook composer; hooks do not own markup or other lifecycles | `backend/web/AGENTS.md` | pass | `app.js` continues composition, while each existing browse hook owns only its own search state/I/O. |
| Preserve existing exercised role/ARIA names, classes, test IDs, and DOM behavior | `backend/web/AGENTS.md` | pass | Existing browse controls remain; new tabs/forms/actions receive stable accessible names and are covered in browser tests. |
| Production assets are minified, source-map-free generated output | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Existing build entry points and release gate remain in use. |
| State expected production-budget effect and do not silently raise policy | `backend/web/AGENTS.md` | pass | Expected increase is stated above; FR-017 explicitly authorizes post-measurement, source-controlled revised limits and matching test update. |
| Schedule `npm run check`, `npm run verify:release`, and Playwright for view changes | `backend/web/AGENTS.md` | pass | Completion checks schedule all three, including production Playwright via the release gate. |
| API changes name a contract document and contract test | `backend/AGENTS.md` | n/a | FR-016 and code inspection confirm existing endpoint shapes suffice; no API change is planned. |
| Run backend verification for backend changes | `backend/AGENTS.md` | n/a | No backend file changes are planned. |

## Decisions

| Decision | Alternatives rejected | Why |
| :------- | :-------------------- | :-- |
| Extend `useBrowseCollections` and `useLocalBrowse` rather than introduce a third search hook | A shared cross-source hook; search state in views; app-level fetches | Existing hooks already own their respective browse I/O and actions. Keeping source response differences there preserves module ownership and avoids view/network coupling. |
| Keep submitted search state in each hook for the mounted `App` lifetime | URL query state; `sessionStorage`; refetching on tab activation | This exactly supplies in-session, source-independent retention with no extra persistence/privacy surface and no revisit request. |
| Use a controlled source-search form in `library-view.js` | Input-change fetch; top-level Search navigation; a new view module | Native form submission supports physical keyboards, prevents auto-search, preserves four primary destinations, and keeps the feature near existing tabs. |
| Normalize local grouped responses in `local-browse-helpers.js` and Spotify grouped responses in `browse-helpers.js` | Trust provider-shaped data in a view; modify backend schemas | Existing endpoint contracts already return the required categories. Source-specific normalizers maintain same-origin artwork and malformed-payload rejection at the frontend boundary. |
| Reuse existing card callbacks per item kind | New search-only playback endpoints or specialized cards | Existing Spotify `performAction`/`openDetail` and Local `openDetail`/`play` implement the required playback/detail contracts. |
| Omit result groups with zero returned items | Empty headings for every supported category | The spec assumption says categories with no returned results are not rendered; a total-empty result gets one explicit no-results state. |
| Keep no backend or API contract change | Add a retention parameter or alter local search response | `GET /api/spotify/search` and `GET /api/local/search` already supply all allowed result categories; UI retention is client state. |
| Revise limits only after implementation measurement | Preselect a speculative ceiling; leave the old limits and fail release verification | FR-017 resolves the otherwise conflicting historical budget rule by requiring measured output plus documented small headroom and matching policy tests. |

## Affected files

| Path | New / modify | Requirements |
| :--- | :----------- | :----------- |
| `backend/web/app.js` | modify | FR-001, FR-002, FR-007, FR-008, FR-018 |
| `backend/web/hooks/use-browse-collections.js` | modify | FR-003–005, FR-007, FR-009–014 |
| `backend/web/hooks/use-local-browse.js` | modify | FR-003, FR-004, FR-006, FR-008–014, FR-016 |
| `backend/web/hooks/use-source-search.js` | new | FR-003, FR-004, FR-009–014; shared search state/I/O extracted from both source hooks |
| `backend/web/helpers/browse-helpers.js` | modify | FR-005, FR-009, FR-014 |
| `backend/web/helpers/local-browse-helpers.js` | modify | FR-006, FR-009, FR-014, FR-016 |
| `backend/web/views/library-view.js` | modify | FR-001, FR-003–015 |
| `backend/web/app.css` | modify | FR-015, FR-018 |
| `backend/web/scripts/verify-release.mjs` | modify | FR-017 |
| `backend/web/tests/browse-helpers.test.js` | modify | FR-005, FR-009, FR-014 |
| `backend/web/tests/local-browse-helpers.test.js` | modify | FR-006, FR-009, FR-014 |
| `backend/web/tests/library-view.test.js` | new | FR-001, FR-003–015 |
| `backend/web/tests/use-browse-collections.test.js` | new | FR-003–005, FR-007, FR-009–014 |
| `backend/web/tests/use-local-browse.test.js` | new | FR-003, FR-004, FR-006, FR-008–014, FR-016 |
| `backend/web/tests/verify-release.test.js` | modify | FR-017 |
| `backend/web/tests/build-production.test.js` | modify | FR-002, FR-017; reverses spec 011 search-absence assertions to the new Search-tab contract |
| `backend/web/tests/now-playing.spec.js` | modify | FR-001–018 |
| `specs/019-add-source-search-tabs/contracts/frontend-search-tabs.md` | new | FR-001–018; frontend UI contract, unchanged endpoint usage, and FR-017 post-implementation budget revision record |

## Data model

Each hook retains one source-specific `search` state:

| Field | Type / values | Meaning |
| :---- | :------------ | :------ |
| `query` | string | Last successfully submitted, trimmed phrase; empty after Clear. |
| `status` | `idle \| loading \| success \| unavailable` | Request lifecycle; `idle` renders the initial form prompt. |
| `groups` | Spotify `{tracks, albums, playlists}`; Local `{artists, albums, songs}` | Normalized, bounded result arrays; only non-empty groups render. |
| `prompt` | string | Local validation feedback for an empty trimmed submission; cleared on valid submit, Retry, or Clear. |

Submit trims its candidate. An empty candidate sets `prompt` without fetch or replacing retained completed results. A valid candidate records the trimmed query, enters `loading`, and replaces groups on success or enters `unavailable` without response detail on failure. Retry uses the retained non-empty query; Clear resets this source state to `idle`. Tab and top-level navigation do not mutate either source search state.

## Contracts

`contracts/frontend-search-tabs.md` defines the Search-tab UI contract:
source-local tabs and unchanged primary navigation; submit-only trimmed
physical-keyboard forms; prompt/loading/empty/unavailable/Retry/Clear states;
source-scoped session retention; grouped result and existing-card actions;
same-origin artwork; hook-only I/O; and the FR-017 post-implementation
measured release-policy revision.

No HTTP, WebSocket, backend, or external-provider contract changes are planned.
The contract references the unchanged existing routes:

- Spotify: `GET /api/spotify/search?q={trimmedQuery}` returns normalized categories `tracks`, `albums`, and `playlists` per `specs/003-library-view-and-browse/contracts/frontend-api.md`.
- Local: `GET /api/local/search?q={trimmedQuery}` returns `artists`, `albums`, `songs`, and unused `playlists` per `specs/008-mpd-navidrome-playback/contracts/ui-rendering.md`.

### Frontend interfaces

| Public interface | Inputs | Outputs / behavior |
| :--------------- | :----- | :----------------- |
| `normalizeSpotifySearch(value)` in `helpers/browse-helpers.js` | Response JSON | `{tracks, albums, playlists}` with each group normalized by existing Spotify item rules, or `null` for an invalid payload. |
| `normalizeLocalSearch(value)` in `helpers/local-browse-helpers.js` | Response JSON | `{artists, albums, songs}` with each group normalized by existing Local item rules, or `null` for an invalid payload. Ignores endpoint `playlists` because this feature does not render it. |
| `useBrowseCollections({ view, setView })` | Existing app view arguments | Existing return values plus `search`, `submitSearch(input)`, `retrySearch()`, and `clearSearch()`. `submitSearch` trims, fetches only non-empty input from `/api/spotify/search?q=`, and exposes generic loading/unavailable/empty state. |
| `useLocalBrowse({ view, setView })` | Existing app view arguments | Existing return values plus `search`, `submitSearch(input)`, `retrySearch()`, and `clearSearch()`. `submitSearch` trims, fetches only non-empty input from `/api/local/search?q=`, and exposes generic loading/unavailable/empty state. |
| `libraryView(props)` | Existing Spotify props plus Spotify search values/callbacks | Renders Playlists, Albums, Search tabs. Search is a labelled submitted form, invokes `submitSearch`, renders Clear/Retry and source-established result actions. |
| `localLibraryView(local)` | Existing Local values plus Local search values/callbacks | Renders Artists, Albums, Playlists, Search tabs when not in artist/detail screen. Search is a labelled submitted form with the equivalent Local result actions. |

## Requirement coverage

| Requirement | Addressed in | Verified by (test level) |
| :---------- | :----------- | :----------------------- |
| FR-001 | `app.js`, hooks, `library-view.js` | unit and Playwright |
| FR-002 | `app.js`, `now-playing.spec.js` | source assertion and Playwright |
| FR-003 | both browse hooks, `library-view.js` | hook unit and Playwright |
| FR-004 | both browse hooks, `library-view.js` | hook unit and Playwright |
| FR-005 | Spotify helper/hook/view | helper unit, hook unit, Playwright |
| FR-006 | Local helper/hook/view | helper unit, hook unit, Playwright |
| FR-007 | `app.js`, Spotify hook/view | hook unit and Playwright |
| FR-008 | `app.js`, Local hook/view | hook unit and Playwright |
| FR-009 | helpers, hooks, view, CSS | helper unit, view unit, Playwright |
| FR-010 | both hooks and view | hook unit and Playwright |
| FR-011 | both hooks and app/view composition | hook unit and Playwright |
| FR-012 | both hooks and view | hook unit, view unit, Playwright |
| FR-013 | hooks and views | source assertion, unit, and Playwright |
| FR-014 | helpers/hooks | helper unit, hook unit, Playwright |
| FR-015 | view/CSS | view unit and Playwright at 800x480 |
| FR-016 | Local helper/hook only | helper unit, hook unit; no API contract test because API is unchanged |
| FR-017 | release script and release tests | unit, `npm run verify:release` |
| FR-018 | existing composition/actions plus regression tests | unit and Playwright |

## Risks and open items

- **Budget policy**: actual revised raw/gzip values cannot be known until source implementation is built. Implementation must record each measured output and baseline delta, choose a small documented headroom, update the explicit limits/tests, and pass the release gate; this is resolved by FR-017, not a runtime design choice.
- **Async stale completions**: submission/retry implementations must associate the response with the active request/query so an older completion cannot overwrite a newer submission or Clear state.
- **Interaction density**: CSS must maintain visible focus, labelled controls, and usable action targets at 800x480; browser coverage must exercise keyboard form submission and result activation.
