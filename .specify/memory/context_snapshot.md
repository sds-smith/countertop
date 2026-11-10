# Context Snapshot: Home Redesign, Navigation Reorder, and Wake-on-Touch Fix

**Status**: Phase 5 planning and task decomposition complete. The feature is
ready for Phase 6 cold-eye analysis in a new session with zero chat history.

## Housekeeping performed this session

- Purged the prior `008-mpd-navidrome-playback` feature's active memory:
  deleted `.specify/memory/spec.md`, `.specify/memory/context_snapshot.md`
  (pre-existing versions), and `.specify/feature.json`. This feature is now
  the active spec-kit feature; `/speckit.specify` must create a fresh feature
  directory under `specs/` and a fresh `.specify/feature.json` pointer.
- `008-mpd-navidrome-playback` itself is already fully implemented and merged
  (commit `5f1a25b`, branch `008-mpd-navidrome-playback` is current HEAD).
  Its backend (`MpdSource`, `SubsonicClient`, `LocalBrowse`, `/api/local/*`,
  `/art/local/*`) and frontend (`Local` nav tab, `use-local-browse.js`,
  `localLibraryView`/`localSearchView`/`localCollectionDetailView`) are
  present and working. This new feature builds the next layer of UI on top of
  that — it does not redo 008.
- Phase 1 anchor (constitution v1.1.0) was read and acknowledged for this
  feature before Discovery began.

## Feature intent (locked)

Two deliverables, explicitly confirmed by the user as a single coherent
scope:

### A. Fix a real, root-caused bug: the "stuck waiting/wake" problem

**Root cause (confirmed by direct reproduction, not just code reading):**
`backend/web/app.js` calls `render(h(App), document.getElementById("app"))`.
Preact does not clear the `#app` container first. `backend/web/index.html`
ships a static placeholder inside `#app`:

```html
<div id="app">
  <main class="loading-shell" aria-live="polite">
    <p class="eyebrow">Countertop Streamer</p>
    <h1>Listening for playback...</h1>
  </main>
</div>
```

After Preact mounts, `#app` ends up with **two children**: the live
`.app-shell` tree AND the original `.loading-shell` `<main>`, which is never
removed. This was verified directly with a headless-browser check: after full
hydration, `document.getElementById("app").children.length === 2`,
`.loading-shell` was still present, and `document.body.scrollHeight` (1499px)
was roughly double `window.innerHeight` (720px) because `.loading-shell` is
styled `min-height: 100vh; display: grid; place-content: center;`
(`backend/web/app.css` ~line 84).

This single bug explains what the user reported as two separate problems:
1. The literal text the user remembered as "Waiting for playback" is actually
   `"Listening for playback..."` in `index.html`'s static placeholder. The
   user confirmed it visibly persists below the fold on Home and Now Playing,
   sometimes requiring a manual scroll to reach the real UI.
2. The "wake on touch doesn't work" report: the user confirmed (explicit
   answer: "Yes, that explains it") that what they were tapping and perceiving
   as a stuck/unresponsive "clock"/waiting screen was actually this dead
   static `.loading-shell` node, which has zero event handlers and therefore
   can never respond to touch — not a failure in the real idle/dim-view wake
   logic.

**What does NOT need fixing**: The actual idle/dim/wake implementation
(`backend/web/hooks/use-idle-mode.js`, `backend/web/helpers/idle-helpers.js`,
`backend/web/views/idle-overlay-view.js`, the `.dim-view` CSS in `app.css`)
was exercised directly and already works correctly:
- The existing Playwright test `"five-minute idle view consumes the first
  pointer and keyboard wake"` in `backend/web/tests/now-playing.spec.js`
  passes against both the dev source tree and the esbuild production bundle
  (`COUNTERTOP_WEB_ASSET_ROOT=dist`).
- `.dim-view` CSS (`position: fixed; z-index: 10; inset: 0;`) has no stacking
  or ancestor transform/filter conflicts introduced by 007-premium-ui; no
  `transform`/`filter`/`will-change` was added to `html`/`body`/`#app` that
  would break fixed positioning.
