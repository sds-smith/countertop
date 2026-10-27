# Data Model: Library View and Browse

## BrowseItem

Normalized server-to-browser content for a playable Spotify selection.

| Field | Type | Rules |
|---|---|---|
| `kind` | `"track" \| "album" \| "playlist"` | Derived by the backend collection/search group. |
| `uri` | string | Required playable Spotify URI; passed unchanged only in the JSON POST body. |
| `name` | string | Required display label. |
| `subtitle` | string or null | Artist names for tracks/albums; owner display name for playlists. |
| `image` | string or null | Must be an approved same-origin `/art/spotify?url=...` path or `null`; never a CDN URL. |

## BrowseCollection

UI state for one independently fetched set of `BrowseItem` values.

| Field | Type | Rules |
|---|---|---|
| `key` | string | `recent`, `playlists`, `albums`, `tracks`, or another local render identity. |
| `status` | `idle \| loading \| success \| unavailable` | Loading begins only due to a view/tab entry, explicit submission, or Retry. |
| `items` | `BrowseItem[]` | Bounded by the backend; an empty success is an explicit empty state. |
| `request` | request descriptor or null | Retained only for scoped Retry; no automatic timer retry. |

**Transitions**: `idle -> loading -> success`; `loading -> unavailable`; either
`success` or `unavailable -> loading` only from an explicit applicable user
action. A new request supersedes its own previous result; it must not mutate
other collection state.

## SearchSubmission

| Field | Type | Rules |
|---|---|---|
| `draft` | string | Physical-keyboard input value. |
| `query` | string or null | Trimmed phrase used by the most recently submitted valid request. |
| `message` | string or null | Local prompt for an empty submission or concise unavailable/try-again copy. |
| `groups` | map of `BrowseCollection` | Exactly tracks, albums, and playlists after a valid search response. |

Whitespace-only submission keeps request state unchanged, sends no request,
and sets a prompt.

## PlaybackAction

| Field | Type | Rules |
|---|---|---|
| `operation` | `play \| queue` | Play accepts any `BrowseItem`; Queue is rendered only for tracks. |
| `uri` | string | Sent as `{ "uri": item.uri }` to an existing endpoint. |
| `status` | `idle \| submitting \| failed \| succeeded` | Never renders provider response bodies. |
| `notice` | string or null | A successful Queue emits a temporary accessible confirmation; a successful Play changes `view` to Now Playing. |

## Root UI State

`App` owns `view` (`now-playing`, `home`, `library`, or `search`) separately
from existing live playback/connection/idle state. Changing `view` must not
close the WebSocket, stop health checks, reset the idle timer, or alter
capability-derived transport permissions.
