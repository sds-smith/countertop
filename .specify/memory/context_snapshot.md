# Context Snapshot: Native Reload Icon and Local Artist Albums

**Status**: Phase 6 (Verification/Analyze) complete on 2026-11-18. The
repo-local `speckit-analyze` cold-review found zero CRITICAL/HIGH findings and
three LOW findings (naming ambiguity around the new `artist_albums` lookup vs.
the Subsonic `getArtist` endpoint it wraps, and an undocumented rationale for
not testing live breakpoint-crossing). All three were remediated directly in
`tasks.md` and `quickstart.md` (see "Phase 6 completion" below). Post-remediation
confidence: 97%. GO for Phase 7. The active feature is
`013-native-reload-local-artists` on its matching feature branch.

## Source of truth

- Requirements: `specs/013-native-reload-local-artists/spec.md`
- Implementation manifest: `specs/013-native-reload-local-artists/plan.md`
- Research decisions: `specs/013-native-reload-local-artists/research.md`
- Entities and client state: `specs/013-native-reload-local-artists/data-model.md`
- API contract: `specs/013-native-reload-local-artists/contracts/local-artist-albums.md`
- Execution sequence: `specs/013-native-reload-local-artists/tasks.md`
- Test and release procedure: `specs/013-native-reload-local-artists/quickstart.md`
- Agent guidance in `AGENTS.md` points to the Phase 5 plan and preserves the
  no-new-route/build/signal/dependency/artist-card-element/source-transport
  constraints.

## Locked feature scope

1. **Kiosk-only reload control**
   - Preserve the existing native button and `location.reload()` behavior.
   - Use the established `@media (max-width: 600px)` breakpoint to hide it on
     phone-sized displays. Do not add a mobile route/build or JavaScript
     display-detection signal.
   - Render an icon-only Unicode glyph while preserving the accessible name
     `Reload display`. Do not add an asset, icon library, or font dependency.

2. **Local artist-albums browsing**
   - Only Local Library artist cards become keyboard, pointer, and touch
     activation points. Do not add visible artist-card controls or add Spotify
     artist browsing.
   - `LocalBrowse.artist_albums(artist_id)` will validate opaque IDs, cache a
     Subsonic `getArtist` response through the existing bounded TTL cache, and
     normalize only that artist's albums.
   - `GET /api/local/artists/{artist_id}/albums` reuses existing sanitized
     local error behavior: invalid selection is 422 and service failure is
     503. It does not expose upstream URLs or alter search/health endpoints.
   - The Preact local-browse hook owns artist-albums state. Loading, successful
     empty, and unavailable results use established state panels. The Back
     action returns to Local Library with the Artists category selected.
   - Selected albums reuse existing `openDetail`, local collection detail, and
     `LocalBrowse.play` paths; no source-specific transport path is added.

3. **Preservation requirements**
   - Existing Local album/playlist flows, Spotify library behavior, source
     identity, health reporting, search, automatic refresh, and playback
     behavior remain unchanged.
   - The same Preact bundle continues to serve both kiosk and phone-sized
     displays.

## Architecture and validation decisions

- The relevant code is confined to `backend/app/local_browse.py`,
  `backend/app/main.py`, and the existing Preact app/hook/view/style files in
  `backend/web/`; no persistent schema, source adapter, or new project is
  required.
- Test-first is mandatory: tasks specify mocked pytest unit/contract coverage
  and Playwright coverage before implementation. The shared browser spec must
  be edited sequentially even though backend test files may be parallelized.
- Production output remains esbuild-generated and minified at
  `backend/web/dist/` with source maps excluded. `npm run verify:release` is
  the release gate and enforces repeat-build identity plus JavaScript limits
  of 41,100 raw / 14,100 deterministic gzip bytes and CSS limits of 17,600 raw
  / 4,500 deterministic gzip bytes.
- No constitution exception is needed. Expected idle memory/CPU impact is
  negligible; no polling, unbounded cache, or background task is introduced.

## Phase 5 completion

- `plan.md`, `research.md`, `data-model.md`, API contract, and `quickstart.md`
  are complete.
- `tasks.md` contains 21 dependency-ordered checklist tasks: US1 artist
  albums, US2 kiosk reload presentation, US3 regression preservation, then
  release verification.
- The optional `before_plan`, `after_plan`, `before_tasks`, and `after_tasks`
  Git commit hooks were identified but not executed. The workspace policy
  prohibits this agent from modifying Git index or history.

## Phase 6 completion

- Ran the repo-local `speckit-analyze` skill (read-only) against `spec.md`,
  `plan.md`, `tasks.md`, `data-model.md`, `research.md`, the API contract, and
  `quickstart.md`, cross-checked against current source
  (`backend/app/local_browse.py`, `backend/app/main.py`, `backend/web/app.js`,
  `backend/web/app.css`, `backend/web/views/library-view.js`,
  `backend/web/hooks/use-local-browse.js`, `backend/web/package.json`).
- Findings: 0 CRITICAL, 0 HIGH, 0 MEDIUM, 3 LOW. No constitution violations.
  Requirement/success-criteria coverage was 100% (17/17 FR+PAR, 5/5 SC each
  mapped to >=1 task) before remediation.
- Remediation applied directly to planning artifacts (owned by Phase 6, not
  the read-only sub-skill):
  - `tasks.md` T004 and T007: renamed the ambiguous `getArtist` lookup to the
    actual public method `LocalBrowse.artist_albums(artist_id)`, with an
    explicit note that it wraps the Subsonic `getArtist` endpoint internally.
  - `tasks.md` T012: added a note that reload-visibility verification is
    CSS-media-query-driven (static kiosk/phone viewport checks), so a live
    resize-crossing test is intentionally out of scope.
  - `quickstart.md`: updated the matching `getArtist` reference to
    `artist_albums` (backed by Subsonic `getArtist`) for consistency with
    `research.md` and the remediated `tasks.md`.
- Post-remediation GO/NO-GO: **GO**, confidence 97% (>= 90% threshold).

## Phase 7 handoff

Start a new session, switch to **GPT-5.6 (Sol)**, and run `/speckit.implement`.
`tasks.md` (21 dependency-ordered tasks across Setup, Foundational, US1, US2,
US3, and Polish/Verification phases) is the current execution manifest;
`plan.md` is the strict file-scope manifest. No constitution exception is
required. Do not modify files outside those listed in `plan.md`'s Project
Structure.
