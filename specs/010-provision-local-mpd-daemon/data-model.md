# Data Model: Local MPD Provisioning and Source Cards

## Local MPD daemon

| Field | Required value | Validation / behavior |
|---|---|---|
| Owner | Existing appliance user | Same account as PipeWire, Soloist, shairport-sync, and Countertop user services |
| Listener | `127.0.0.1:6600` | Must not bind a LAN or wildcard address |
| Audio output | Pulse through PipeWire | Uses the existing shared user-session output; no direct/exclusive ALSA |
| Music directory | Empty/local placeholder | The external catalog supplies playable stream URLs; no NAS mount is configured |
| State paths | User-owned MPD directories | Database, playlists, state, log, and PID never require system-owned runtime state |

## MPD user service

| Field | Required value | Validation / behavior |
|---|---|---|
| Unit location | `~/.config/systemd/user/mpd.service` | Managed by the existing lingering user manager |
| Start dependencies | PipeWire, PipeWire Pulse, WirePlumber | Wants and starts after the established audio-session services |
| Restart policy | Always with short delay | A daemon exit restarts automatically |
| Package-unit exclusion | `mpd.service` and `mpd.socket` masked | Exactly one MPD daemon may own the endpoint and audio path |
| Enablement | `default.target` | Starts after a reboot without interactive login |

**State transitions**: package units blocked -> user configuration/directories
created -> user unit enabled -> MPD running -> backend observes Local
availability. On MPD exit, systemd returns the daemon to the running state.

## Home source-card entry

| Field | Spotify | Local | AirPlay |
|---|---|---|---|
| `id` | `spotify` | `local` | `airplay` |
| `label` | Spotify | Local | AirPlay |
| `availability` | Existing Spotify result | Existing local result | `playback-only` |
| `destination` | `library` | `local` | `null` |
| `enabled` | Existing Spotify result | Existing local result | `false` |
| Display index | 1 | 2 | 3 |

The ordering is an ordered collection invariant, not a new source capability.
All source fields retain their existing derivation and values.
