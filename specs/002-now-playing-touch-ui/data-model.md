# Data Model: Now Playing Touch UI

## Playback State

Client-side normalized mirror of the existing backend `NowPlaying` payload.
It is not persisted and every accepted WebSocket `state` message replaces it.

| Field | Type | Validation / presentation rule |
|---|---|---|
| `source` | string | Display-only source label; never drives control behavior. |
| `state` | `playing` / `paused` / `stopped` | Only `playing` advances progress or prevents idle dimming. |
| `title`, `artist`, `album` | string | Empty values render safe fallback copy. |
| `art_url` | URL path or null | Render fixed-size placeholder on null or image error. |
| `position_ms` | non-negative integer | Clamp to `0..duration_ms` when duration is known. |
| `duration_ms` | non-negative integer or null | Unknown/zero duration disables seek and safe progress calculation. |
| `volume` | integer `0..100` or null | Null renders unavailable/disabled volume affordance. |
| `can` | map of six boolean capabilities | Canonical control authorization; missing values normalize to false. |

## Connection State

| Field | Type | Rules |
|---|---|---|
| `status` | `connecting` / `connected` / `disconnected` | Controls only work in `connected`; disconnected retains last playback state. |
| `retryAttempt` | non-negative integer | Delay starts immediately, then grows exponentially with a 5-second cap. |
| `receivedAt` | monotonic timestamp or null | Progress advances only when connected with playing state. |

## Service Availability

| Field | Type | Rules |
|---|---|---|
| `spotifyAvailable` | boolean / unknown | True only when both `soloist_connected` and `soloist_logged_in` are true; banner is visible when false. |
| `checkedAt` | timestamp | Refresh on page load and every 15 seconds; failure produces safe unavailable/unknown presentation. |

## Idle Display State

| Field | Type | Transition |
|---|---|---|
| `mode` | `active` / `dimmed` | Enter `dimmed` after five minutes with non-playing state and no interaction. |
| `lastInteractionAt` | monotonic timestamp | Reset by interaction, state becoming playing, and wake. |

The first interaction when `mode=dimmed` transitions to `active`, prevents its
underlying default action, and sends no control request.

## Pending Input State

| Field | Type | Rules |
|---|---|---|
| `seekPreviewMs` | integer or null | Updated during seek drag, clamped to duration, sent once on release. |
| `volumePreview` | integer or null | Updated during volume drag, clamped to `0..100`; sends at most five requests/second and always sends the final release value. |
