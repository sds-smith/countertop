# Feature Specification: Restore Production Bundle Budget

**Feature Branch**: `011-restore-production-budget`  
**Created**: 2026-11-11  
**Status**: Draft  
**Input**: User description: "Restore the frontend production bundle to the existing approved JavaScript and CSS size budgets, removing only the Search UI surface and preserving all other behavior."

## Clarifications

### Session 2026-11-11

- Q: Should a budget increase remain an allowed fallback within this feature? → A: Yes. A reviewed budget increase may replace the existing limits if reductions are insufficient.
- Q: What evidence must exist before replacement budgets may be adopted? → A: All allowed reductions attempted; remaining overage and blocking constraints documented.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Release a Budget-Compliant Client (Priority: P1)

As the appliance maintainer, I can run the existing production release
verification successfully while the frontend size budgets remain explicit,
reviewed release-policy values, so the Raspberry Pi receives a
resource-conscious client.

**Why this priority**: A failing release gate blocks delivery and the
over-budget client violates the appliance resource constraint.

**Independent Test**: Build the production client and run its existing release
verification; it reports both assets at or below the approved raw and
compressed limits, including explicitly reviewed replacement limits if the
documented fallback is required.

**Acceptance Scenarios**:

1. **Given** the approved JavaScript and CSS size limits, **When** the
   production client is built and verified, **Then** the release verification
   passes under the existing limits or under explicitly justified, reviewed,
   source-controlled replacement limits if reduction proves insufficient.
2. **Given** a repeated production build from unchanged source, **When** the
   output is measured twice, **Then** the generated asset set and reported
   sizes are identical.
3. **Given** the build produces client assets, **When** the production server
   serves the application, **Then** it serves only the generated assets and no
   source maps are included.

---

### User Story 2 - Navigate the Reduced Music Surface (Priority: P2)

As a listener, I can navigate directly among Home, Now Playing, Spotify, and
Local without a Search destination, so the client omits a nonessential
frontend surface while preserving the music experiences that remain.

**Why this priority**: Removing the explicitly approved Search surface is the
only permitted user-visible functional reduction and provides meaningful
bundle-size savings.

**Independent Test**: Open the generated production client, inspect the main
navigation, and navigate to Spotify and Local without encountering a main or
Local Search screen.

**Acceptance Scenarios**:

1. **Given** a listener opens the main navigation, **When** the client
   renders, **Then** the destinations appear in this exact order: Home, Now
   Playing, Spotify, Local.
2. **Given** a listener selects Local, **When** the Local destination opens,
   **Then** it opens its library rather than a Search screen.
3. **Given** a listener uses the client, **When** they inspect all reachable
   frontend destinations, **Then** neither a main Search destination nor a
   Local Search sub-screen is available.

---

### User Story 3 - Preserve Existing Playback Experiences (Priority: P3)

As a listener, I retain the existing non-Search playback and browsing
experience while the client is reduced, so a size-focused change does not
regress the appliance's core music controls.

**Why this priority**: The size reduction must not trade away established
Home, transport, Spotify, Local library, or source-availability behavior.

**Independent Test**: Run the existing automated coverage for non-Search
journeys against the generated production assets with external interactions
mocked.

**Acceptance Scenarios**:

1. **Given** Home has Spotify, Local, and AirPlay source cards, **When** the
   client renders Home, **Then** their order and existing behavior remain
   unchanged.
2. **Given** a listener uses playback controls or browses Spotify and Local
   libraries, **When** the reduced client is used, **Then** established
   non-Search journeys continue to work.
3. **Given** a backend search capability exists, **When** this feature is
   delivered, **Then** its endpoint behavior remains unchanged because this
   feature affects only the frontend surface.

### Edge Cases

- The size reduction does not close the gap while preserving all required
  non-Search behavior; replacement budgets are permitted only after all
  allowed reductions have been attempted and the remaining measured overage
  and blocking constraints are documented, through an explicit, justified,
  reviewed, source-controlled change with matching release-gate coverage.
- A removed Search state remains reachable through an old navigation path;
  the frontend must present only the remaining supported destinations.
- A size-saving edit changes a source card, transport control, or browsing
  journey not designated for removal; existing automated coverage must detect
  the regression.
- A build appears small enough but differs between identical runs or exposes
  source maps; it does not satisfy this feature's release outcome.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The production client MUST first target the existing approved
  size limits: JavaScript at or below 33,971 raw bytes and 12,455 deterministic
  gzip bytes, and CSS at or below 15,622 raw bytes and 4,135 deterministic gzip
  bytes. If reduction proves insufficient, it MUST instead meet replacement
  limits approved through FR-011.
