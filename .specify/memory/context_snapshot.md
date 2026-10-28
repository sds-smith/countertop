# Context Snapshot — New Feature Initialization

**Feature:** `004-playlist-album-track-drilldown`

## User Intent

Start a new Spec-Kit feature for Playlist and album track-list drill-down,
implementing the deferred work identified in Phase 3B.5 of
`countertop_streamer_build_guide_option_b_soloist.md`.

The completed prior feature context has been purged from `.specify/memory/`.
Its historical artifacts are not the active feature source of truth.

## Scope Anchor

The feature should let a listener open a playlist or album from the existing
library/browse UI, view a bounded track list, and perform the appropriate
track actions. The exact backend contract, normalized data model, caching
policy, loading/empty/unavailable behavior, navigation/state handling, and
acceptance coverage must be established through Discovery and the subsequent
Spec-Kit artifacts.

## Non-Negotiable Constraints

- Read and follow `constitution.md`; test-first development is mandatory.
- Automated external I/O must be mocked; tests must not contact Spotify, Soloist,
  the Pi, or external artwork hosts.
- Preserve source-agnostic transport controls and live Now Playing behavior.
- Keep the Raspberry Pi 3B+/1 GB resource budget in mind: bounded responses,
  DOM, caches, and network activity; no speculative frontend dependencies.
- Keep artwork same-origin through the existing bounded proxy; never expose
  secrets or place arbitrary remote artwork URLs in the browser.
- Preserve the existing static Preact frontend architecture unless Discovery
  and planning justify a constrained change.

## Intent Lock (confirmed with user)

