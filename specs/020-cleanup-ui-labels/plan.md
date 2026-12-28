# Plan: Clean up miscellaneous listener-visible labels in the kiosk UI

**Branch**: `020-cleanup-ui-labels` | **Spec**: `specs/020-cleanup-ui-labels/spec.md`

## Summary

Simplify the shared browse-page header so it renders only its supplied title. Update Home, Spotify, and Local callers to stop supplying removed descriptive copy, and rename the Spotify browse heading to **Spotify Library** while retaining **Search Spotify** for its search state. Remove the obsolete two-column/eyebrow/description CSS and update focused unit and browser assertions to establish both the new labels and protected labels/ARIA behavior. No API, hook, storage, dependency, or host change is involved.

## Technical context

- **Affected areas**: `backend/web/views/`, `backend/web/app.css`, and existing web unit/Playwright tests.
- **New dependencies**: none.
- **Storage or data changes**: none.
- **Performance or resource impact**: static-markup and CSS deletion only; no new I/O, timers, memory, or CPU work. Production JavaScript and CSS are expected to decrease from the 46,738/15,884-byte JavaScript and 18,681/4,661-byte CSS raw/gzip baseline and must remain at or below 47,750/16,300 and 18,900/4,800 bytes respectively.

## Rules Check

_Rechecked against the finished design before deriving `tasks.md`._

| Rule | Source file | Status (pass / waived / n/a) | Evidence |
| :--- | :---------- | :--------------------------- | :------- |
| Sources → hub → API → frontend layering | `AGENTS.md` | pass | Frontend presentation/CSS/test-only change; no backend or API file changes. |
| Shared logic is extracted rather than copied | `AGENTS.md` | pass | The existing shared `pageHeader` is simplified once; all callers reuse it. |
| Mock external I/O; automated coverage is required | `AGENTS.md` | pass | Existing unit and Playwright harnesses remain mocked; planned tests require no hardware or network. |
| No CDN, runtime internet, large framework, or new bundler | `AGENTS.md` | pass | No dependency or build-tool change. |
| Views/helpers contain no network, WebSocket, or timer work; hooks own I/O | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Only static view markup and CSS change; no I/O-capable code is added. |
| Bounded resource use | `AGENTS.md` | pass | Removed markup/styles add no background work or retained state. |
| Do not edit generated `dist/`, caches, or lockfile | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Only source, tests, and feature planning files are listed; release verification rebuilds generated output. |
| Preserve source-agnostic transport behavior | `AGENTS.md` | pass | No transport, source, hook, or API behavior changes. |
| `app.js` is the cross-hook composer; hooks do not own markup or other lifecycles | `backend/web/AGENTS.md` | pass | `app.js` and hooks are untouched; views remain presentation-only. |
| Preserve existing exercised role/ARIA names, classes, test IDs, and DOM behavior | `backend/web/AGENTS.md` | pass | The plan preserves navigation, `Library collections`, detail Back labels, and all unrelated tested behavior; only the specified header children/classes are removed. |
| Production assets are minified, source-map-free generated output | `AGENTS.md`, `backend/web/AGENTS.md` | pass | Existing production build and release gate are used without build-pipeline changes. |
| State expected production-budget effect and do not silently raise policy | `backend/web/AGENTS.md` | pass | Deletion is expected to reduce assets; existing limits remain unchanged. |
| Schedule `npm run check`, `npm run verify:release`, and Playwright for view changes | `backend/web/AGENTS.md` | pass | Completion checks schedule `npm run check`, explicit `npm run test:e2e`, and `npm run verify:release`. |
| API changes name a contract document and contract test | `backend/AGENTS.md` | n/a | No API change is planned. |
| Run backend verification for backend changes | `backend/AGENTS.md` | n/a | No backend file changes are planned. |

## Decisions

