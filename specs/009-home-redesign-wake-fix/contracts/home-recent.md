# Contract: Home Recent and Replay

## `GET /api/home/recent`

Returns the newest 30 normalized event records across Spotify provider history
and Local/AirPlay session observations. The server sorts descending by
`played_at`. A Spotify provider failure returns the existing sanitized `503`
behavior; session-only data is not silently represented as a successful merged
provider response.

### 200 response

```json
[
  {
    "event_id": "spotify:2026-11-10T11:01:02.000Z:spotify:track:abc",
    "source": "spotify",
    "played_at": "2026-11-10T11:01:02Z",
    "title": "Hard Sun",
    "artist": "Eddie Vedder",
    "album": "Into the Wild",
    "image": "/art/spotify?url=approved-track",
    "replay": {
      "kind": "spotify",
      "uri": "spotify:track:abc"
    }
  },
  {
    "event_id": "airplay:42",
    "source": "airplay",
    "played_at": "2026-11-10T11:00:00Z",
    "title": "Guest Song",
    "artist": "Guest Artist",
    "album": null,
    "image": "/art/airplay",
    "replay": null
  }
]
```

### Error response

Uses the existing FastAPI error envelope and sanitized text:

```json
{ "detail": "Spotify browse unavailable" }
```

The response must not include provider response bodies, credentials, tokenized
URLs, stream URLs, or raw source metadata.

## Replay behavior

This endpoint only provides a descriptor. No new replay endpoint is introduced.

| `replay.kind` | Client action | Preconditions |
|---|---|---|
| `spotify` | `POST /api/spotify/play` with `{ "uri": replay.uri }` | URI passes existing server validation |
| `local` | `POST /api/local/play` with the existing opaque local payload | Local health is available; server validates IDs/context |
| absent/null | No action | AirPlay card is read-only and disabled |

On a successful replay request, the UI navigates to `now-playing`; the active
source changes only through the normal source's resulting playback update.

## Browser normalization

The Home collection accepts only an array of at most 30 records with:

- recognized `source`;
- non-empty string `event_id`, title fallback-safe text, and ISO-like
  `played_at`;
- same-origin `/art/` image path or null;
- a valid source-matching replay descriptor or null.

Malformed records are discarded. An invalid top-level response invokes the
existing unavailable/retry collection state.

## Source badge labels

The `source` field is an identity, not display text. The frontend renders each
card's badge through the shared label map defined in `data-model.md` (`spotify`
→ "Spotify", `mpd` → "Local", `airplay` → "AirPlay"), reusing the same labels
as the Home Source Entry rows.
