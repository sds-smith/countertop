# Data Model: MPD + Local Library

## Configuration

| Field | Validation | Visibility |
|---|---|---|
| `mpd_host` / `mpd_port` | Host resolves only to loopback; port 1-65535 | Backend-only |
| `subsonic_url` | Absolute base URL; HTTPS unless all resolved addresses are loopback/private | Backend-only |
| `subsonic_username` | Non-empty | Backend-only |
| `subsonic_password` | `SecretStr`, non-empty | Backend-only |

## Dependency Health

`DependencyHealth` has `dependency` (`mpd` or `local_library`), status (`available`, `unavailable`, `recovering`), and an internal update timestamp. Unavailable dependencies recover on a later monitor/retry without stopping Spotify or AirPlay.

## Subsonic Catalog Item

`CatalogItem` fields: opaque stable `id`, `kind` (`artist`, `album`, `song`, `playlist`), display `name`, optional `subtitle`, optional `cover_art_id`, same-origin optional `image`, and non-negative `duration_ms` for songs. Browser DTOs never contain upstream URLs, raw payloads/errors, credentials, salts, tokens, or authenticated stream URLs.

## Collection and selection

`LocalCollectionDetail` holds normalized collection metadata, paged visible songs, and nullable `next_offset`. `PlaybackSelection` holds a selected song and either ordered album/playlist context or one-song context. The selection resolves streams internally, clears MPD, adds each URL, and starts the selected position. Failure does not invent a playing state.

## MPD source state

`MpdSource` owns its protocol connection and last normalized `NowPlaying`. State, position, duration, volume, capabilities, and queue position come from MPD; mapped catalog data supplies metadata/art; valid MPD tags fill gaps.
