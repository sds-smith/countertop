# Context Snapshot — MPD/Subsonic (Navidrome) Source Adapter

## User Intent

Build out the currently-stubbed `mpd` source (`backend/app/sources/mpd.py`,
`MpdSource(Source)`, `name = "mpd"`) into a working audio source for a media
server running Navidrome + the Subsonic API. The user's preference is a
server-agnostic client; the exact boundary of that agnosticism was resolved
during Discovery (see below), not assumed.

The prior `007-premium-ui` feature has been retired from `.specify/memory/`.
Its historical artifacts remain under `specs/007-premium-ui/` unless
explicitly removed later; they are not the active source of truth for this
feature.

## Codebase Grounding (established during Discovery)

- `app/sources/base.py` defines the `Source` ABC: `start(publish)` is
  abstract; `play/pause/next/prev/seek/set_volume` default to raising
  `UnsupportedOperation` and are overridden per-adapter. `NowPlaying` is a
  frozen dataclass with `source, state, title, artist, album, art_url,
  position_ms, duration_ms, volume, can` (capability flags normalized to the
  fixed `CAPABILITY_KEYS` = play/pause/next/prev/seek/volume).
- `SoloistSource` (`app/sources/soloist.py`, `name = "spotify"`) is a pure
  remote-control adapter: it holds a WebSocket to an already-running external
  "Soloist" daemon that itself owns real Spotify Connect playback. It does
  not decode or play audio in Python.
- `AirPlaySource` (`app/sources/airplay.py`, `name = "airplay"`) has **zero**
  transport capabilities (all `False`); it only tails the `shairport-sync`
  metadata pipe for display purposes. `pause()` crudely restarts the
  `shairport-sync` systemd unit. Real decode/output happens entirely inside
  `shairport-sync`, outside this codebase.
- `Hub` (`app/hub.py`) arbitrates among sources purely by `NowPlaying.state`
  transitions (whichever source starts `playing` becomes `active_source`,
  prior active source is asked to `pause()`); it is already fully
  source-agnostic and requires no changes for a new source.
- `app/main.py` wires sources from `Settings` in `create_app`'s lifespan
  (`SoloistSource(settings.soloist_ws)`, `AirPlaySource(...)`, `MpdSource()`)
  and exposes capability-gated `/api/control/{cmd}` generically — also
  requires no hub/control-endpoint changes for a new source.
- Browse/library/search (`app/browse.py`, `/api/spotify/*` endpoints, and the
  frontend `library-view.js`/`search-view.js`/`collection-detail-view.js`,
  specs 003/004) are **entirely Spotify-specific** today: Spotify URIs,
  Spotify-shaped normalization, Spotify-only endpoints. There is no existing
  generic browse abstraction, only a generic transport abstraction
  (Principle II currently only covers transport, not browse).
- `Settings` (`app/config.py`) is a `pydantic-settings` `BaseSettings` reading
  `.env`; existing secret/URL fields (`SPOTIFY_CLIENT_ID`, `SOLOIST_WS` with
  a loopback-only validator) are the established pattern for adding new
  Navidrome/Subsonic connection settings (base URL, username, password/token).
  `SOLOIST_WS` enforces loopback via `ipaddress`/`urlparse`; Navidrome will
  typically be a LAN host, not loopback, so a new (non-loopback-restricted)
  validation pattern is needed for its URL, per Principle VI's intent (secrets
  never logged/exposed) without reusing the loopback-only check verbatim.

## Discovery Findings (intent locked with user)

1. **Protocol identity resolution (locked)**: Do not implement the literal
   MPD wire protocol as a *replacement* for Subsonic, and do not implement
   Subsonic as a replacement for MPD. Instead, compose both for distinct
   concerns:
   - **Control/playback plane**: a real **MPD daemon** is the actual local
     audio player on the Pi, controlled via the **MPD wire protocol** (e.g.
     `python-mpd2` or equivalent) for `play/pause/next/prev/seek/volume`.
     Provisioning/running that MPD daemon itself is treated like
     `shairport-sync`/Soloist: an already-provisioned external service,
     **out of scope for this repository's code** (Phase 0/1 boundary per the
     constitution's preamble). This repo only writes the Python client that
     talks to it.
   - **Library/metadata/stream-resolution plane**: a standard **Subsonic REST
     API** client (`ping`, `getArtists`, `getAlbumList2`, `search3`,
     `getPlaylists`, `getPlaylist`, `getCoverArt`, `stream`, etc.) is used to
     browse Navidrome's catalog and construct authenticated `stream.view`
     URLs. Those URLs are handed to the MPD daemon to enqueue/play — MPD
     itself fetches and decodes the remote HTTP stream; no audio decoding
     happens in Python.
   - This directly satisfies "build out the mpd source" (real MPD protocol
     control) and "Navidrome + Subsonic API" (real Subsonic library/stream
     resolution) simultaneously, without a speculative dual-backend
     abstraction (not a Principle IV/YAGNI violation — both protocols are
     used for genuinely distinct concerns, not as interchangeable
     alternatives to each other).