- The 007-premium-ui diff (`git show 7ac6a87`) only touched `app.css`,
  `now-playing-view.js` (added `.ambient-art`/`.now-playing-scrim`, both
  `pointer-events: none`), `verify-release.mjs`/`.test.js`, and
  `now-playing.spec.js`/spec docs — it did not touch `app.js`,
  `use-idle-mode.js`, `idle-helpers.js`, or `idle-overlay-view.js`. So the bug
  pre-dates 007-premium-ui; it has existed since `app.js`/`index.html` were
  first written in `002-now-playing-touch-ui` and was never caught because
  existing tests assert specific elements are visible, never that stray
  extra content is absent.

**Required fix (locked, not yet designed in detail — Phase 3/5 territory)**:
The initial Preact mount must result in the static boot placeholder being
fully removed/replaced the instant the app renders, in every view,
permanently, for the life of the session — not just visually covered. This
is the complete scope of "remove 'Waiting for playback' [actually 'Listening
for playback...'] from all views": once the mount bug is fixed, the
placeholder only ever exists for the brief pre-hydration instant and never
appears again, which satisfies the user's requirement. The literal placeholder
text itself does not need to be reworded; the user's objection was its
persistence in views, not its wording.

The user also agreed (second clarifying answer) that real-hardware wake
verification (per constitution Principle I: automated tests are not a
substitute for manual hardware checks) remains appropriate as a Phase 7
acceptance step, even though no code change to the wake/dim logic itself is
expected.

### B. Home view redesign + navigation reorder (new frontend UI on top of 008)

All of the following were explicitly confirmed:

1. **"Now Playing" widget on Home** (new; does not replace the existing full
   Now Playing view, which is untouched):
   - Read-only summary only: art thumbnail, track/artist, and playback state.
   - Tapping/activating it navigates to the full Now Playing view (`"view" =
     "now-playing"`) for actual control. No play/pause or other transport
     controls are duplicated on the Home widget itself.
   - Must reflect whichever source is currently `active_source` per the
     existing source-agnostic Hub/`usePlaybackConnection` state
     (`conn.playback`), consistent with Principle II/III — the widget must not
     branch on source identity, only render the generic `NowPlaying` shape
     already used by `now-playing-view.js`.

2. **List of selectable available sources on Home** (new):
   - Enumerates the configured/available playback sources: Spotify, AirPlay,
     and Local (MPD/Subsonic), consistent with existing availability signals
     (`conn.spotifyAvailable`, `conn.localAvailability` from
     `use-playback-connection.js`'s `/api/health` polling; AirPlay currently
     has no explicit per-source availability flag in `/api/health` as of this
     snapshot — Phase 5 planning must decide whether/how to surface AirPlay
     availability here, e.g. extending the health payload, or treating it as
     always-available/unknown).
   - Tapping a source **navigates to that source's existing browse view**
     (e.g. tapping "Local" opens the Local library screen; tapping "Spotify"
     opens the existing Spotify Library/Search surface). It does **not**
     itself switch the Hub's active/arbitration source — arbitration remains
     purely state-driven per Principle II/existing `Hub` behavior, unchanged.
   - This list must remain source-agnostic in the UI layer: no special-casing
     beyond what each source's existing browse entry point already is.

3. **Remove "Playlists" from Home**: the existing `homePlaylists`
   collection/section in `backend/web/views/home-view.js` and its supporting
   state/fetch in `backend/web/hooks/use-browse-collections.js`
   (`homePlaylists`, `retryHomePlaylists`, the `/api/spotify/playlists` call
   gated on `view === "home"`) must be removed from the Home view. (Playlists
   remain reachable elsewhere, e.g. the existing Library view's "Playlists"
   tab — this item is specifically about removing the Home-page section, not
   playlists functionality generally.)

4. **Keep "Recently played" on Home, but indicate source per track**:
   - Keep the existing `recent` collection/section and its retry/loading/
     empty/unavailable states (`collectionSection` in
     `backend/web/views/shared.js`) structurally as-is.
   - Add a small per-card source badge/icon to each recently-played item
     (user's selected option: "Small badge/icon per card", not a text label
     and not grouped-by-source sections). Exact visual treatment is a Phase 5
     design decision; the functional requirement is that each recently-played
     item visibly indicates which source it came from.
   - Note: "recently played" today (`/api/spotify/recent`) is Spotify-only;
     this item's scope requires recently-played to be (or become) a
     source-labeled list across sources, since a per-item "source" badge is
     meaningless if the data is always Spotify. Phase 3/5 must decide how
     recently-played data for non-Spotify sources (e.g. Local/MPD) is
     sourced — this is explicitly open, not resolved in Discovery.

