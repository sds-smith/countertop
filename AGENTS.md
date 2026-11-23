<!-- SPECKIT START -->
Current feature: Align AirPlay and Local Library (MPD) Volume to Spotify. The
Phase 5 implementation source of truth is
`specs/015-align-source-volume/plan.md` with requirements in
`specs/015-align-source-volume/spec.md`.

Implement only the planned documentation-only feature: add the target-Pi
source-local calibration procedure, 30-second A-weighted LAeq comparison,
within-3-dB acceptance rule, rollback, service/source-switch verification, and
dated calibration record template to the existing build guide. Spotify is the
unchanged maximum-volume reference; AirPlay remains sender-driven and MPD
retains its existing 0--100 listener-facing control. Do not modify application
code, API/UI/source capabilities, source selection/playback/metadata/browsing/
queueing/transport, shared PipeWire sink, DAC mixer, or Spotify gain. Reject
and roll back a source that cannot safely meet parity.
<!-- SPECKIT END -->
