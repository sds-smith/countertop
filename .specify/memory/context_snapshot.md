# Context Snapshot — Phase 4 Clarification

**Feature:** `003-library-view-and-browse` — Spotify browse/search views for
the kiosk touch UI, the "views-first" slice of the build guide's Phase 3B
(`countertop_streamer_build_guide_option_b_soloist.md`, section "Phase 3B:
Spotify browse/search and on-screen keyboard (planned)").

**Prior feature `002-now-playing-touch-ui` has been purged from
`.specify/memory/`** (its context snapshot deleted) because it is complete
and shipped (Phase 3A, `backend/web/`, already merged to `main`). This
snapshot starts fresh for the new feature; do not carry over 002's content.

## Intent Lock (confirmed with user)

Implement a bounded, views-first slice of Phase 3B:

1. **Backend (3B.1 completion):** `backend/app/browse.py`'s `_normalize()`
   currently returns raw Spotify CDN image URLs (`i.scdn.co`/`mosaic.scdn.co`)
   unmodified. Per the guide, rewrite these through the existing
   `app.artwork.spotify_artwork_path()` helper (already used elsewhere) so
   normalized browse items' `image` field is always a same-origin
   `/art/spotify?url=...` path (or `None`), never a raw remote URL. Add/extend
   unit tests in `backend/tests/unit/test_browse.py` for this rewrite
   (approved host passes through as proxied path; unapproved/missing image
   yields `None`). No other backend contract changes — `GET
   /api/spotify/{recent,playlists,albums,search}` and `POST
   /api/spotify/{play,queue}` in `backend/app/main.py` are already
   implemented and tested and MUST NOT change shape.

2. **Frontend (3B.2, views-first):** Extend the existing single-file Preact
   app (`backend/web/app.js`, `client-core.js`, `app.css`, `index.html`) —
   do NOT create a second frontend/app/runtime. Add:
   - Persistent navigation between **Now Playing** (default), **Home**,
     **Library**, **Search**.
   - **Home**: recently played items + playlists, each with explicit
     loading/empty/success/unavailable (503) states, from `GET
     /api/spotify/recent` and `GET /api/spotify/playlists`.
   - **Library**: Playlists and Albums tabs (`GET /api/spotify/playlists`,
     `GET /api/spotify/albums`), same state handling.
   - **Search**: `GET /api/spotify/search?q=...`, grouped tracks/albums/
     playlists (up to 10 each per existing backend contract), fetched on
     explicit submission only — no debounced/continuous polling. (Physical
     keyboard / plain `<input>` only in this feature; see deferred scope
     below.)
   - **Selection behavior:** tapping any playlist/album/track card issues
     `POST /api/spotify/play` with the item's `uri` (track, album, or
     playlist URIs all accepted by the existing endpoint). Track results
     additionally offer a "Queue" action calling `POST /api/spotify/queue`.
     Cards are **play-only** — no track-list drill-down for playlists/albums
     in this feature (see deferred scope).
   - Keep the current WebSocket connection, health polling, reconnect
     overlay, idle/dim behavior, and capability-gated (`can.*`) Now Playing
     transport controls fully alive and unaffected while Home/Library/Search
     is the active view.
   - Non-2xx/`503`/network failures from any `/api/spotify/*` call render
     concise unavailable/try-again copy — never raw upstream error bodies or
     credentials.

3. **Navigation implementation decision:** plain in-memory Preact state — a
   single `view` state (`"now-playing" | "home" | "library" | "search"`) in
   the root `App` component in `app.js` that conditionally renders a section;
   no router library, no `window.location.hash`/URL changes, no new
   dependency. Chosen over hash-based routing per the constitution's
   lightweight/YAGNI principles (V, IV) — avoids new dependency, avoids
   history-API edge cases/tests, and the WebSocket/health/idle effects live
   above the view switch so they are unaffected either way. Rationale was
   presented to and accepted by the user; do not revisit without cause.

4. **Image handling in the UI:** browse-item `image` values are already
   same-origin proxy paths after backend change #1 above — the UI must still
   treat a `null`/falsey `image` as "no artwork" (consistent fallback
   styling with the existing Now Playing art-placeholder pattern) and MUST
   NOT construct or request any other remote image URL directly.

## Explicitly Deferred (NOT in this feature — separate future features)

