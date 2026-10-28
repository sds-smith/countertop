# Frontend State Model

## Playback Connection

| Field | Shape | Ownership and rules |
|---|---|---|
| `playback` | normalized playback record | `usePlaybackConnection`; only accepted WebSocket state messages replace it |
| `receivedAt` | monotonic timestamp or `null` | refreshed with authoritative playback |
| `connection` | `connecting`, `connected`, or `disconnected` | reflects socket lifecycle; reconnect uses bounded backoff |
| `spotifyAvailable` | boolean or `null` | health-poll result; failure is `false` |

`playback` includes source, state, metadata, same-origin artwork path,
bounded progress/volume, and boolean capabilities. A live state always wins
over an in-flight control request.

## Transport Interaction

| Field | Shape | Ownership and rules |
|---|---|---|
| `seekPreview` | milliseconds or `null` | `useTransportControls`; cleared by live state/release |
| `volumePreview` | 0-100 or `null` | throttled; final release always sends when allowed |
| `volumeThrottle` | private ref | limits non-final volume posts to the current 200ms interval |

An action is sent only when connection and the corresponding `playback.can`
capability permit it. It posts to the existing `/api/control/*` contract.

## Browse Collections

Each collection has `{ status, items, request }`; status is `idle`, `loading`,
`success`, or `unavailable`. `useBrowseCollections` owns Home recent/playlists,
Library playlists/albums plus selected tab, and Search draft/result state.
Search rejects blank input and ignores stale responses by request ID.

## Collection Detail

`detail` contains origin `{ view, scrollY }`, collection metadata, track
entries, `nextOffset`, main status, page status, playback error, and the
active request. `useCollectionDetail` prevents concurrent loads, ignores
responses from a prior visit, appends unique ordinal entries, preserves rows
on later-page failure, and restores the origin scroll position on Back.

## Idle Display

`idleMode` is `active` or `dimmed`; `lastInteraction` and the 250ms timer
drive transitions. Playback activity resets the timer. The first pointer or
keyboard action after dimming is consumed and only wakes the display.

## View State

`app.js` alone owns the active screen (`now-playing`, `home`, `library`,
`search`, or `detail`) and composes hook actions with the selected view.
Artwork-failure booleans remain view-local because they are transient image
presentation state, not domain state.
