# Frontend API Contract: Playlist and Album Track Drill-Down

All responses are application JSON. Failures return the existing generic
`503 {"detail":"Spotify browse unavailable"}` or
`503 {"detail":"Spotify unavailable"}` messages; upstream details never reach
the browser.

## `GET /api/spotify/collections/{kind}/{collection_id}`

Fetch one bounded collection-entry page.

### Path and query

- `kind`: exactly `playlist` or `album`.
- `collection_id`: Spotify identifier matching `[A-Za-z0-9]+`.
- `offset`: optional non-negative integer, default `0`.
- Page size is server-controlled at 25.

### Success `200`

```json
{
  "collection": {
    "kind": "playlist",
    "uri": "spotify:playlist:p",
    "name": "Kitchen Mix",
    "image": "/art/spotify?url=https%3A%2F%2Fi.scdn.co%2Fimage%2Fapproved"
  },
  "items": [
    {
      "ordinal": 0,
      "uri": "spotify:track:t",
      "name": "Hard Sun",
      "artist": "Eddie Vedder",
      "duration_ms": 311000,
      "available": true
    },
    {
      "ordinal": 1,
      "uri": null,
      "name": "Unavailable",
      "artist": "Unknown artist",
      "duration_ms": null,
      "available": false
    }
  ],
  "next_offset": 25
}
```

`image` is nullable. `next_offset` is `null` after the final provider entry.
`items` can contain unavailable entries and is empty only when the collection
has zero entries at offset zero.

### Errors

- `422`: invalid `kind`, identifier, or negative/non-integer `offset`.
- `503`: Spotify browse is unavailable or the requested collection cannot be
  obtained.

## `POST /api/spotify/play`

Direct card play remains unchanged:

```json
{"uri":"spotify:album:a"}
```

Contextual collection play adds an optional ordinal:

```json
{"uri":"spotify:playlist:p","offset":12}
```

### Success `200`

```json
{"ok":true}
```

### Validation and errors

- `uri` must be a valid Spotify track, album, or playlist URI for direct play.
- `offset` is optional; when supplied it must be a non-negative integer and
  `uri` must be an album or playlist URI.
- `422`: invalid URI, invalid offset, or offset paired with a track URI.
- `503`: connected Spotify/Soloist playback is unavailable or contextual play
  cannot be started.

The client never sends this operation for an unavailable collection entry.
