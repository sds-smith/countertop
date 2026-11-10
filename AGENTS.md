<!-- SPECKIT START -->
Current feature: Home redesign and wake fix. The Phase 5 source of truth is
`specs/009-home-redesign-wake-fix/plan.md` and its linked `research.md`,
`data-model.md`, `contracts/home-recent.md`, `quickstart.md`, and `tasks.md`.

Read those artifacts before implementation. Implement only the planned feature:
remove the post-mount boot placeholder, make Home first/default, add its
read-only playback summary and source navigation, and merge attributed
session-backed recent history. Preserve test-first development, mock-only
external I/O, source-agnostic Hub/generic transports, existing Spotify/AirPlay
behavior, and the esbuild production-build size gate.
<!-- SPECKIT END -->
