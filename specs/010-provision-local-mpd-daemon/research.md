# Research: Local MPD Provisioning and Home Source Order

## MPD service topology

**Decision**: Document MPD as a systemd *user* service for the existing
appliance account, with `Restart=always`, a short restart delay, and
`After=`/`Wants=` dependencies on PipeWire, PipeWire Pulse, and WirePlumber.

**Rationale**: The authoritative build guide already uses this lifecycle
boundary for Soloist and shairport-sync because PipeWire belongs to the user
session. Existing linger configuration starts that user manager at unattended
boot.

**Alternatives considered**: The distribution system `mpd.service` cannot
reliably use the appliance user's PipeWire session and could compete for the
same endpoint/device. A wrapper or checked-in service template duplicates the
guide's established inline-runbook pattern without adding value.

## Audio and listener configuration

**Decision**: Configure MPD with a per-user configuration file, a Pulse output
that targets the user PipeWire Pulse server, and `bind_to_address
"127.0.0.1"` plus port `6600`.

**Rationale**: PipeWire Pulse is installed and enabled in the documented
appliance baseline. It mixes the MPD stream with Soloist and shairport-sync,
while the backend's existing `MPD_HOST` default and validator already require
a loopback-only daemon at this endpoint.

**Alternatives considered**: Direct ALSA can bypass PipeWire and produce
device-busy failures; exclusive/bit-perfect handoff requires changes to
arbitration and is explicitly deferred. A LAN listener would violate the
existing backend topology and unnecessarily expose unauthenticated MPD.

## Package-managed MPD units

**Decision**: Explicitly stop, disable, and mask both package-provided
`mpd.service` and `mpd.socket` before enabling the user service.

**Rationale**: Package installation can activate either unit. Masking prevents
a second process from claiming port 6600 or attempting direct audio access.

**Alternatives considered**: Merely documenting that the system service should
remain unused leaves reboot behavior dependent on package defaults. Running
both services is unsafe and unsupported.

## External catalog boundary

**Decision**: Treat the Subsonic-compatible catalog service, its credentials,
and its network topology as pre-existing external infrastructure.

**Rationale**: The delivered Local source already queues authenticated stream
URLs into MPD. This feature provisions only the daemon that consumes that
existing handoff.

**Alternatives considered**: Provisioning Navidrome/Subsonic or changing
application configuration expands the security boundary and violates the
feature scope.

## Home source ordering

**Decision**: Change only the return order of `deriveHomeSources` to Spotify,
Local, AirPlay, after tests establish the desired order and preserve each
object's current fields.

**Rationale**: `homeSourceList` renders the supplied order. The helper is the
single source of source-card metadata, so no routing, availability, or
playback behavior needs changes.

**Alternatives considered**: Sorting in the view duplicates presentation rules
and risks diverging fixtures. Changing source adapters, Hub arbitration, or
navigation would be unrelated behavior.

## Production verification

**Decision**: Use the existing Node/Playwright/esbuild release flow and the
frozen four size limits; run browser assertions against both source and
generated assets with mocked external I/O.

**Rationale**: This provides deterministic coverage for the small frontend
change without treating a real Pi or network service as test infrastructure.

**Alternatives considered**: Testing only the helper misses the shipped bundle;
live MPD, Subsonic, or Pi checks are non-deterministic and remain clearly
labeled manual acceptance steps.