5. **Navigation reorder and new default view**:
   - Current order in `backend/web/app.js`'s `VIEWS` constant:
     `["now-playing", "home", "library", "search", "local"]`.
   - New required order: **Home first**, then the remaining views in their
     existing relative order: `["home", "now-playing", "library", "search",
     "local"]`. The user did not request any other reordering among the
     non-Home tabs.
   - **Home becomes the default/initial view**: `App`'s `useState("now-playing")`
     for `view` must become `useState("home")`.

## Explicitly out of scope / unchanged

- No changes to the Hub's source-agnostic arbitration logic
  (`backend/app/hub.py`) — selecting a source from Home's list is navigation
  only, not an arbitration override.
- No changes to the generic `/api/control/{cmd}` transport endpoint or its
  capability-gating.
- No changes to 008's already-implemented MPD/Subsonic backend or Local
  browse frontend beyond what's needed to surface a "Local" entry in the new
  Home source list and (if decided in Phase 5) contribute to a source-labeled
  recently-played list.
- No change to the full Now Playing view's own layout/controls (007-premium-ui
  styling stays as-is); the new Home widget is additive, read-only, and
  separate.
- No rewording of the one-time boot placeholder text itself — only its
  persistence past initial mount is being fixed.

## Explicitly deferred / open for Phase 3 (Definition) and Phase 5 (Plan)

- Exact technical approach for the mount fix (e.g. clearing `#app.innerHTML`
  before `render()`, passing an explicit empty mount target, or another
  Preact-idiomatic approach) — implementation detail, not decided here.
- How AirPlay's availability is determined/surfaced for the Home source list,
  given `/api/health` currently has no explicit AirPlay availability field.