1. **Card behavior (everywhere — Home, Library, Search):** Playlist/album
   cards keep today's existing direct "Play" action (`POST
   /api/spotify/play` with the playlist/album URI, unchanged) **plus** a new
   open affordance (e.g. tap/chevron) that navigates into a new track-list
   drill-down screen. This applies uniformly across all three existing views
   that render playlist/album cards, not just Library.
2. **Track-list screen:**
   - Header shows one large playlist/album artwork image (proxied
     same-origin through the existing `/art/spotify?url=...` proxy); track
     rows are text-only (track name, artist, duration) — explicitly NO
     per-row artwork, to keep DOM/network weight down (Principle V).
   - Tracks are paginated with a "Load more" control — bounded per-page
     fetch, not a single unbounded list and not infinite scroll.
   - Tapping a track triggers **contextual play**: it plays the whole
     album/playlist starting at that track's position (Spotify
     `context_uri` + `offset` semantics), NOT just that single track's URI
     in isolation.
   - No per-track Queue action in this feature (Search's existing per-track
     Queue action is unaffected and unchanged; drill-down tracks are
     play-only).
   - Back navigation returns to whichever view (Home/Library/Search)
     originated the drill-down. No in-memory persistence of previously
     fetched tracks or scroll position — reopening the same playlist/album
     re-fetches (subject to the new backend cache's TTL).
3. **Backend contract (new):** One or more new endpoints to fetch a
   playlist's or album's tracks, paginated (offset/limit or Spotify's native
   pagination cursor — exact shape deferred to research/plan). Whether this
   is implemented as two endpoints (`GET
   /api/spotify/playlist/{id}/tracks`, `GET
   /api/spotify/album/{id}/tracks`) or one generic endpoint parameterized by
   URI is an open planning decision — not locked by the user, explicitly
   deferred to `/speckit.plan` research. Response items should follow the
   existing normalized browse-item shape conventions where applicable
   (`kind`, `uri`, `name`, `subtitle`, `image`) plus whatever additional
   fields contextual play requires (e.g. position/offset, duration).
4. **Caching:** New track endpoint(s) MUST use the existing
   `BoundedTTLCache`/LRU pattern already implemented for
   playlists/albums/recent in `backend/app/browse.py` (same architectural
   approach; TTL value and cache key design, e.g. keyed by
   `(uri, page/offset)`, are planning-phase details). This was presented as
   a recommendation grounded in Principle IV (DRY — reuse existing cache
   abstraction) and Principle V (Pi resource budget — avoid redundant
   Spotify API calls on every open/back/reopen cycle) and accepted by the
   user without modification.
5. **Play contract extension:** `POST /api/spotify/play` currently accepts
   `{"uri": "spotify:..."}` for direct card-level play (track, album, or
   playlist URIs) — this shape and behavior is explicitly preserved
   unchanged for card-level Play. Contextual play from a track row inside
   drill-down will likely require extending this endpoint's accepted
   request body (e.g. an optional `context_uri` + `offset` pair) or adding
   a new endpoint — the user confirmed this split (existing endpoint/shape
   untouched for cards; new contextual capability needed only for
   in-drill-down track taps) but the exact request/response contract shape
   is explicitly NOT decided here and must be resolved in
   `/speckit.specify` and `/speckit.plan` against the real Spotify Web API
   playback-context semantics.
6. **Everything else carries over from the constitution and the shipped
   `003-library-view-and-browse` feature's established patterns**: test-first
   development with failing tests before implementation (Principle I);
   mock-only automated I/O — no automated test may contact Spotify, Soloist,
   the Pi, or an external artwork host; source-agnostic transport controls
   (`can.*` capability map) remain completely untouched by this
   Spotify-specific content feature (Principle II); layering stays intact —
   frontend does not parse Spotify wire formats, only consumes normalized
   backend JSON (Principle III); no new frontend dependency, router,
   bundler, or runtime — extend the existing single-file Preact app
   (`backend/web/app.js`, `client-core.js`, `app.css`) and existing
   pytest/Node/Playwright test suites, following the same
   loading/empty/success/`503`-unavailable state pattern already
   established for Home/Library/Search (Principle V, VII); artwork stays
   same-origin via the existing proxy, never a raw remote URL in the DOM
   (Principle VI).

## Explicitly Deferred / Open (NOT decided in Discovery)

- Exact new backend endpoint shape(s) (one generic vs. two
  resource-specific endpoints).
- Exact pagination mechanics (offset/limit vs. Spotify API's native cursor
  pagination) and the per-page bound size.
- Exact cache TTL value and cache key design for the new track cache.
- Exact `POST /api/spotify/play` contextual-play request/response contract
  change (or new endpoint) needed to support "play from track N" semantics.
- Exact open-affordance UI treatment on cards (chevron icon vs. whole-card
  tap-to-open with a separate Play button zone, etc.) — a plan/UI-detail
  decision, not a product-intent decision.

These are intentionally left open for `/speckit.specify` and
`/speckit.plan` to resolve against the real Spotify Web API and the
existing codebase, not because they're unresolved product decisions.

## Phase 4 Clarification Decisions

The Phase 4 investigation resolved five behavior and recovery ambiguities in
`spec.md`:

1. Unavailable or unplayable entries remain visible as disabled
   "Unavailable" rows. Their original ordinal positions are retained so later
   playable tracks use correct contextual playback offsets.
2. A failed Load more request preserves already displayed tracks and shows an
   inline error with a listener-controlled Retry action; it does not replace
   the whole list or retry indefinitely.
3. Back restores the originating browse view's existing browse data, filters
   or search query, results, and scroll position. The no-persistence rule
   applies only to drill-down tracks and drill-down scroll.
4. A collection whose entries are all unavailable still shows those disabled
   rows. Empty is reserved for a collection with zero entries.
5. A contextual playback failure preserves the track list, shows an explicit
   playback error, and permits another track selection attempt.

The remaining open items are implementation decisions intentionally deferred
to planning, not unresolved product behavior. Clarification confidence is 95%.

## Phase State

Phase 1 anchor is complete: `constitution.md` was read and its Immutable Laws
are acknowledged for this feature. Phase 2 Discovery is complete: intent was
explicitly confirmed with the user (see Intent Lock above).

Phase 3 Definition is complete. The durable feature specification is at
`specs/004-playlist-album-track-drilldown/spec.md`, with its completed quality
checklist at `specs/004-playlist-album-track-drilldown/checklists/requirements.md`.
It translates the intent lock into prioritized listener journeys, testable
functional requirements, bounded paging and resource outcomes, recovery
states, scope exclusions, and assumptions. The specification deliberately
defers implementation decisions about the collection-detail interface,
pagination representation and bound, cache expiry/key design, and contextual
playback request shape to planning.

Phase 4 Investigation is complete. Five accepted clarifications were encoded
in the specification, and the feature has reached 95% clarification
confidence.

Next phase: Phase 5 Manifest & Roadmap. Start a new session with GPT-5.6
(Terra) and confirm that you want to proceed to Plan.

## Phase 5 Plan and Tasks Decisions

Phase 5 is complete for `004-playlist-album-track-drilldown`. The generated
artifacts are the active source of truth:

- `specs/004-playlist-album-track-drilldown/plan.md`
- `specs/004-playlist-album-track-drilldown/research.md`
- `specs/004-playlist-album-track-drilldown/data-model.md`
- `specs/004-playlist-album-track-drilldown/contracts/frontend-api.md`
- `specs/004-playlist-album-track-drilldown/quickstart.md`
- `specs/004-playlist-album-track-drilldown/tasks.md`

The plan resolved the intentional implementation choices as follows:

1. Use `GET /api/spotify/collections/{kind}/{collection_id}?offset=N` for
   both collection kinds. `kind` is `playlist` or `album`, `offset` defaults
   to zero, and the server fixes page size to 25.
2. Normalize provider data into a collection header and ordered entries. Each
   entry includes `ordinal`, `uri`, `name`, `artist`, `duration_ms`, and
   `available`; unavailable entries remain in the response with their original
   ordinal. Collection art is always a same-origin proxy path or null.
3. Return `next_offset` (or null) to drive listener-controlled Load more.
   Store collection metadata and page values in the existing 256-entry
   `BoundedTTLCache`; use distinct keys, 300-second metadata TTL, and
   60-second page TTL. Never fetch an entire collection eagerly.
4. Preserve `POST /api/spotify/play` with a URI-only body for direct card
   Play. Extend it with an optional non-negative `offset` only for album/
   playlist contextual play. Route it to a Spotify/Soloist-specific loopback
   contextual command; do not add a generic `Source` transport capability or
   alter `Hub`, `/api/control`, `can.*`, or live Now Playing behavior.
5. The static Preact app retains Home, Library, and Search state while a
   one-visit detail view stores its origin and scroll position. Back restores
   the origin then discards detail pages/state; reopening requests the first
   page again, subject only to the short backend TTL.
6. Tests remain mock-only: fake Spotipy clients, mocked Soloist commands,
   Node pure-helper tests, and Playwright route/WebSocket mocks. No test
   contacts a live provider, artwork host, Pi, or playback service.

`tasks.md` contains 33 checklist-format tasks: 11 for US1, 9 for US2, and 5
for US3, plus setup/foundational/polish tasks. Each story starts with required
failing tests before runtime implementation. The generated plan’s
post-design Constitution Check passes; no complexity exception is needed.

The plan setup script produced the plan template and the task setup script
confirmed all Phase 1 design documents. There is no agent-context update
script under `.specify/scripts`; the mandated `AGENTS.md` marker was updated
directly to point to the generated plan. Checklist validation confirms all 33
tasks follow the required syntax, and `git diff --check` passes.

Next phase: Phase 6 Validation Pause. Start a new session, switch to Claude
Sonnet 5 (Claude Sonnet 4.6 per the workflow entry gate), and confirm that you
want to proceed to Analyze.

## Phase 6 Analysis and Remediation

Phase 6 is complete for `004-playlist-album-track-drilldown`. `/speckit-analyze`
(read-only) found one CRITICAL gap and two lower-severity findings against
`spec.md`/`plan.md`/`tasks.md`/`constitution.md`:

1. **CRITICAL (resolved)**: FR-006 ("no Queue action on drill-down track rows;
   existing Search Queue behavior unchanged") had zero associated test task,
   violating Constitution Principle I (test-first for every behavior).
   Remediated by amending `tasks.md`: T009 now asserts no Queue action on
   drill-down rows and an unchanged Search Queue regression, plus an
   SC-001 interaction-count assertion; T014 explicitly calls out "no Queue
   action"; T032 explicitly re-verifies `/api/spotify/queue` and Search Queue
   behavior are unaffected.
2. **MEDIUM (resolved)**: Terminology drift — the existing generic
   `beginCollectionRequest`/`completeCollectionRequest`/`failCollectionRequest`
   helpers in `client-core.js` (used for any fetched browse list) could be
   conflated with the new domain-specific "Collection" entity from
   `data-model.md`. Remediated by amending `tasks.md` T013 and `plan.md`'s
   Project Structure to require distinct naming (`DrillDownState`,
   `beginDetailRequest`/`completeDetailRequest`/`failDetailRequest`).
3. **LOW (resolved)**: SC-001's "≤3 interactions" outcome had no explicit
   assertion. Folded into the amended T009 Playwright task.

`plan.md`'s Constitution Check gained a "Post-analysis re-check (Phase 6):
PASS" entry documenting the above. No other constitution violation,
duplication, inconsistency, or coverage gap was found; requirement coverage
is 20/20 after remediation.

**Process note**: The project's own `speckit-analyze` skill
(`.devin/skills/speckit-analyze/SKILL.md`) is documented as strictly
read-only (report findings, offer remediation, require approval). The global
spec-kit skill's Phase 6 was clarified (at the user's direction) so that the
sub-skill still runs read-only under its own contract, but Phase 6 itself —
not the sub-skill — owns and performs the remediation edit step immediately
afterward. That clarification was written back into the global skill file at
`~/.codeium/windsurf/skills/spec-kit/SKILL.md` (Phase 6 Action/Remediation
Execution text, plus a "Conflict precedence" paragraph in §0) so future
sessions don't need to re-resolve this ambiguity.

GO/NO-GO: **GO — confidence 95%** post-remediation.

Next phase: Phase 7 Execution. Start a new session, select GPT-5.6 (Sol /
the model your environment maps to "Sol" — functionally, whichever model you
run `/speckit.implement` from), and run `/speckit.implement`. `tasks.md`
records this Phase 6 confidence score (95%, ≥90% threshold) as the gate
precondition for that command.