- **Kiosk on-screen keyboard (guide 3B.3).** User selected "views first,
  keyboard later" as the scope split. When that follow-up feature is
  specified, the user indicated a preference for a numbers row (0-9) in
  addition to the QWERTY letter grid (beyond the guide's letters-only
  description) — record this preference for that future spec's Discovery
  phase; it is NOT part of this feature's `spec.md`.
- **Playlist/album track-list drill-down.** User initially asked to include
  this now, but accepted the recommendation to defer it after being shown
  the cost: it requires a *new* backend contract (e.g.
  `GET /api/spotify/playlist/{id}/tracks`, `GET
  /api/spotify/album/{id}/tracks`) with new caching and tests, plus a new UI
  view with its own loading/empty/503 states and per-track play/queue
  actions — none of which exist today. This is backend-adapter-layer work
  that belongs in its own spec, not bundled into this UI-views increment.
  Final confirmed decision: **deferred**, not in scope.

## Grounding Already Done (do not re-derive from scratch in Phase 3)

- Read `countertop_streamer_build_guide_option_b_soloist.md` Phase 3
  section in full, including the "Phase 3A implemented / Phase 3B planned"
  status banner, the 3B.1–3B.5 subsections, and exit criteria list.
- Read `.specify/memory/constitution.md` v1.0.0 in full (Principles I–VII,
  Technology & Platform Constraints, Development Workflow & Quality Gates,
  Governance). Key constraints biting on this feature: Principle I
  (test-first, mocked I/O), II (source-agnostic — N/A here, Spotify-specific
  browse is explicitly content, not transport), III (layering —
  frontend must not parse Spotify wire formats; browse normalization stays
  backend-side), IV (DRY/YAGNI — this is why drill-down/keyboard were cut),
  V (Pi 3B+/1GB budget — no new JS deps, no router, bounded DOM/card counts,
  lazy images), VI (secrets — browse/search never touch the token cache from
  the browser, same-origin only), VII (resilience — unavailable states
  required for every view).
