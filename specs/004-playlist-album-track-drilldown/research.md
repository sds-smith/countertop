# Phase 0 Research: Playlist and Album Track Drill-Down

## Decision: One validated collection-detail endpoint

Use `GET /api/spotify/collections/{kind}/{collection_id}?offset={offset}`,
where `kind` is `playlist` or `album` and `offset` is a non-negative integer.
The server fixes the page size at 25 rather than accepting a client-supplied
limit.

**Rationale**: One route keeps the frontend source-agnostic about Spotify
response formats, has a small stable request shape, and makes the bounded
resource guarantee enforceable at the API boundary. The existing browse
records already expose `kind` and Spotify URIs, from which `kind` and ID can be
derived before the request.

**Alternatives considered**: Two kind-specific routes duplicate request/error
handling; accepting arbitrary `limit` weakens the Pi memory/DOM budget; a raw
URI query parameter makes validation and route semantics less clear.

## Decision: Normalize a `CollectionPage` response

Return collection title/artwork plus an ordered entry page with `next_offset`
instead of forwarding Spotipy's shape. Each entry retains its upstream ordinal,
whether or not it is playable.

**Rationale**: Spotify playlist entries wrap tracks and can be null, while
album entries are tracks directly. Normalizing once in `Browse` prevents the
frontend from parsing provider wire data. The ordinal is the only reliable
contextual-play offset when earlier entries are unavailable.

**Alternatives considered**: Reusing `normalizeBrowseItems` loses duration,
availability, and ordinal; dropping unavailable items corrupts later offsets;
returning raw Spotify JSON violates layering and risks remote URL exposure.

## Decision: Cache detail metadata and pages with the existing LRU

Use `BoundedTTLCache` with distinct keys for collection metadata and
`kind:id:offset` pages. Cache pages for 60 seconds and metadata for 300
seconds; preserve the existing 256-entry global capacity and defensive copies.

**Rationale**: It reuses the project's tested bounded cache and avoids
unbounded collection retention. A short page TTL permits reopening a collection
to obtain current state while preventing immediate redundant requests.

**Alternatives considered**: Fetching all pages on open is unbounded in memory,
DOM nodes, and upstream work; persistent caching adds unnecessary storage and
invalidation complexity; no detail cache makes repeat browsing expensive.

## Decision: Extend Spotify-only play with an optional ordinal

Keep `POST /api/spotify/play` with `{"uri": "<spotify URI>"}` unchanged for
direct card play. Permit `{"uri": "<playlist-or-album URI>", "offset": <int>}`
only for contextual track-row playback. `main.py` validates the URI kind and
offset, then delegates a loopback contextual command to `SoloistSource`.

**Rationale**: This preserves deployed card callers while reusing the
established authenticated Spotify route and its generic 503 failure behavior.
Content selection is already Spotify-specific; it must not be modeled as a new
generic `Source` transport capability.

**Alternatives considered**: A new play endpoint duplicates source
availability/error handling; sending a track URI plays outside its collection;
altering `/api/control` couples generic transport to Spotify content.

## Decision: Retain origin browse state, discard drill-down state on Back

Maintain the existing Home, Library, and Search state objects while a `detail`
view holds one visit's collection/page state. Capture the origin view and its
scroll position before opening. Back restores that view and scroll position,
then clears detail state so reopening fetches again.

**Rationale**: The current single-file Preact view already retains browse
state in component state; a small explicit detail state avoids a router or
global store while honoring return behavior.

**Alternatives considered**: Resetting origin state loses search/filter/scroll
state; retaining detail state makes reopening stale; a router/store adds
machinery for one view.

## Decision: Test through the current seams

Use fake Spotipy clients in pytest, mocked Soloist `_command` calls, Node tests
for pure frontend response/state helpers, and Playwright routes/WebSockets for
full flows. No test connects to Spotify, Soloist, artwork hosts, or hardware.

**Rationale**: These are existing test conventions and satisfy the
constitution's mandatory test-first and mock-only requirements.
