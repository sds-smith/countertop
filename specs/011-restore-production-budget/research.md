# Research: Restore Production Bundle Budget

## Decision: Remove the two client-only Search surfaces and exclusive dependencies

**Rationale**: `app.js` imports `views/search-view.js`, exposes main Search
navigation, and conditionally renders Spotify and Local Search views. Spotify
Search state/requests are isolated in `hooks/use-browse-collections.js`; Local
Search state/requests are isolated in `hooks/use-local-browse.js`. Their
normalizers, result rendering, CSS, and tests become unreachable after removal.

**Alternatives considered**: CSS hiding was rejected because it retains bytes
and a reachable state. Removing backend endpoints was rejected by FR-007.
Removing other browse/playback features was rejected because Search is the only
approved user-visible removal.

## Decision: Preserve the `library` key and change only its visible label to Spotify

**Rationale**: Source cards, hooks, collection-detail origins, and tests use
the `library` key. The requirement changes display text, not implementation
identity; retaining it avoids unnecessary routing/module churn.

**Alternatives considered**: Renaming keys, files, hooks, and views is an
unnecessary architectural refactor with added regression risk.

## Decision: Add mock-only generated-asset coverage before source removal

**Rationale**: `now-playing.spec.js` supplies same-origin route/WebSocket
mocks, and `verify-release.mjs` invokes production Playwright against `dist`.
Test exact navigation, absence of both Search surfaces, direct Local library
entry, retained Home source order, and non-Search journeys first.

**Alternatives considered**: Raw-module-only tests do not meet PAR-003. Real
Spotify, Subsonic, MPD, PipeWire, or hardware I/O violates the constitution.

## Decision: Retain current release policy as the initial gate

**Rationale**: `verify-release.mjs` uses fixed limits and deterministic gzip;
`build-production.mjs` produces a fixed asset set with no source maps. Baseline
is 45,213 raw / 15,077 gzip JavaScript and 18,326 raw / 4,586 gzip CSS, above
the approved 33,971 / 12,455 JavaScript and 15,622 / 4,135 CSS limits. Measure
the result rather than assuming Search removal is sufficient.

**Alternatives considered**: Automatically using output as the limit, raising
limits first, or adding lazy loading, splitting, another bundler, or
dependencies would violate the specification or constitution.

## Decision: Make replacement budgets conditional and reviewable

**Rationale**: If all permitted reductions cannot meet the old limits, document
the reductions, exact remaining overage, and blocking constraints. Only then
may `APPROVED_PRODUCTION_LIMITS` and matching tests receive reviewed,
source-controlled replacement values.