- How recently-played is sourced/labeled across multiple playback sources
  (today it's Spotify-only via `/api/spotify/recent`) to make a meaningful
  per-track source badge.
- Exact visual/markup design of the Now Playing widget and the source list
  (card vs row layout, icons used per source, placement order on the Home
  page relative to Recently Played).
- Whether the Home source list's "unavailable" sources are shown (disabled/
  grayed, per Principle VII's existing unavailable-state pattern) or hidden
  entirely — not decided in Discovery.

## Key files referenced during Discovery (for Phase 3/5 re-indexing)

- `backend/web/app.js` — `VIEWS` array, `useState("now-playing")` default,
  `render(h(App), document.getElementById("app"))` mount call.
- `backend/web/index.html` — static `.loading-shell` / "Listening for
  playback..." placeholder inside `#app`.
- `backend/web/app.css` — `.loading-shell` (~line 84, `min-height: 100vh`),
  `.dim-view`/`.wake-prompt`/`.clock` (~lines 893-917, confirmed unaffected by
  007-premium-ui).
- `backend/web/views/home-view.js` — current Home view (`recent`,
  `homePlaylists` sections) to be redesigned.
- `backend/web/hooks/use-browse-collections.js` — `recent`/`homePlaylists`
  state and fetch logic; `homePlaylists`-related code to be removed.
- `backend/web/views/navigation-view.js` — generic, data-driven nav button
  renderer; no changes needed beyond the `VIEWS` ordering passed into it from
  `app.js`.
- `backend/web/hooks/use-playback-connection.js` — `conn.spotifyAvailable`,
  `conn.localAvailability`, `conn.playback` (source of truth for the new Home
  Now Playing widget and source list availability).
- `backend/web/hooks/use-idle-mode.js`, `backend/web/helpers/idle-helpers.js`,
  `backend/web/views/idle-overlay-view.js` — existing, working wake/dim logic;
  read but not expected to change.
- `backend/web/tests/now-playing.spec.js` — existing idle-wake Playwright test
  (passes today); new tests must assert the `.loading-shell` placeholder is
  actually removed from the DOM after mount (a gap in current test coverage
  that let this bug go unnoticed).
- `specs/008-mpd-navidrome-playback/` — prior feature's spec/plan/tasks,
  relevant for the Local source's shape (`/api/local/*`, `LocalBrowse`) that
  the new Home source list and (possibly) recently-played must account for.

## Phase 3 Definition Record

- Created active feature directory
  `specs/009-home-redesign-wake-fix/`, including `spec.md` and the completed
  specification-quality checklist at `checklists/requirements.md`.
- Updated `.specify/feature.json` to point to the new feature directory.
- The specification preserves the Phase 2 locked scope: remove the persistent
  boot placeholder after the live application mounts; make Home the first and
  default view; add a read-only active-playback summary; add source navigation;
  retain recently played with per-card source attribution; and remove playlists
  only from Home.
- No clarification markers were retained. The following reasonable defaults
  resolve the prior open questions:
  - AirPlay remains visible as a configured source. Until it supplies a
    dedicated browse destination, it is visibly unavailable for browsing and
    is not presented as a working content destination.
  - Home combines recently played tracks from each supported source that
    supplies listening history. Sources without history contribute no
    fabricated entries; every displayed card has accurate compact source
    attribution.
  - Unavailable configured sources remain visible with an unavailable state,
    preserving existing graceful-degradation conventions.
- The specification explicitly excludes Hub arbitration changes, generic
  transport changes, redesigning the full Now Playing controls, rewording the
  boot text, and removing playlists outside Home.
- Constitution v1.1.0 remains applicable: write tests before behavior changes,
  retain source-agnostic transport and presentation behavior, use mocked
  external I/O, preserve graceful degraded states, and verify production asset
  size/build output plus the physical kiosk wake behavior.

## Phase 4 Clarification Record

Five implementation-significant ambiguities were resolved and encoded directly
in `specs/009-home-redesign-wake-fix/spec.md`:

1. Home recent history merges Spotify API history with Local and AirPlay tracks
   observed during the current backend session. Local/AirPlay observations do
   not require persistence across backend restarts.
2. Recent entries retain source-specific replay capability: Spotify and Local
   entries replay through their originating source; AirPlay entries are
   explicitly read-only because the appliance cannot recreate an external
   sender's stream.
3. Home source destinations are deterministic: Spotify opens Library, Local
   opens Local, and AirPlay has no browse destination.
4. Every playback event remains distinct, including repeated plays. The merged
   collection is timestamped, sorted newest-first, and limited to the newest 30
   events overall.
5. Spotify and Local source rows are actionable only while their existing
   health signals report available. AirPlay remains visible as "Playback only"
   and disabled for browsing; it is not mislabeled as unavailable for playback.

The clarification pass also grounded feasibility in the current code:
`Browse.recent()` currently discards Spotify's `played_at`, browser
normalization has no source/timestamp/replay fields, and Home replay currently
routes every card through Spotify. Phase 5 must therefore design a normalized
recent-event contract and backend session-history aggregation rather than
applying a display-only badge patch. The exact in-memory component, playback
transition boundary, route shape, and visual markup remain planning decisions,
not unresolved product intent.

Clarification confidence is above 90%. No Hub arbitration, generic transport,
idle/wake implementation, or persistent datastore expansion was authorized.

## Phase 5 Plan and Tasks Record

Generated the complete Phase 5 artifact set on branch
`009-home-redesign-wake-fix`:

- `specs/009-home-redesign-wake-fix/plan.md`
- `specs/009-home-redesign-wake-fix/research.md`
- `specs/009-home-redesign-wake-fix/data-model.md`
- `specs/009-home-redesign-wake-fix/contracts/home-recent.md`
- `specs/009-home-redesign-wake-fix/quickstart.md`
- `specs/009-home-redesign-wake-fix/tasks.md`
- `AGENTS.md` now points the Speckit context marker at the new plan.

Planning decisions encoded in the artifacts:

1. Clear the static `#app` mount contents immediately before `render(h(App),
   mountNode)` in `backend/web/app.js`; the pre-JavaScript shell remains only
   for startup and the existing idle/wake implementation is unchanged.
2. Add `backend/app/recent_history.py`, a bounded 30-event, clock-injectable,
   in-memory recorder. Wrap source callbacks in `main.py` so normalized
   `NowPlaying` updates are observed before `Hub.update`; record non-playing ->
   playing transitions and track-fingerprint changes, then deduplicate adapter
   polling duplicates.
3. Preserve the local replay identifier at the boundary that owns it:
   `LocalBrowse` records a recent event with its validated opaque replay
   payload after successful queue replacement, because generic `NowPlaying`
   intentionally does not carry local catalog identities.
4. Preserve provider `played_at` during Spotify recent normalization and merge
   Spotify history with session-observed MPD/AirPlay events in a new safe
   `GET /api/home/recent` aggregate endpoint, sorted newest-first and capped at
   30 events.
5. Use an explicit discriminated `replay` descriptor: Spotify replays through
   `POST /api/spotify/play`, Local replays through `POST /api/local/play`, and
   AirPlay has `replay: null`/read-only rendering. Do not add source branching
   to Hub or generic `/api/control/{cmd}`.
6. Home source rows are deterministic presentation metadata: Spotify ->
   Library only while existing Spotify health is true, Local -> Local only
   while existing local health is available, AirPlay -> disabled "Playback
   only" with no invented health requirement.
7. Home removes only its `homePlaylists` collection. Library playlists and
   routes outside Home remain unchanged.
8. Home is the initial `useState` value and first `VIEWS` entry, followed by
   Now Playing, Library, Search, and Local in their existing relative order.
9. Production verification retains esbuild entry points `app.js`/`app.css`,
   `dist/` as the sole served generated asset root, no source maps, and fixed
   approved limits: JS 33,971 raw / 12,455 gzip; CSS 15,622 raw / 4,135 gzip.

`tasks.md` contained 41 sequential, test-first tasks organized as setup,
foundational recent-history work, five user-story phases, and polish (now 42
after Phase 6 remediation; see below). The critical MVP ordering is Phase 2
foundation, US1 boot fix, and US2 summary.

## Phase 6 Analyze and Remediation Record

Ran the repo-local `speckit-analyze` skill (read-only) against `spec.md`,
`plan.md`, `tasks.md`, `data-model.md`, `research.md`,
`contracts/home-recent.md`, `quickstart.md`, and constitution v1.1.0, cross-
checked against the actual codebase (`backend/app/browse.py`,
`backend/app/main.py`, `backend/web/app.js`, existing test fixtures). No
CRITICAL or HIGH findings; no constitution violations. Three findings
remediated directly in the feature's artifacts as a distinct Phase 6 step:

1. **Home Playback Summary scope drift (resolved)**: `data-model.md`'s
   Home Playback Summary entity listed a `source` field annotated "display
   through safe label helper," but FR-004 and US2's acceptance scenarios only
   require artwork, title, artist, and playback state on the summary — no
   source badge there. Fixed by rewording the `source` field's rule in
   `data-model.md` to state it is retained for routing/identity only and is
   never rendered on the summary, and adding an explicit note that FR-004
   governs what the summary displays.
2. **Undefined source badge label mapping (resolved)**: FR-009 requires every
   recent-track card to carry an accurate source badge, but no artifact
   defined the display-label mapping from the raw `source` identifier
   (`spotify`/`mpd`/`airplay`) to badge text, despite the Source Entry entity
   already using `local`/"Local" for the same underlying source. Fixed by
   adding a "Source badge label mapping (FR-009)" table to `data-model.md`
   (`spotify` -> Spotify, `mpd` -> Local, `airplay` -> AirPlay, as one shared
   helper, not duplicated per view), cross-referencing it from
   `contracts/home-recent.md`, and updating T031's description in `tasks.md`
   to name the shared map explicitly.
3. **Task granularity (resolved)**: Former T004 bundled two independently
   testable concerns (bounded-history service transitions and LocalBrowse
   event-injection) across two files under one task ID. Fixed by splitting it
   into T004 (`backend/tests/unit/test_recent_history.py`) and T005
   (`backend/tests/unit/test_local_browse.py`), then renumbering former
   T005-T041 to T006-T042 throughout `tasks.md` (including the Parallel
   Opportunities ranges and the Format Validation count, now 42 tasks). No
   other task's scope, file path, or story label changed.

Post-remediation confidence: 97%. No Hub arbitration, generic transport,
persistence, or UI-framework changes were introduced by the remediation; it is
strictly spec/plan/task clarification and renumbering. Ready for Phase 7
(`/speckit.implement`) with a new session and GPT-5.6 (Sol).
US4 is the only story blocked on the aggregate recent contract. Format
validation passed: all tasks have checkboxes, sequential IDs, required story
labels, optional parallel markers, and concrete paths.

## Next Phase

Phase 6 (Analyze) requires a **new session** on **Claude Sonnet 5**. Bootstrap
from this snapshot, `.specify/memory/constitution.md`, and the full
`specs/009-home-redesign-wake-fix/` artifact set, then run `/speckit-analyze`
for a cold-eye review of `plan.md` and `tasks.md` against `spec.md`.
