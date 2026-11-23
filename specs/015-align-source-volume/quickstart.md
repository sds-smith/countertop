# Quickstart: Source-Volume Calibration Documentation

## Automated Documentation Check

Before hardware work, run the repository's existing non-hardware gates to
prove that the documentation-only change did not modify application behavior:

```bash
cd backend
make check
cd web
npm ci
npm run check
```

The implementation must also review the build-guide diff and confirm it
contains no Countertop application, API, UI, source capability, PipeWire sink,
DAC mixer, or Spotify configuration change.

## Target-Pi Acceptance

1. Follow the new calibration section in
   `countertop_streamer_build_guide_option_b_soloist.md`.
2. Back up `/etc/shairport-sync.conf` and `~/.config/mpd/mpd.conf`, lower the
   amplifier, and save a dated copy of the record template.
3. Fix one phone running one A-weighted LAeq app at the normal listening
   position, then measure Spotify at maximum source volume first. Use a
   separate AirPlay sender if that phone cannot measure while sending.
4. Apply and measure one source-local candidate at a time, at maximum source
   volume, with the same recording/version, exact 30-second segment, phone,
   app, app settings, placement, and orientation.
5. Accept only results within 3 dB LAeq with no persistent clipping, dropouts,
   or instability; otherwise restore that source's backup and record rejection.
6. Complete Spotify/AirPlay/Local source switching, metadata, browsing,
   queueing, and existing transport checks. Confirm AirPlay remains
   sender-controlled and MPD's 0--100 volume control still works.

Hardware acceptance is required; automated checks cannot establish acoustic
loudness parity.
