# UI and HTTP Contract: Local Library

All responses are JSON and all local artwork is same-origin. Generic transport remains `POST /api/control/{cmd}` unchanged.

## Health

`GET /api/health` adds sanitized `mpd` and `local_library` availability:

```json
{"mpd":{"status":"available"},"local_library":{"status":"unavailable"}}
```

## Browse and search

| Method and route | Response |
|---|---|
| `GET /api/local/artists` | `{ "items": [CatalogItem] }` |
| `GET /api/local/albums` | `{ "items": [CatalogItem] }` |
| `GET /api/local/playlists` | `{ "items": [CatalogItem] }` |
| `GET /api/local/search?q={query}` | `{ "artists": [], "albums": [], "songs": [], "playlists": [] }` |
| `GET /api/local/collections/{kind}/{id}?offset={n}` | `{ "collection": CatalogItem, "items": [Song], "next_offset": 25 }` |

`kind` is `album` or `playlist`; malformed input returns 422. Dependency failure returns sanitized 503 `Local library unavailable`.

## Playback and artwork

`POST /api/local/play` accepts `track_id` and optional paired `context_kind`/`context_id`; omitted context plays a one-track queue. With context, the queued list is the complete collection — every `GET /api/local/collections` page in order — and playback starts at `track_id`'s index within it, so a collection larger than one page (25) queues in full. It returns `{"ok":true}`, 422 for invalid selections, or a sanitized 503. It never returns a stream URL. `GET /art/local/{cover_art_id}` accepts only opaque IDs, returns a validated bounded image, and safely fails otherwise.

## UI rendering

Navigation adds Local beside Spotify. Local Library has Artists, Albums, and Playlists; local search and detail screens use the routes above. Loading, empty, unavailable/retry, artwork placeholder, touch target, keyboard, and reduced-motion behavior match existing browse views. A local unavailable state does not disable Spotify/AirPlay or generic controls.
