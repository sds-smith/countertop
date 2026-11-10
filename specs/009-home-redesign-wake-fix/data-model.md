# Data Model: Home Redesign and Wake Fix

## Home Playback Summary

Derived read-only projection of the existing normalized `NowPlaying` state.

| Field | Type | Rules |
|---|---|---|
| `source` | string | Existing normalized source identity; not itself a displayed field, retained only for routing/identity use (FR-004 requires no source badge on the summary) |
| `state` | `playing` \| `paused` \| `stopped` | Use the active playback state unchanged |
| `title`, `artist` | string | Display known fallback text only when missing |
| `art_url` | same-origin path or null | Reuse existing safe playback URL normalization |

Selecting this projection changes view to `now-playing` only. It contains no
transport capability or control action. Per FR-004, the summary itself never
renders `source`; only artwork, title, artist, and playback state are shown.

## Source Entry

Static configured Home entry with runtime availability and a browse target.

| Field | Type | Rules |
|---|---|---|
| `id` | `spotify` \| `airplay` \| `local` | Stable presentation identity |
| `label` | string | Spotify, AirPlay, or Local |
| `availability` | `available` \| `unavailable` \| `playback-only` | Derived from existing health signals |
| `destination` | view name or null | Library for Spotify, Local for Local, null for AirPlay |
| `enabled` | boolean | True only for a healthy entry with a destination |

Source-entry selection changes only the active Preact view. It does not invoke
Hub transport, source lifecycle, or a backend source selection API.

## Recent Event

Normalized safe record returned only by the Home recent collection.

| Field | Type | Rules |
|---|---|---|
| `event_id` | opaque string | Stable React key; never a credential or authenticated URL |
| `source` | `spotify` \| `mpd` \| `airplay` | Required attribution |
| `played_at` | ISO 8601 UTC timestamp | Required sortable event time |
| `title`, `artist`, `album` | string or null | Derived from source state/provider DTO |
| `image` | same-origin path or null | Existing safe Spotify/local/AirPlay artwork path only |
| `replay` | descriptor or null | Null for AirPlay; required only when source can recreate the item |

`replay` is one of:

- Spotify: `{ "kind": "spotify", "uri": "spotify:track:..." }`
- Local: `{ "kind": "local", "track_id": "...", "context_kind": "album|playlist|null", "context_id": "...|null" }`

The frontend validates this discriminated shape before enabling a card. It never
creates replay data and never replays an AirPlay event.

### Source badge label mapping (FR-009)

The compact source badge required by FR-009 derives its display text from the
`source` value via a fixed label map, matching the existing Source Entry labels:

| `source` value | Badge label |
|---|---|
| `spotify` | Spotify |
| `mpd` | Local |
| `airplay` | AirPlay |

This is the same label the Source Entry row shows for the equivalent source
(`local` id ↔ `mpd` event source); the mapping MUST be implemented as a single
shared helper rather than duplicated per card or per view.

## Recent History Service

`RecentHistory` is a backend-only bounded in-memory collaborator.

| Field | Type | Rules |
|---|---|---|
| `events` | deque of session `Recent Event` records | Maximum 30 retained session events |
| `last_observed` | source-to-playback fingerprint map | Suppresses adapter heartbeat duplicates |
| `clock` | injectable UTC clock | Produces deterministic tests |

Transitions:

1. Non-playing -> playing: append a session event when it has track identity.
2. Playing -> playing with changed source track fingerprint: append an event.
3. Repeated source play after a non-playing state: append another distinct event.
4. Successful `LocalBrowse.play`: append a Local event with its validated
   opaque replay payload; the following matching MPD state publication is
   deduplicated.
5. Any restart: service is recreated and session events are absent.

Spotify API entries retain provider `played_at` timestamps and are merged only
at read time; they are not copied into persistent application state.
