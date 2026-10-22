# Data Model: Backend and Source Adapters

## NowPlaying

The normalized state emitted by every `Source` and exposed to clients.

| Field | Type | Rules |
|---|---|---|
| `source` | string | Registered source name; `"none"` when no source is active. |
| `state` | enum | `playing`, `paused`, or `stopped`. |
| `title`, `artist`, `album` | string | Empty when unavailable. |
| `art_url` | string or null | Client-retrievable URL when artwork exists. |
| `position_ms` | integer | Non-negative position at receipt time. |
| `duration_ms` | integer or null | Non-negative known duration; null when unknown. |
| `volume` | integer or null | Integer percentage in `0..100` when known. |
| `can` | capability map | Boolean keys: `play`, `pause`, `next`, `prev`, `seek`, `volume`. |

**Transitions**

- A non-playing to `playing` transition is a new playback start and may change
  the active source.
- Repeated `playing` updates refresh state but do not change active priority.
- Only the active source's normalized updates become hub state and broadcast.

## Source

An adapter object registered in the Hub by its unique `name`.

| Field / operation | Rules |
|---|---|
| `name` | Stable source identifier: `spotify`, `airplay`, or `mpd`. |
| `start(publish)` | Begins monitoring and publishes normalized updates. |
| transport methods | `play`, `pause`, `next`, `prev`, `seek(ms)`, and `set_volume(pct)` are implemented by every source; unsupported operations reject explicitly. |
| availability | Adapter-specific connection/sign-in information is safe to expose through health state; it never contains secrets. |

## SpotifyContentItem

Normalized browse/search response item.

| Field | Type | Rules |
|---|---|---|
| `kind` | string | `track`, `album`, or `playlist` where applicable. |
| `uri` | string | Required Spotify URI; play accepts an allowed Spotify content URI and queue accepts only a track URI. |
| `name` | string | Required presentation name. |
| `subtitle` | string or null | Artist/creator information when supplied. |
| `image` | string or null | Upstream image URL when supplied. |

Collections return at most 50 playlists, 50 albums, or 30 recent items.
Search returns up to 10 items for each requested category.

## BrowseCacheEntry

An internal entry in a 256-entry ordered TTL/LRU cache.

| Field | Type | Rules |
|---|---|---|
| `key` | string | Collection name or normalized `search:<query>`. |
| `value` | immutable response value | Returned without external I/O while fresh. |
| `expires_at` | monotonic timestamp | 120 s recent, 300 s playlists/albums, 600 s search. |

Access refreshes LRU order. Inserting over capacity evicts the least recently
used entry. Expired entries are fetched again before return.

## HealthState

| Field | Type | Rules |
|---|---|---|
| `soloist_connected` | boolean | Current Soloist WebSocket connectivity. |
| `soloist_logged_in` | boolean | Authentication status derived from Soloist events. |
| `active` | string | Active Hub source name or `"none"`. |

## AirPlayArtwork

The latest valid `PICT` payload retained as a local binary file at the
configured AirPlay artwork path. It is replaced atomically where practical and
is served only when present; an absent file yields a safe not-found response.