| Decision | Alternatives rejected | Why |
| :------- | :-------------------- | :-- |
| Change `pageHeader(title, description)` to `pageHeader(title)` and remove its non-title children | Leave an empty paragraph; make descriptions optional; remove copy independently in every caller | The clarified FR-009 requires title-only headers and deletion of now-unused markup/CSS; a single shared implementation prevents residual eyebrow/description output. |
| Retain `Search Spotify` and `Search Local` headings while renaming only Spotify browse `Library` to `Spotify Library` | Rename all Spotify headings; rename Local headings | FR-005 targets the browse heading only, while the stated scope and retained Local titles require source-specific search/local labels to stay unchanged. |
| Remove obsolete grid/eyebrow/last-paragraph header styling and retain only title/header spacing rules | Preserve unused selectors; introduce replacement layout styling | The spec permits no new layout or styling beyond removing unused markup/CSS, and title-only markup needs none of those rules. |
| Add focused unit assertions plus browser assertions at the real navigation surfaces | Unit-only coverage; source-text-only checks; broad unrelated DOM rewrites | Unit tests directly establish the header interface and caller output; Playwright verifies Home, Spotify browse/search, Local browse/artist/search, protected labels, and the production-backed release path. |
| No new contract file | Amend historical frontend-search contract; add an API contract | No interface boundary or HTTP/WebSocket contract changes; this is an internal presentation-interface update documented below. |

## Affected files

| Path | New / modify | Requirements |
| :--- | :----------- | :----------- |
| `backend/web/views/shared.js` | modify | FR-001, FR-009 |
| `backend/web/views/home-view.js` | modify | FR-002, FR-006 |
| `backend/web/views/library-view.js` | modify | FR-003–006 |
| `backend/web/app.css` | modify | FR-009, FR-010 |
| `backend/web/tests/shared-view.test.js` | modify | FR-001, FR-008–009 |
| `backend/web/tests/library-view.test.js` | modify | FR-001, FR-003–006 |
| `backend/web/tests/now-playing.spec.js` | modify | FR-001–007, FR-009 |
| `specs/020-cleanup-ui-labels/plan.md` | new | Planning record for FR-001–011 |
| `specs/020-cleanup-ui-labels/tasks.md` | new | Execution record for FR-001–011 |

## Data model

none.

## Contracts

No external contract changes. The internal presentation interface changes as follows:

| Public interface | Inputs | Outputs / behavior |
| :--------------- | :----- | :----------------- |
| `pageHeader(title)` in `backend/web/views/shared.js` | `title`: listener-visible string | Returns `header.page-header` containing exactly one `h1` whose content is `title`. It renders no eyebrow or description node and performs no I/O, WebSocket creation, or timer creation. |
| `homeView(props)` in `backend/web/views/home-view.js` | Existing Home props unchanged | Continues to render all current Home content, with a title-only `Home` page header. |
| `libraryView(props)` in `backend/web/views/library-view.js` | Existing Spotify library/search props unchanged | Renders title-only `Spotify Library` when `libraryTab !== "search"` and title-only `Search Spotify` when `libraryTab === "search"`; `Library collections` and all tabs/callbacks remain unchanged. |
| `localLibraryView(local)` in `backend/web/views/library-view.js` | Existing Local browse/artist/search values unchanged | Renders title-only `Local Library`, `${artist} albums`, or `Search Local` according to existing state; Local labels and callbacks remain unchanged. |

## Requirement coverage

| Requirement | Addressed in | Verified by (test level) |
| :---------- | :----------- | :----------------------- |
| FR-001 | `shared.js`, Home/Library callers, shared/library unit tests, Playwright | unit and Playwright |
| FR-002 | `home-view.js`, unit/Playwright absence assertions | unit and Playwright |
| FR-003 | `library-view.js`, library unit tests, Playwright | unit and Playwright |
| FR-004 | `library-view.js`, library unit tests, Playwright | unit and Playwright |
| FR-005 | `library-view.js`, library unit tests, Playwright | unit and Playwright |
| FR-006 | affected view/test files | unit and Playwright negative assertions |
| FR-007 | existing navigation/detail markup and focused Playwright retention assertions | Playwright |
| FR-008 | affected presentation files | ESLint-backed unit regression and `npm run lint` |
| FR-009 | `shared.js`, `app.css`, shared unit test, browser header layout/source checks | unit and Playwright |
| FR-010 | production build/release scripts without policy changes | `npm run verify:release` |
| FR-011 | rebuilt release output | `npm run verify:release` |

## Risks and open items

none. The spec clarification resolves the header-row layout choice; browser coverage at 800×480 verifies the title-only header remains visible while the release gate reports final raw/gzip measurements against the stated baseline.
