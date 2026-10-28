# Data Model: Playlist and Album Track Drill-Down

## Collection

| Field | Type | Rules |
|---|---|---|
| `kind` | `"playlist" \| "album"` | Derived from the validated Spotify URI. |
| `id` | string | Spotify identifier from the URI; route-safe alphanumeric value. |
| `uri` | string | `spotify:playlist:<id>` or `spotify:album:<id>`. |
| `name` | string | Collection title; fallback is `Unknown collection`. |
| `image` | string or null | Same-origin `/art/spotify?...` path only. |

## Collection Entry

| Field | Type | Rules |
|---|---|---|
| `ordinal` | non-negative integer | Absolute provider position; never renumber after unavailable entries. |
| `uri` | string or null | Present only for a playable Spotify track. |
| `name` | string | Fallback `Unknown track` when optional provider title is absent. |
| `artist` | string | Fallback `Unknown artist` when optional artist data is absent. |
| `duration_ms` | non-negative integer or null | Render `--:--` when unknown. |
| `available` | boolean | False for null, local, explicitly unplayable, or invalid track data. |

Unavailable entries retain their `ordinal`, are rendered as disabled
`Unavailable` rows, and cannot issue contextual playback.

## Track Page

| Field | Type | Rules |
|---|---|---|
| `collection` | Collection | Repeated so an initial response can render its header. |
| `items` | Collection Entry[] | Ordered, maximum 25 entries. |
| `next_offset` | non-negative integer or null | Null only when no later provider entries exist. |

## Drill-Down State

| Field | Type | Rules |
|---|---|---|
| `origin` | browse view snapshot | View name plus scroll position; keeps its existing browse/search state objects. |
| `collection` | Collection or null | Set by the first successful page. |
| `items` | Collection Entry[] | The loaded bounded pages for the current visit only. |
| `nextOffset` | number or null | Controls Load more visibility. |
| `status` | `loading \| success \| empty \| unavailable` | `empty` only when the provider returns zero entries at offset zero. |
| `pageStatus` | `idle \| loading \| error` | Later-page failure leaves `items` and `status` unchanged. |
| `playbackError` | string or null | A failed contextual play does not discard page data. |

State transitions: Open captures origin and moves to `loading`; first-page
success moves to `success` or `empty`; first-page failure moves to
`unavailable`; Load more appends exactly one success page or exposes a retry
without changing items; Back restores origin and clears the drill-down state.
