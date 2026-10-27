# Research: Library View and Browse

## Decision: Reuse the existing Spotify browse and artwork contracts

**Rationale**: `Browse` already supplies bounded, cached playlists (50),
albums (50), recently played tracks (30), and search groups (10 each).
`spotify_artwork_path()` validates Spotify CDN URLs and emits a same-origin
proxy path. Calling it from `_normalize()` ensures all browse responses obey
the artwork boundary before the browser sees them.

**Alternatives considered**:

- Let the browser validate/proxy raw CDN URLs: rejected because it duplicates
  the allowlist and exposes a remote address to the UI.
- Add new browse endpoints or change response shapes: rejected because the
  specified endpoints and existing clients must retain their contracts.

## Decision: Use root-level in-memory Preact view state, not routing

**Rationale**: A `view` state in `App` provides the four destinations without
adding a dependency, URL/history state, or route lifecycle that could disrupt
the persistent WebSocket, health, and idle effects. This fits the constrained
kiosk and the existing single-file Preact application.

**Alternatives considered**:

- A router library: rejected due to new bundle/runtime cost.
- Hash or history routing: rejected as unnecessary state, test surface, and
  browser-history behavior for a single kiosk session.

## Decision: Use a shared explicit request-state model for collections

**Rationale**: A small pure helper should normalize collection transitions to
`idle`, `loading`, `success`, or `unavailable`, and safely parse expected JSON
shapes. Home's two collections remain independent, Library fetches on tab
selection, and Search runs only on explicit valid submission. Failed states
retain a retry callback without a timer.

**Alternatives considered**:

- One global browse request/error state: rejected because an unavailable
  collection would obscure available content.
- Background retries or debounced search: rejected by the bounded-network
  requirement and explicit-submission specification.

## Decision: Reuse generic cards and state panels within `app.js`

**Rationale**: Shared card, artwork fallback, state panel, and action helpers
avoid duplicating markup across Home, Library, and Search while preserving the
current intentionally lightweight no-build frontend.

**Alternatives considered**:

- New component files and a component tree: rejected as needless structure for
  a small established single-file app.
- Per-view duplicated cards: rejected under DRY and increases accessibility
  regression risk.

## Decision: Test with deterministic mocked I/O at existing layers

**Rationale**: pytest can prove normalized artwork never contains unapproved
URLs. Node tests cover pure trimming/request-state helpers. Playwright already
mocks `/ws`, health, and API calls; extending it proves user-visible states,
actions, accessibility, dimensions, and the preservation of live playback
without network, credentials, or hardware.

**Alternatives considered**:

- Manual-only Pi/Spotify validation: rejected by the constitution's mandatory
  deterministic automated coverage.
- Browser requests to Spotify artwork: rejected by the same-origin security
  boundary.