2. **Playback locus (locked)**: The Pi plays the audio. It does so via the
   external MPD daemon (not via Python-side decoding, and not via "remote
   control of another device" — Navidrome/Subsonic has no Spotify-Connect-like
   remote-device-control capability to piggyback on).
3. **Browse scope (locked)**: This feature is **transport + browse**, not
   transport-only. It must add Navidrome library browse/search (artists,
   albums, songs, playlists) via the Subsonic client, plus corresponding
   backend endpoints and frontend views/screens — not just make the `Source`
   transport methods work.
4. **Server-agnostic boundary (locked)**: Agnosticism applies on **two
   independent axes**, each kept strictly generic (no server-specific
   extensions assumed as load-bearing):
   - The **MPD control protocol** is standard and inherently player-agnostic
     (it's not Navidrome-specific at all).
   - The **Subsonic API usage** is restricted to the **strict, standard
     Subsonic REST API surface** (not Navidrome-only extensions), so the
     library/browse/stream-resolution client works unmodified against any
     Subsonic-compliant server (Navidrome, Airsonic, Gonic, etc.), even
     though Navidrome is the concrete server used for development/testing.

## Explicitly Deferred / Open (NOT yet decided — for upcoming spec/plan work)

- Exact new backend endpoint shapes for Navidrome browse/search (whether to
  mirror the existing `/api/spotify/*` pattern with a parallel `/api/subsonic/*`
  (or similarly named) surface, or to introduce a more generalized/shared
  browse abstraction now that a second provider exists) — a real design
  decision for Phase 3/5, not resolved in Discovery.
  Existing `Browse`/`library-view.js`/`search-view.js` remain fully
  Spotify-specific as of this snapshot; whether/how they are refactored to
  share code with the new Navidrome browse surface is open.
- Exact Settings field names/shape for Navidrome/Subsonic connection config
  (base URL, auth strategy — Subsonic supports both legacy cleartext/MD5-token
  `password`/`token`+`salt` auth; which to use, and how credentials are
  validated/secured in `.env`, following the `SPOTIFY_CLIENT_ID`/`SOLOIST_WS`
  pattern in `app/config.py`) — not yet decided.
- How the adapter maps Subsonic/MPD state into `NowPlaying` (e.g. art_url
  proxying akin to `/art/spotify`'s `SpotifyArtworkProxy`, since Subsonic
  `getCoverArt` requires authenticated requests and raw Navidrome URLs should
  not be exposed directly to the frontend) — to be designed, not decided.
- Whether/how MPD daemon unavailability (not yet started, wrong host, or the
  network-reachable Navidrome being down) is surfaced through the existing
  health/status mechanism (Principle VII) — to be specified.
- Exact UI/navigation shape for the new library/browse screens (new nav
  entry vs. extending existing Library/Search views) — implementation detail
  for planning, not decided in Discovery.
- MPD daemon host/port discovery and whether it is assumed loopback-only
  (like Soloist) or LAN-reachable — relevant because a real MPD daemon driven
  by remote Subsonic stream URLs may reasonably run on the same Pi (loopback)
  while Navidrome itself is remote (LAN) — not yet decided.

## Phase 3 Definition (2026-11-10)

Phase 3 is complete on GPT-5.6 (Terra). The authoritative feature
specification is `specs/008-mpd-navidrome-playback/spec.md`, and
`.specify/feature.json` points to that directory. The specification records:

- Real MPD protocol control as the local Pi playback plane; the external MPD
  daemon remains out of scope for provisioning or audio decoding.
- Strict standard Subsonic REST usage for server health, catalog browse/search,
  artwork, and stream resolution. No Navidrome-only extension is required.
- Local-library browsing and track selection in addition to generic transport,
  while preserving source-agnostic Hub/control behavior and existing
  Spotify/AirPlay operation.
- Same-origin artwork and backend-only handling of all server credentials,
  auth material, authenticated stream URLs, and upstream error bodies.
- Mock-only test requirements for external I/O, graceful dependency failure
  and recovery, plus source-asset/built-asset browser coverage and the existing
  approved frontend size limits.

The specification deliberately retains these implementation decisions for
Phase 4 clarification and Phase 5 planning: public API shape and whether
existing Spotify-specific browse code should be generalized; configuration
field names and authentication representation; exact mapping from MPD status
to `NowPlaying`; health/reconnection presentation; UI navigation layout; and
MPD host/port validation.

## Phase 4 Clarification (2026-11-10)

Phase 4 is complete on GPT-5.6 (Sol) at greater than 90% confidence. Five
high-impact decisions were integrated into
`specs/008-mpd-navidrome-playback/spec.md`:

- Selecting a track replaces MPD's queue with the visible album or playlist
  context and starts the selected track; a standalone result creates a
  one-track queue.
- Subsonic requests use salted-token authentication only, with a fresh random
  salt and token derived from the backend-only configured password for every
  request.
- MPD is a loopback-only control endpoint running on the Countertop Pi;
  non-loopback MPD configuration is rejected.
- A Subsonic server may use HTTP only on loopback or private-network
  addresses; all other hosts require HTTPS before credentials are sent.
- MPD is authoritative for live transport fields, while mapped Subsonic data
  supplies display metadata and artwork; available MPD tags are the fallback.

Public API route names, shared browse-component boundaries, concrete settings
field names, retry/backoff parameters, and UI navigation layout remain Phase 5
design decisions because they do not alter the clarified behavior or
acceptance criteria.

## Phase State

Phase 1 anchor is complete: `constitution.md` (v1.1.0) was read and its
Immutable Laws were acknowledged for this feature.

Phase 2 Discovery is complete: intent was explicitly confirmed with the user,
including the MPD-daemon-as-player plus Subsonic-as-library architecture.

Phase 3 Definition is complete: `specs/008-mpd-navidrome-playback/spec.md`
defines the functional scope and measurable success criteria.

Phase 4 Clarification is complete at 94% confidence: all implementation-
shaping functional and security ambiguities identified within the five-question
limit are resolved in the specification.

## Phase 5 Plan and Tasks (2026-11-10)

Phase 5 is complete on GPT-5.6 (Terra). Its executable source of truth is
`specs/008-mpd-navidrome-playback/plan.md` and
`specs/008-mpd-navidrome-playback/tasks.md`, with research and design artifacts
at `research.md`, `data-model.md`, `contracts/ui-rendering.md`, and
`quickstart.md`.

- The plan chooses `python-mpd2`, isolated behind `MpdSource` with threaded
  protocol work and reconnect monitoring, while retaining the existing generic
  Hub and control endpoint.
- A new backend-only `SubsonicClient` uses only standard endpoints and fresh
  salted-token authentication for every request. Settings enforce loopback MPD
  and the clarified Subsonic HTTP/TLS policy.
- `LocalBrowse` and `/api/local/*` deliberately remain parallel to the
  Spotify-specific browse layer; sharing is limited to matching UI primitives,
  avoiding a premature provider abstraction.
- Local selections replace MPD's queue using resolved backend-only stream URLs;
  MPD supplies transport truth, and mapped catalog data with same-origin
  artwork supplies display data.
- The 51 dependency-ordered tasks require red-green-refactor test slices,
  mock-only external I/O, source/built-asset browser checks, secret-safety
  assertions, and existing immutable production size limits.

## Phase 6 Analyze and Remediation (2026-11-10)

Phase 6 is complete on Claude Sonnet 5. The repo-local `speckit-analyze` skill
ran its strictly read-only cross-artifact review of `spec.md`, `plan.md`,
`tasks.md`, and `constitution.md` (v1.1.0) and reported zero CRITICAL/HIGH
findings and four LOW-severity findings. This phase then applied the
remediation itself, as a distinct step owned by Phase 6 rather than by the
read-only sub-skill:

- **Terminology drift (I1)**: Retitled `spec.md` ("MPD Navidrome Playback" →
  "MPD + Standard Subsonic Playback") and its User Story 1 heading ("Play
  Navidrome Music Locally" → "Play Local Subsonic Music"); mirrored both
  changes in `tasks.md`'s title and Phase 3 heading, so no artifact title
  implies a Navidrome-specific (rather than standard-Subsonic-generic)
  feature. Remaining "Navidrome" mentions are the original user-input quote
  and explicit "Navidrome-only extensions forbidden" genericity statements,
  which are correct as written.
- **Underspecified FR-013 coverage (U1)**: Strengthened T013 in `tasks.md` to
  explicitly assert `/api/local/play` never returns a stream URL or any
  proxied/streamed audio payload, tying the test directly to FR-013 (no audio
  decoding or media proxying in Python).
- **FR-011/FR-012 process-rule coverage (C1)**: Informational only; these are
  cross-cutting process requirements already enforced structurally by every
  task's test-first/mock-only directive. No edit required.
- **Task-phrasing inconsistency (F1)**: Annotated T036 in `tasks.md` to note
  `hub.py` is already fully source-agnostic, so the task may legitimately be
  a no-op; implementers must not add source-identity branching just to force
  a change.

No constitution violations were found. PAR-002's frozen byte limits
(33,971/12,455 raw/gzip JS; 15,622/4,135 raw/gzip CSS) were confirmed to match
the current `backend/web/tests/verify-release.test.js` baseline exactly, and
all 16 functional/production requirements (FR-001 through FR-013, PAR-001
through PAR-003) map to at least one task after remediation.

**Phase 6 confidence score: 97% (GO).** This meets the ≥90% threshold required
to proceed to Phase 7 without looping back to Phase 4/5.

## Next Phase

Phase 7 Implement requires a **new session** on **GPT-5.6 (Sol)** and the
user issuing `/speckit.implement`. Bootstrap from this snapshot (Phase 6
confidence score: 97%, recorded above and in `tasks.md`), the constitution,
and `specs/008-mpd-navidrome-playback/plan.md`/`tasks.md` as the strict
implementation manifest. Use `tasks.md` to track "Code Reality" after each
major implementation block.
