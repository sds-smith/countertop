# Data Model: Simplify Media Cards

## Media Card

Existing normalized browse item rendered in a browse grid.

| Field | Type | Rules |
|---|---|---|
| `kind` | `album`, `playlist`, `track`, `recent`, or `artist` | Determines preserved or simplified card behavior. |
| `name` | text | Album and playlist accessible labels identify this value. Playlist name remains visible; album name does not. |
| `subtitle` | text or absent | Album artist is included in the accessible name. Playlist subtitle is not displayed on the simplified card. |
| `image` | same-origin URL or absent | Decorative image; absent values select an operable fallback. |
| `uri` / `id` | existing opaque identifier | Passed unchanged to existing detail/playback callbacks. |

### Presentation States

| Kind | Visible content | Activation | Preserved behavior |
|---|---|---|---|
| Album | Artwork or album fallback only | Opens existing album detail | No grid play/open control or visible metadata |
| Playlist | Artwork or playlist-specific fallback, then name | Opens existing playlist detail | No grid play/open control |
| Track / recent | Existing play card, copy, queue/source/read-only behavior | Existing playback behavior | Unchanged |
| Local artist | Existing local artist card | Existing artist-albums behavior | Unchanged |

## Playlist Artwork

Optional image supplied by the existing collection response.

| State | Validation / rendering |
|---|---|
| Approved standard supplied image | Converted by the existing server proxy to `/art/spotify?...`; include standard `i.scdn.co` and `mosaic.scdn.co` image paths only. |
| Missing, rejected, or failed image | Render playlist-specific placeholder; do not render literal `No art`; keep its card button active. |

## Track-List Detail

Existing detail state opened by `openDetail(item)`. Its URI, request behavior,
playback entry points, queue handling, and Back behavior do not change.