- **FR-002**: The frontend MUST remove the main Search destination and the
  Local Search sub-screen, including their frontend-only interactions and
  presentation.
- **FR-003**: The main navigation MUST contain exactly Home, Now Playing,
  Spotify, and Local in that order; Spotify is the user-visible replacement
  label for the former Library destination.
- **FR-004**: The Local destination MUST open its existing library experience
  and continue to support its existing detail experience; it MUST not expose a
  Search screen.
- **FR-005**: The reduction MUST preserve the existing non-Search Home
  behavior, including the Spotify, Local, AirPlay source-card order and
  recent-history workflow.
- **FR-006**: The reduction MUST preserve source-agnostic playback
  arbitration, generic transport behavior, source availability behavior, and
  all non-Search Spotify and Local browsing journeys.
- **FR-007**: This feature MUST NOT change backend routes, handlers, tests,
  search endpoint behavior, MPD, Subsonic, backend health, or playback
  application behavior.
- **FR-008**: The frontend source structure MUST remain readable and
  maintainable, verified by the existing `npm run lint` and `npm run format`
  gates passing and by scope review confirming no merged units; this feature
  MUST NOT replace the existing UI library, merge separate view, hook, or
  helper units solely to reduce bytes, or introduce lazy loading or code
  splitting as a size-reduction technique.
- **FR-009**: The frontend MUST remove only unused Search-related frontend
  behavior and presentation; it MUST retain all other user-facing features.
- **FR-010**: Automated tests MUST first establish the intended absent Search
  surface and updated navigation before the production change, and all
  external I/O in application tests MUST remain mocked.
- **FR-011**: If meeting the approved limits proves impossible without
  violating these requirements, reviewed replacement limits MAY be adopted
  only after all allowed reductions have been attempted and the remaining
  measured overage and blocking constraints are documented. The replacement
  MUST be an explicit, justified, source-controlled fallback with matching
  release-gate coverage; once adopted, the replacement values become the
  approved limits for this feature and MUST NOT be introduced as a silent
  relaxation.

### Production Asset Requirements *(include for frontend production changes)*

- **PAR-001**: The existing production frontend entry points MUST continue to
  produce the only assets served in production, bundled and minified by
  esbuild without source maps.
- **PAR-002**: Production JavaScript and CSS MUST remain within the raw and
  deterministic gzip limits stated in FR-001.
- **PAR-003**: Automated browser verification MUST exercise the generated
  production assets, including the reduced navigation and preserved Home
  source-card journey.
- **PAR-004**: The production build MUST continue to emit exactly the
  established client asset set, and repeated builds from unchanged source MUST
  be byte-identical.

### Key Entities

- **Production Asset Budget**: The approved raw and deterministic
  gzip-compressed size limits used by the release verification.
- **Frontend Navigation Surface**: The listener-visible set of main
  destinations and Local sub-screens available in the production client.
- **Generated Production Client**: The reproducible, minified asset set that
  the appliance serves to the kiosk.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Production release verification passes with JavaScript at or
  below 33,971 raw bytes and 12,455 deterministic gzip bytes, and CSS at or
  below 15,622 raw bytes and 4,135 deterministic gzip bytes, unless explicitly
  reviewed replacement limits are adopted under FR-011; in that case,
  verification passes against those source-controlled limits.
- **SC-002**: Two production builds from unchanged source produce
  byte-identical generated client assets and no source maps.
- **SC-003**: Automated verification of the generated client shows exactly
  four main destinations, ordered Home, Now Playing, Spotify, Local, with no
  reachable main or Local Search screen.
- **SC-004**: 100% of existing automated non-Search production-client
  journeys continue to pass, including Home source-card order, browsing, and
  transport coverage.
- **SC-005**: The backend search endpoint test suite has no behavior changes
  attributable to this frontend-only feature.

## Assumptions

- The existing production size limits are release-policy values rather than
  values recalculated automatically from the current build; they remain the
  primary target but may be replaced only through the reviewed FR-011 fallback.
- The measured overage is genuine accumulated frontend growth, not a build
  configuration defect.
- Removing the two Search frontend surfaces is the only approved
  user-visible feature removal for this work.
- Existing backend search capabilities remain supported for other consumers
  even though the frontend no longer presents Search.
- The existing generated-production-asset verification process remains the
  authoritative release gate.

## Out of Scope

- Backend route, handler, endpoint, or backend test changes.
- Changes to MPD, Subsonic, backend health, source adapters, Hub arbitration,
  or generic transport behavior.
- Removal of any frontend feature other than the main and Local Search
  surfaces.
- Replacing the UI library, merging readable frontend modules solely for
  bundle size, lazy loading, code splitting, or adding a new bundler.
- Deployment tooling or changes to the production asset-serving boundary.