- Read current implementation:
  - `backend/app/browse.py` — `BoundedTTLCache`, `_normalize()` (currently
    NOT proxying images — this is the gap item #1 above),
    `Browse.{playlists,albums,recent,search}`.
  - `backend/app/main.py` — existing routes `/api/spotify/{playlists,
    albums,recent,search}`, `/api/spotify/{play,queue}`, `/art/spotify`,
    `/art/airplay`, `/api/health`, `/ws`; `create_browse()` auth setup.
  - `backend/app/artwork.py` — `SpotifyArtworkProxy`,
    `is_approved_spotify_artwork_url()`, `spotify_artwork_path()` (the
    helper to reuse for the backend image-rewrite change).
  - `backend/web/app.js` — single-component Preact app, no router, no view
    state today; WebSocket/health/idle/reconnect/capability-gated transport
    logic all lives here and must be preserved unchanged in structure.
  - `backend/web/client-core.js` — framework-independent pure logic
    (`normalizePlayback`, `maySend`, idle/reconnect helpers) — follow this
    pattern for any new pure logic (query normalization, result grouping)
    introduced by this feature.
  - `backend/web/tests/` — existing `client-core.test.js` (unit) and
    `now-playing.spec.js` (Playwright) as the test-style precedent to follow
    for new unit/Playwright tests.
- Feature numbering: `specs/001-backend-and-source-adapters/` and
  `specs/002-now-playing-touch-ui/` already exist and are complete/shipped.
  This will be `specs/003-...` — exact slug TBD in Phase 3
  (`/speckit.specify`). The selected name is
  `003-library-view-and-browse`, aligned with branch
  `003-library-view-and-browse`.

## Phase 3 Definition Outcome

- Created `specs/003-library-view-and-browse/spec.md` and its completed
  requirements-quality checklist.
- The spec locks the four persistent destinations, Home and Library collection
  states, explicit-submission Search, direct play and track queue actions,
  safe/fallback artwork, preserved Now Playing behavior, unavailable-state
  handling, and the explicit exclusions for the on-screen keyboard and
  playlist/album drill-down.
- No Phase 3 clarification markers remain. The technical implementation
  decisions, established contract invariants, and Constitution constraints
  above remain authoritative planning context.

## Phase 4 Clarification Outcome

Clarification reached implementation-ready confidence after five targeted
decisions were integrated into
`specs/003-library-view-and-browse/spec.md`:

1. Successful Play requests navigate to Now Playing, providing immediate
   playback confirmation and transport access.
2. Failed browse/search requests expose an explicit Retry action scoped to the
   affected collection; no timed background retries are added.
3. All new controls retain the established accessibility baseline: 48-by-48
   CSS-pixel targets, accessible names, visible focus, and WCAG AA contrast.
4. Successful Queue requests keep Search visible and announce a temporary
   accessible confirmation so listeners can continue building a queue.
5. Empty or whitespace-only Search submissions make no HTTP request and prompt
   for a phrase.

These choices preserve bounded network activity, existing Now Playing
lifecycle behavior, deterministic mocked-I/O acceptance tests, and the Pi
resource budget. No high-impact specification ambiguity remains; lower-level
fetch lifecycle, component boundaries, and exact copy belong in planning.

## Phase 5 Planning Outcome

- Created `specs/003-library-view-and-browse/plan.md`, `research.md`,
  `data-model.md`, `contracts/frontend-api.md`, `quickstart.md`, and
  `tasks.md`.
- The implementation remains intentionally small: normalize browse artwork in
  `backend/app/browse.py`; add pure request/query helpers to
  `backend/web/client-core.js`; extend the existing root Preact app/CSS and
  existing pytest/Node/Playwright suites. No endpoint contract, source
  abstraction, routing library, new runtime, persistent storage, keyboard, or
  drill-down is planned.
- The delivery order is test-first shared artwork/request state/navigation,
  then independently testable Home (P1), Library (P2), and Search/Queue (P3),
  followed by cross-cutting artwork-security, accessibility, responsive, and
  Pi-resource validation.
- Automated I/O remains mocked. Every browse failure is display-safe and
  manually retried; live playback lifecycle effects stay rooted above the
  selected view.

## Phase 6 Analyze Outcome

Cold-eye review of `plan.md`/`tasks.md` against `spec.md`,
`data-model.md`, `research.md`, `contracts/frontend-api.md`, and
`constitution.md` v1.0.0, cross-checked against the current
`backend/app/browse.py`, `backend/app/artwork.py`, `backend/app/main.py`,
and `backend/web/app.js` on disk.

**Findings:**

- 0 CRITICAL, 0 HIGH. No constitution violations; no duplicate, conflicting,
  or orphaned requirements; no terminology drift; no unmapped tasks.
- MEDIUM (E1) — SC-001 ("navigate ... in at most two screen selections per
  destination") had no task/test asserting it. **Remediated**: T023 now
  includes a Playwright assertion that Now Playing, Home, Library, and
  Search are each reachable from any other destination in at most two
  navigation-control selections.
- MEDIUM (F1) — T022 and T023 were both marked `[P]` (parallelizable) while
  both editing `backend/web/tests/now-playing.spec.js`, contradicting the
  plan's own precedent of serializing shared-file tasks (T014/T017/T021 on
  `app.css`). **Remediated**: removed both `[P]` markers and updated the
  Parallel Opportunities note so T022/T023 are explicitly serialized; T024
  (separate file) may still run alongside either.
- LOW (B1) — "concise"/"usable" in `spec.md` are informal adjectives but each
  instance is paired with a concrete behavioral contrast (e.g., "rather than
  stale, blank, or technical error content"; "without horizontal page
  scrolling"). No action taken.

**Coverage**: 11/12 functional requirements and 5/6 buildable success
criteria had direct task coverage before remediation; SC-001 gap closed by
the T023 edit above. FR-010 (bounded scope / no keyboard, drill-down, or new
source) is a negative scope boundary with no buildable task, which is
expected and not a gap. Full 25-task set in `tasks.md` is otherwise
requirement-traceable in both directions (no ghost tasks).

**Verified against code-on-disk** (not just docs): confirmed
`backend/app/browse.py::_normalize()`/`_image()` currently return raw
Spotify CDN URLs unmodified (the T004/T005 gap the plan targets is real,
not already done); confirmed `spotify_artwork_path()` exists in
`backend/app/artwork.py` ready to be reused; confirmed
`/api/spotify/{playlists,albums,recent,search,play,queue}` and
`/art/spotify` routes in `backend/app/main.py` match
`contracts/frontend-api.md` exactly; confirmed `backend/web/app.js` has no
existing view/navigation state (greenfield for this feature); confirmed
`backend/Makefile`'s `check` target and `backend/web/package.json`'s
`check` script (referenced by T025) exist.

**Confidence**: 95% — GO.

## Handoff

Phase 6 analysis and remediation are complete; `tasks.md` reflects the
corrected state. Start a **new session**, switch models, and run
`/speckit.implement` to begin Phase 7 execution.
