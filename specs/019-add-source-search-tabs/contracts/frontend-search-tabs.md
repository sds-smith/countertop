# Frontend Search Tabs Contract

**Feature**: `019-add-source-search-tabs`  
**Status**: planned frontend contract; no backend route or response change

## Scope

This contract defines the client-visible behavior for source-scoped Search tabs.
It does not replace or change an earlier HTTP contract. The existing backend
endpoints remain unchanged:

| Source | Existing request | Supported response categories used by this UI |
| :----- | :--------------- | :-------------------------------------------- |
| Spotify | `GET /api/spotify/search?q={trimmedQuery}` | `tracks`, `albums`, `playlists` |
| Local | `GET /api/local/search?q={trimmedQuery}` | `artists`, `albums`, `songs`; endpoint `playlists` are ignored |

Requests are same-origin. The UI must not propose or depend on a new backend
route, query parameter, response field, or backend contract test.

## Navigation and interaction

- Top-level navigation remains exactly **Home**, **Now Playing**, **Spotify**,
  and **Local**. Search is not a primary destination.
- The Spotify source view exposes **Playlists**, **Albums**, and **Search**.
- The Local source view exposes **Artists**, **Albums**, **Playlists**, and
  **Search** when it is not showing an artist or collection detail.
- Each Search tab exposes a labelled native form suitable for a physical
  keyboard. A request starts only from form submission, never from an input
  change.
- Submission trims the entered phrase. An empty trimmed phrase makes no
  request and presents a prompt to enter a phrase.

## Search state and rendering

Each source owns independent, browser-session-only search state:

| Field | Values / meaning |
| :---- | :--------------- |
| `query` | Most recently submitted trimmed phrase; empty after Clear. |
| `status` | `idle`, `loading`, `success`, or `unavailable`. |
| `groups` | Spotify: `tracks`, `albums`, `playlists`; Local: `artists`, `albums`, `songs`. |
| `prompt` | Empty-query validation message; cleared by valid submission, Retry, or Clear. |

- A valid submitted query enters loading state, then renders grouped results,
  an explicit no-results state when all supported groups are empty, or a
  generic unavailable state. Provider error details and credentials are never
  shown.
- Spotify renders only non-empty **Tracks**, **Albums**, and **Playlists**
  groups. Local renders only non-empty **Artists**, **Albums**, and **Songs**
  groups. Local playlists are never rendered as a search group.
- Existing card actions apply unchanged: Spotify tracks play and queue;
  Spotify albums/playlists retain their open and play actions; Local artists
  open artist albums; Local albums and playlists open detail; Local songs play.
- Existing no-artwork fallback behavior applies. Artwork values must be
  normalized to same-origin paths; no external artwork host is rendered.
- The unavailable state has a source-scoped **Retry** control. Retry repeats
  only the retained non-empty query and schedules no timed retry.
- **Clear** resets only that source's search state to `idle`, including its
  query and groups.

## Retention and I/O ownership

- Search query and completed results survive source-tab and top-level
  navigation changes during the mounted browser session. Returning to Search
  renders the retained state without a refetch.
- A new valid submit or Retry is the only reason to request results after a
  completed search. Clear removes retained state rather than fetching.
- Hooks own the endpoint requests and generic failure translation. Views and
  helpers render or normalize supplied values only; they make no network
  calls, construct no WebSocket, and create no timers.
- Search controls and result actions have accessible names, visible keyboard
  focus, and touch-usable targets at 800x480.

## Release policy follow-up

FR-017 requires a post-implementation measurement of rebuilt production
JavaScript and CSS. The implementation records raw and deterministic-gzip
sizes against the specified baseline, then updates `verify-release.mjs` and
its policy test with measured limits plus small documented headroom. This
contract records no speculative numeric limit.
