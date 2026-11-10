<!-- SPECKIT START -->
Current feature: MPD + standard-Subsonic (Navidrome) playback and local-library
browsing. The Phase 5 source of truth is
`specs/008-mpd-navidrome-playback/plan.md` and its linked `research.md`,
`data-model.md`, `contracts/ui-rendering.md`, `quickstart.md`, and `tasks.md`.

Read those artifacts before implementation. Implement only the planned feature:
real loopback-only MPD control, standard Subsonic catalog/stream resolution,
backend-only salted-token authentication, same-origin local artwork, and the
local-library UI. Preserve test-first development, mock-only external I/O,
source-agnostic Hub/generic transports, existing Spotify/AirPlay behavior, and
the esbuild production-build size gate.
<!-- SPECKIT END -->
