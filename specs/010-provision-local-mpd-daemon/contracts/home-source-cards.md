# UI Contract: Home Source Cards

## Scope

This is an internal rendering contract for the existing Home source list. It
does not add or alter an HTTP, WebSocket, Hub, transport, or source-adapter
interface.

## Ordered entries

`deriveHomeSources(spotifyAvailable, localAvailability)` returns exactly three
entries in this order:

1. Spotify
2. Local
3. AirPlay

## Preserved entry behavior

| Source | Availability derivation | Destination | Selection behavior |
|---|---|---|---|
| Spotify | Existing boolean Spotify availability | `library` | Enabled only when available |
| Local | Existing Local availability value | `local` | Enabled only when available |
| AirPlay | `playback-only` | `null` | Always disabled; no selection callback |

The view renders the received sequence and must not add a second sort. No entry
may emit a playback-control request or alter active-source arbitration.
