# Phase 0 Research: Home Redesign and Wake Fix

## Decision: replace the boot placeholder at the Preact mount boundary

- **Decision**: Clear the `#app` mount node immediately before `render(h(App),
  mountNode)` and retain the static HTML only for the pre-JavaScript startup
  interval.
- **Rationale**: Preact renders into, rather than automatically clearing, the
  existing mount node. The static `.loading-shell` otherwise remains below the
  live `.app-shell`, stays scrollable/focusable, and receives perceived first
  input after wake. Clearing the mount node removes it structurally while
  preserving the initial no-JavaScript/boot message.
- **Alternatives considered**: Hiding the placeholder with CSS fails
  FR-001 because the node remains reachable. Deleting static markup entirely
  loses the intended startup state. Changing idle-overlay behavior targets a
  confirmed unrelated subsystem.

## Decision: observe normalized source updates in a bounded application service

- **Decision**: Add `RecentHistory` with a maximum of 30 session events and
  inject its observer between source callbacks and `Hub.update` in the app
  composition root. It records a source event only when a source begins
  playback or changes the identity of a currently playing track, preventing
  adapter heartbeat duplicates while retaining repeat plays after a stop/pause
  transition. `LocalBrowse` records its already validated opaque track ID after
  successful queue replacement, because generic `NowPlaying` deliberately does
  not carry a local catalog/replay identifier.
- **Rationale**: `Source` adapters already publish normalized `NowPlaying`;
  observing them preserves source abstraction and avoids making the Hub,
  generic transports, or frontend parse source wire formats. The local browse
  boundary already owns a validated replay payload, so it can retain the
  missing opaque local ID without expanding the generic transport state.
  Session history disappears on process restart by design.
- **Alternatives considered**: Adding history methods to every `Source`
  duplicates logic and violates source-agnostic orchestration. Recording only
  the Hub's active state loses events suppressed by arbitration. A database
  violates the explicitly non-persistent scope.

## Decision: define an aggregate, normalized Home recent endpoint

- **Decision**: Add `GET /api/home/recent`, which retrieves Spotify recent
  events, combines them with session events, sorts timestamp descending, and
  returns at most 30 safe DTOs. Retain `/api/spotify/recent` for unchanged
  Spotify-only callers outside Home.
- **Rationale**: A single contract lets the Home collection keep its existing
  loading/retry/empty/unavailable presentation while accurately identifying
  source and replay ability. Spotify normalization must retain `played_at`;
  Local/AirPlay session events supply timestamps at observation.
- **Alternatives considered**: Multiple frontend fetches create inconsistent
  sorting/error handling. A display-only Spotify badge is misleading. Reusing
  a Spotify URI for Local routes breaks provider boundaries.

## Decision: replay through source-owned actions, not generic controls

- **Decision**: Give recent events an explicit `replay` descriptor: Spotify
  uses the existing safe Spotify play route, MPD/Local uses the existing
  validated local-play payload, and AirPlay omits replay. The frontend selects
  actions from this descriptor and never sends AirPlay replay requests.
- **Rationale**: Generic controls operate only on the Hub's active source and
  cannot recreate arbitrary historic tracks. The current local play contract
  already owns opaque-ID validation and queue replacement.
- **Alternatives considered**: A new source-name switch in Hub/control would
  violate the pluggable source law. Inventing an AirPlay replay request
  misrepresents an externally owned stream.

## Decision: source rows are presentation metadata with navigation callbacks

- **Decision**: Home constructs three fixed configured source entries from
  existing health data: Spotify routes to Library when healthy, Local routes
  to Local when healthy, and AirPlay stays visible as disabled "Playback
  only". Rows only call `setView`; they never call a source or control API.
- **Rationale**: This meets the configured-source discoverability requirement
  while preserving current Hub arbitration and known health behavior.
- **Alternatives considered**: Hiding unavailable sources removes useful
  state. Adding AirPlay health invents a capability the backend does not
  expose. Activating a source from Home changes playback just to browse.

## Decision: preserve the existing production build gate

- **Decision**: Make no build-system change. Add source and production browser
  coverage for the new Home workflows, run `npm run verify:release`, and
  record measured asset sizes in `quickstart.md`.
- **Rationale**: Existing esbuild manifests, no-source-map enforcement, and
  fixed raw/gzip limits satisfy the constitution and are sufficient for this
  incremental UI.
- **Alternatives considered**: Serving source modules in production violates
  the constitution; loosening limits preemptively has no justification.
