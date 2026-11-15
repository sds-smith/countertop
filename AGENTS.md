<!-- SPECKIT START -->
Current feature: Kiosk Refresh and Local Label. The Phase 5 source of truth is
`specs/012-kiosk-refresh-local/plan.md` and its linked `research.md`,
`data-model.md`, `contracts/frontend-refresh-and-kiosk.md`, `quickstart.md`,
and `tasks.md`.

Read those artifacts before implementation. Implement only the planned feature:
hide the kiosk cursor, add automatic refresh through the existing generic
WebSocket plus a manual reload control, document keyboard terminal switching,
and render the existing `mpd` source as Local. Preserve test-first development,
mock-only external I/O, source-agnostic Hub/generic transports, production
asset budgets and esbuild gate, backend search endpoints, and all source,
health, and playback behavior. Do not add deployment tooling, polling, file
watching, a new runtime dependency, or a source-specific refresh path.
<!-- SPECKIT END -->
