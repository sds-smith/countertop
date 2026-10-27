# Frontend API Contract: Library View and Browse

All calls are same-origin. The frontend never contacts Spotify, reads tokens,
or exposes provider error text.

## Browse Reads

| Request | Success body | Frontend use | Failure handling |
|---|---|---|---|
| `GET /api/spotify/recent` | `BrowseItem[]` | Home recent section | Render only that section unavailable with Retry. |
| `GET /api/spotify/playlists` | `BrowseItem[]` | Home and Library Playlists | Render the requesting section unavailable with Retry. |
| `GET /api/spotify/albums` | `BrowseItem[]` | Library Albums | Render selected tab unavailable with Retry. |
| `GET /api/spotify/search?q={trimmedQuery}` | `{tracks: BrowseItem[], albums: BrowseItem[], playlists: BrowseItem[]}` | Search grouped results | Render search unavailable with Retry of the submitted query. |

`BrowseItem.image` must be a local absolute path beginning with
`/art/spotify?` or be absent. The browser must not construct a remote image
URL. Any non-2xx response, invalid expected payload, or fetch failure is
treated as unavailable; response text is not shown.

## Playback Writes

| Request | Accepted body | Success | Failure |
|---|---|---|---|
| `POST /api/spotify/play` | `{ "uri": "spotify:track\|album\|playlist:..." }` | Switch to Now Playing. | Keep current view and show concise try-again copy. |
| `POST /api/spotify/queue` | `{ "uri": "spotify:track:..." }` | Keep Search; expose temporary accessible queued confirmation. | Keep Search and show concise try-again copy. |

The endpoint shapes, URI validation, and response schema are existing public
contracts and must not change.

## UI Interaction Contract

- Persistent navigation buttons select exactly one view; Now Playing is the
  initial selection.
- Cards that play an item and each track Queue action are actual named
  controls, at least 48 by 48 CSS pixels, with visible keyboard focus.
- Search requests run from form submission only. Empty trimmed input produces
  a local prompt and no HTTP request.
- Retry is a named button scoped to one failed collection/query and never
  schedules a background retry.
