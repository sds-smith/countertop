<!-- SPECKIT START -->
Current feature: Restore production bundle budget. The Phase 5 source of truth
is `specs/011-restore-production-budget/plan.md` and its linked `research.md`,
`data-model.md`, `contracts/frontend-navigation-and-release.md`, `quickstart.md`,
and `tasks.md`.

Read those artifacts before implementation. Implement only the planned feature:
remove main and Local Search frontend surfaces, present Home, Now Playing,
Spotify, Local navigation in that order, and first restore the existing
production asset budget. Preserve test-first development, mock-only external
I/O, Home source-card/recent-history behavior, source-agnostic Hub/generic
transports, backend search endpoints, and the esbuild production-build gate.
Do not add deployment tooling or change MPD, Subsonic, backend health, or
playback application behavior. A budget increase is a documented, reviewed,
source-controlled fallback after all allowed reductions are measured.
<!-- SPECKIT END -->
