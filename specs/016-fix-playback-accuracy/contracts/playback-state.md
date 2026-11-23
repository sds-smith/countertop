# Playback State Contract

## WebSocket state message

The existing `/ws` message remains:

```json
{
  "type": "state",
  "data": {
    "source": "spotify",
    "state": "playing",
    "position_ms": 1200,
    "duration_ms": 180000,
    "position_revision": 4,
    "track_revision": 2,
    "track_id": "spotify:track:example",
    "art_url": "/art/spotify?url=..."
  }
}
```

All existing `NowPlaying` fields remain present and retain their types.

## Freshness semantics

- A client replaces its elapsed-time extrapolation anchor only when `position_revision` increases, or when `track_revision` changes.
- A newer `position_revision` is authoritative even if `position_ms` is lower.
- If `track_revision` changes without a newer `position_revision`, the client displays position zero.
- A state update that changes only volume, capabilities, artwork, or metadata retains the prior anchor.

## AirPlay artwork

- New non-empty artwork is advertised as `/art/airplay?v=<sha256>`.
- The `v` value is a lowercase 64-character SHA-256 hexadecimal digest.
- A track change before artwork arrives advertises `art_url: null`.
- Repeated bytes for the same track retain the current reference.
- The server accepts the query on `/art/airplay` and continues to serve the artwork resource with its existing cache policy.

## HTTP recent history

`GET /api/home/recent` returns only sanitized, Countertop-observed events for Spotify. It no longer merges unverifiable Spotify provider recent-played events. Its existing event schema and maximum response length remain unchanged.
