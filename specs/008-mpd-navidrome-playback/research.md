# Research: MPD + Standard Subsonic Integration

## MPD client

**Decision**: Add `python-mpd2` and run its blocking protocol calls through `asyncio.to_thread`, isolated in `MpdSource`.

**Rationale**: A maintained client handles MPD framing, idle/status, queue control, and reconnect details without blocking FastAPI's event loop.

**Alternatives considered**: Custom socket framing (fragile duplicate protocol work), `mpc` subprocesses (process/parsing overhead), and another async package (unnecessary dependency).

## Standard Subsonic authentication and endpoint safety

**Decision**: Implement a thin `httpx.AsyncClient`-backed `SubsonicClient` using `u`, `t`, `s`, `v`, `c`, and `f=json`. Generate `salt` with `secrets.token_urlsafe()` and token `md5(password + salt)` freshly per request. Validate base URLs and permit HTTP only when every resolved host address is loopback/private.

**Rationale**: This portable standard Subsonic token-auth flow keeps credentials and authenticated URLs backend-only while enforcing the clarified TLS policy before a credentialed request.

**Alternatives considered**: Legacy password auth (forbidden), Navidrome-only extensions (forbidden), and browser-visible art/stream URLs (secret leakage).

## Local browse boundary

**Decision**: `SubsonicClient` owns raw standard endpoint calls and response normalization. `LocalBrowse` owns bounded TTL caching, safe DTOs, visible playback context, and selection orchestration. Routes use `/api/local/*`; Spotify's `Browse` stays unchanged.

**Rationale**: The providers differ enough that a generalized browse hierarchy would be a premature, behavior-risking rewrite.

## Playback, artwork, and availability

**Decision**: `POST /api/local/play` resolves streams internally, clears MPD, adds the selected album/playlist context (or a one-song context), then starts the selected index. MPD is authoritative for state/timing/volume; mapped catalog metadata fills display data and valid MPD tags are fallback. `/art/local/{cover_art_id}` retrieves size/MIME-constrained art using backend auth. Health exposes sanitized MPD/local availability.

**Rationale**: MPD performs stream retrieval and decoding; FastAPI never proxies audio. Same-origin art and structured unavailable/retry states preserve secrets and recovery.
