# Research: Fix Playback Accuracy

## Decision: Use explicit state revisions for authoritative positions and track changes

**Rationale**: The client currently resets its `performance.now()` anchor for every full-state WebSocket broadcast. A monotonically increasing position revision, emitted only when the adapter accepts an authoritative position, lets the client replace its anchor only when the position basis changes. A stable track identity/revision lets the client reset to zero for a confirmed new track without a position. This works for backward seeks because recency is established by event revision, not numeric position.

**Alternatives considered**:

- Infer a new position from changed `position_ms`: rejected because a valid seek can lower it and repeated positions are valid.
- Use a server monotonic timestamp: rejected because it is not comparable to browser `performance.now()` and adds clock semantics the client does not need.
- Keep a frontend-only metadata heuristic: rejected because the adapter has authoritative event boundaries that the UI cannot safely reconstruct.

## Decision: Keep Spotify identity gating inside SoloistSource

**Rationale**: Soloist broadcasts account-wide Spotify Connect state. Only its explicit `is_active` signal identifies Countertop as the active device, and the signal may be omitted. `SoloistSource` retains its last explicit identity across omissions and publishes stopped/inactive state when explicitly inactive. This preserves hub source-agnostic arbitration.

**Alternatives considered**:

- Filter Spotify states in `Hub`: rejected because the hub must not know Soloist protocol fields or Spotify device identity.
- Treat missing identity as false: rejected because it incorrectly ends an established active session.
- Retain provider recent-played entries: rejected because Spotify's API entries lack a verifiable Countertop device identity.

## Decision: Use a content-derived AirPlay artwork version

**Rationale**: Hashing non-empty artwork bytes produces a client-visible query token that changes only when image content changes. The static `/art/airplay` route can keep its long cache lifetime because each changed image has a new URL; identical artwork retains cache reuse. A confirmed AirPlay track change clears the artwork reference immediately, so the frontend renders its existing fallback while waiting for artwork.

**Alternatives considered**:

- Always disable caching: rejected because it prevents reuse for unchanged artwork and is unnecessary.
- Increment a counter: viable, but it invalidates cache for duplicate artwork and has no value after restart; a content hash avoids both costs.
- Depend on a browser cache refresh: rejected because it does not make the artwork reference correctly represent the current track.

## Decision: Drive range fills from input values using a CSS custom property

**Rationale**: Both range controls share `.range`; a computed percentage provided on each input makes their fill use the same normalized value as their native thumbs, including 0% and 100%, without a new UI dependency.

**Alternatives considered**:

- Fixed CSS gradient stops: rejected because they are unrelated to values.
- Separate volume and seek styling implementations: rejected because it duplicates the same range presentation behavior.

## Decision: Defer MPD-specific changes until target-hardware evidence exists

**Rationale**: MPD polls authoritative elapsed time and its volume command does not publish a state directly. The shared client re-anchor defect is known; no MPD adapter correction is justified until a target-Pi test shows an additional source-side cause.

**Alternatives considered**:

- Change MPD volume or mixer behavior speculatively: rejected as out of scope and a risk to established listener-facing volume behavior.
