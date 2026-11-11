<!-- SPECKIT START -->
Current feature: Provision local MPD daemon. The Phase 5 source of truth is
`specs/010-provision-local-mpd-daemon/plan.md` and its linked `research.md`,
`data-model.md`, `contracts/home-source-cards.md`, `quickstart.md`, and
`tasks.md`.

Read those artifacts before implementation. Implement only the planned feature:
document the loopback-only MPD systemd user service and real-hardware checks in
the existing build guide, then reorder Home cards to Spotify, Local, AirPlay.
Preserve test-first development, mock-only external I/O, existing source
availability/navigation behavior, source-agnostic Hub/generic transports, and
the esbuild production-build size gate. Do not add deployment tooling or change
MPD, Subsonic, backend health, or playback application behavior.
<!-- SPECKIT END -->
