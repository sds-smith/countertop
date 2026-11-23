# Data Model: Fix Playback Accuracy

## Playback State

Existing `NowPlaying` state gains source-neutral metadata sent over the existing state WebSocket:

| Field | Type | Rules |
|---|---|---|
| `position_revision` | non-negative integer | Increment only when the adapter accepts an authoritative position; unchanged for volume, capabilities, and other non-position updates. |
| `track_revision` | non-negative integer | Increment on an adapter-confirmed track change; metadata comparison is the fallback only if the adapter has no identity/change signal. |
| `track_id` | nullable string | Adapter-provided stable track identity when available; never required for fallback metadata-only sources. |

`position_ms` and `duration_ms` remain the position basis. The frontend keeps its prior extrapolation anchor if `position_revision` and `track_revision` are unchanged, uses a new authoritative basis when `position_revision` increments, and uses `0` on a changed `track_revision` without a new position revision.

## Spotify Playback Identity

| Field | Type | Rules |
|---|---|---|
| `is_active` | tri-state internal adapter state | Updated only from explicit Soloist identity events; omitted identity preserves the prior value. |

An explicitly inactive identity produces a stopped Spotify state and cannot displace a non-Spotify active source. Only explicitly active Spotify state may be observed by local recent history.

## Countertop Recent-History Entry

The existing in-memory event schema is retained. Eligibility changes:

- Spotify entries are eligible only after `SoloistSource` has explicitly identified Countertop as active.
- `/api/home/recent` excludes all unverified provider-originated Spotify entries and returns sanitized local history instead.
- Capacity and restart behavior remain unchanged.

## AirPlay Artwork Reference

| Field | Type | Rules |
|---|---|---|
| `art_url` | nullable same-origin path | `null` immediately after a confirmed AirPlay track change until artwork arrives; otherwise `/art/airplay?v=<content-hash>`. |
| artwork hash | internal SHA-256 digest | Derived from non-empty image bytes; unchanged bytes retain the current URL. |

The existing `/art/airplay` route remains the binary resource endpoint. The query version distinguishes cache entries and does not change the file path.
