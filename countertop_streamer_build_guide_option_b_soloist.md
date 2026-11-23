# Countertop Streamer Build Guide

**Countertop Streamer**<br>
_Spotify Soloist edition_<br>
_Step-by-step build guide, Phases 0 to 4_

The primary appliance is a Raspberry Pi 3B+ with an InnoMaker PCM5122 DAC HAT
and OSOYOO 7-inch DSI touchscreen. Spotify plays through the official Spotify
Soloist client and is controlled over its local WebSocket API. The Spotify Web
API is used only for browsing and search. Pandora arrives over AirPlay, and a
Chromium kiosk provides the touch UI. The Local library is supplied by the
configured Subsonic-compatible network media server and played through MPD.

Appendix C documents an optional Raspberry Pi Zero 2 W headless deployment. It
omits Chromium and Cage and serves the same web UI to browsers on the trusted
LAN.

---

## Hardware and Prerequisites

| Item              | Detail                                                                                                             |
| :---------------- | :----------------------------------------------------------------------------------------------------------------- |
| **Computer**      | Raspberry Pi 3B+ (1 GB RAM, 2.4/5 GHz Wi-Fi, Ethernet over USB 2)                                                  |
| **DAC**           | InnoMaker HiFi DAC HAT, PCM5122, uses the `allo-boss-dac-pcm512x-audio` overlay                                    |
| **Display**       | OSOYOO 7-inch DSI capacitive touchscreen, 800x480                                                                  |
| **Storage**       | New microSD card, 16 GB or larger, A1/A2 rated                                                                     |
| **Power**         | Quality 5V/3A supply (Pi + DAC + display)                                                                          |
| **Accounts**      | Spotify Premium (required for both the Soloist key and the Web API app owner); free Pandora account on your iPhone |
| **Local library** | Reachable Subsonic-compatible network media server and its dedicated read/playback account                         |
| **Your computer** | Raspberry Pi Imager, an SSH client, and a text editor                                                              |

---

## The Build at a Glance

| Source            | How it plays                                                          | How it is controlled                                          |
| :---------------- | :-------------------------------------------------------------------- | :------------------------------------------------------------ |
| **Spotify**       | Soloist as a Spotify Connect device, audio through PipeWire           | Soloist WebSocket for playback; Web API for browse and search |
| **Pandora**       | iPhone casts over AirPlay to `shairport-sync`, audio through PipeWire | Pandora app on the phone; track info on the touchscreen       |
| **Local library** | Network media server stream URLs queued in MPD over PipeWire          | Countertop Local library view and MPD transport               |

---

## Time Estimates

| Phase | Scope                                                               | Effort          |
| :---: | :------------------------------------------------------------------ | :-------------- |
| **0** | Baseline, backup, Spotify keys                                      | 1 hour          |
| **1** | Headless audio: DAC, PipeWire, Soloist, shairport-sync, auto-update | 2 evenings      |
| **2** | Python backend and source adapters                                  | 2 to 3 evenings |
| **3** | Chromium kiosk: Now Playing and Spotify browse/search               | 3 to 4 evenings |
| **4** | Reliability, security, acceptance tests                             | 1 to 2 evenings |

---

## Conventions

`<user>` means the username you create when flashing. `countertop` is the hostname used throughout.

- **VERIFY** boxes flag details I could not confirm for your exact hardware or current software versions. Check them against the commands shown before relying on them.
- **CAUTION** boxes flag steps that can lose data, expose secrets, or cause loud audio.
- Commands run on the Pi over SSH unless stated otherwise.

> **Note:** Spotify Soloist is new. This guide follows its official documentation at `developer.spotify.com/documentation/soloist`; re-check that page if behaviour differs from what is written here.

### Contents

1. **Phase 0:** Baseline, backup, and Spotify keys
2. **Phase 1:** Headless audio foundation (PipeWire, Soloist, AirPlay)
3. **Phase 2:** Backend and source adapters
4. **Phase 3:** Chromium kiosk touch UI (3A Now Playing, 3B browse/search)
5. **Phase 4:** Polish and reliability
6. **Appendix A:** Troubleshooting
7. **Appendix B:** Future work
8. **Appendix C:** Pi Zero 2 W headless variant
9. **Appendix D:** Backend and touch-UI updates
10. **Appendix E:** Basic operations and diagnostics

---

## Phase 0: Baseline, backup, and Spotify keys

> **Implementation status (2026-10-22):** Complete on the target appliance.
> Keep this section as the hardware and credential record. Re-run it only when
> rebuilding the appliance, replacing hardware, or rotating Spotify credentials.

### 0.1 Record network details

- Wired Ethernet is more reliable than Wi-Fi for streaming. If you can run a cable to the Pi, do. AirPlay and Spotify Connect both rely on local-network discovery (mDNS/Bonjour). Both fail on guest networks or isolated VLANs. Soloist documentation also requires the Spotify app and the Pi to be on the same local network.
- Optional: reserve a fixed IP for the Pi in your router so the touchscreen and phone remote always find it.

### 0.2 Create the two Spotify credentials

This build uses two separate credentials from the same Spotify for Developers dashboard. Both require the account owner to have Premium.

#### A. Soloist API key (playback)

1. Log in to `developer.spotify.com/dashboard` with your Premium account.
2. Open the Spotify Soloist API Key page (`developer.spotify.com/dashboard/soloist`) and generate a key.
3. Save it in a password manager now. Treat it as a secret: do not share it, post it in public issues, or put it in git. Each user must generate their own key.

#### B. Web API app (browsing and search only)

1. In the dashboard, create an app (for example, `Countertop`). Choose the Web API.
2. Add the redirect URI `http://127.0.0.1:8888/callback`. Spotify requires the loopback IP literal, not the word `localhost`.
3. Save and copy the Client ID. The PKCE flow used in Phase 2 does not need the client secret.
4. In the app settings, open User Management and add your own Spotify account, because development-mode apps only work for allowlisted users.

> **NOTE:** Development-mode apps allow up to 5 allowlisted users, and requests count against a quota shared by all your development-mode apps. Exceeding it returns a 429 with reason `QUOTA_EXCEEDED`. Extended quota is limited to organizations, so plan to stay in development mode and cache browse results (Phase 2).

### 0.3 Check your architecture and gather materials

- After flashing in Phase 1, `uname -m` returns `aarch64` (64-bit OS, uses the arm64 Soloist build) or `armv7l` (32-bit OS, uses the arm32 build). Both are supported.
- New microSD card, 5 V/3 A power supply, optional Ethernet cable.

### Exit criteria

- [ ] Soloist API key stored in a password manager.
- [ ] Web API app created with Client ID noted and your account on the allowlist.

---

## Phase 1: Headless audio foundation

> **Implementation status (2026-10-22):** Complete on the target appliance.
> Soloist, PipeWire, and `shairport-sync` are external appliance services;
> their real-hardware validation is separate from the backend's mocked test
> suite. Re-run this phase only when reprovisioning the Pi or changing its
> audio stack.

**Goal:** The Pi appears as a Spotify Connect device (Soloist) and as an AirPlay speaker (`shairport-sync`). Both play through the DAC via PipeWire, with no custom code yet. This phase ends with a go/no-go check on memory and stability.

### 1.1 Flash Raspberry Pi OS Lite

1. Open Raspberry Pi Imager. Choose your Pi model (Raspberry Pi 3), then Raspberry Pi OS Lite (64-bit), the current release offered by Imager. If memory feels tight later, 32-bit Lite is the lower-RAM alternative (it uses the arm32 Soloist build).
2. Open the customisation settings: hostname `countertop`, your username and a strong password, Wi-Fi credentials and country (if not using Ethernet), locale and time zone, and enable SSH (public-key authentication is best).
3. Write the card, insert it in the Pi, and power on. Wait a couple of minutes for first boot.
4. Connect: `ssh <user>@countertop.local`.

### 1.2 Update the system

```bash
sudo apt update
sudo apt full-upgrade -y
sudo reboot
```

### 1.3 Enable the DAC and display

Edit `/boot/firmware/config.txt`:

```bash
sudo nano /boot/firmware/config.txt
```

- Find `dtparam=audio=on` and change it to `dtparam=audio=off` (disables the 3.5 mm jack and onboard audio).
- Add the DAC overlay below.
- If `dtoverlay=vc4-kms-v3d` is present, add `,noaudio` so HDMI audio does not appear as a second output.
- Add the display and touch overlay lines confirmed for the OSOYOO panel.

```ini
dtparam=audio=off
dtoverlay=allo-boss-dac-pcm512x-audio
dtoverlay=vc4-kms-v3d,noaudio
# Display / touch: confirm these against the OSOYOO documentation before use.
# Similar 800x480 DSI panels commonly use lines of the form below:
# dtoverlay=vc4-kms-dsi-7inch
# Flip the picture/touch if upside down: dtoverlay=vc4-kms-dsi-7inch,invx,invy
```

> **VERIFY:** The vendor manual specifies the Allo Boss overlay for this DAC because the board acts as its own $\text{I}^2\text{S}$ clock master. Do not substitute a HiFiBerry or IQaudIO overlay. Confirm the display overlay and rotation settings against the OSOYOO documentation.

```bash
sudo reboot
```

### 1.4 Verify the DAC with ALSA

Confirm the hardware works before adding PipeWire on top.

```bash
aplay -l
amixer -c BossDAC scontrols
speaker-test -D plughw:CARD=BossDAC,DEV=0 -c 2 -t wav -l 1
```

- Expect a card named `BossDAC` in `aplay -l`.
- Note the mixer control names (likely Digital and/or Analogue).
- Start with the amplifier or headphones at low volume, then raise it.

> **CAUTION:** Turn amplifier volume down before running `speaker-test`. Test noise can be loud.

### 1.5 Install PipeWire as a user service

Soloist plays audio through PipeWire or PulseAudio, so the sound server must run in your user session. On Raspberry Pi OS Lite it is not installed by default. "Linger" keeps your user services running at boot without anyone logging in.

```bash
sudo apt install -y pipewire pipewire-pulse pipewire-alsa wireplumber pulseaudio-utils
sudo loginctl enable-linger $USER
systemctl --user enable --now pipewire pipewire-pulse wireplumber
wpctl status
```

- `wpctl status` should list the `BossDAC` under Sinks. With onboard audio off and HDMI audio disabled it should be the only sink and therefore the default.
- If more than one sink appears, set the default: `wpctl set-default <sink-id>`.
- Test through PipeWire at low volume: `wpctl set-volume @DEFAULT_AUDIO_SINK@ 0.3` then `speaker-test -D default -c 2 -t wav -l 1`.

> **VERIFY:** If `systemctl --user` reports it cannot connect to the bus, log out and SSH in again after enabling linger, or run `export XDG_RUNTIME_DIR=/run/user/$(id -u)` for that session. Package names can differ slightly between Raspberry Pi OS releases; use `apt search pipewire` to check.

#### Stability and sample-rate settings (recommended)

Spotify and AirPlay are both 44.1 kHz. A fixed 44.1 kHz graph avoids resampling to 48 kHz, and a larger buffer helps the Pi 3B+ avoid dropouts.

```bash
mkdir -p ~/.config/pipewire/pipewire.conf.d
nano ~/.config/pipewire/pipewire.conf.d/10-countertop.conf
```

Paste the following content:

```conf
context.properties = {
    default.clock.rate          = 44100
    default.clock.allowed-rates = [ 44100 48000 ]
    default.clock.quantum       = 1024
    default.clock.min-quantum   = 512
    default.clock.max-quantum   = 2048
}
```

```bash
systemctl --user restart pipewire pipewire-pulse wireplumber
pw-top  # watch for ERR (xrun) counts while audio plays
```

> **VERIFY:** Treat these values as a starting point. If you hear crackles, raise the quantum values; if latency matters more, lower them. Confirm the 44.1 kHz rate is applied with `pw-top` or `pw-metadata -n settings`.

### 1.6 Install Spotify Soloist

1. Check your architecture and download the matching build from Spotify (stable archive names):

   ```bash
   uname -m  # aarch64 or armv7l
   mkdir -p ~/.local/bin ~/soloist-dl && cd ~/soloist-dl

   # aarch64 (64-bit OS):
   curl -fLO https://soloist-builds.spotifycdn.com/soloist_release_arm64.tar.gz
   tar xzf soloist_release_arm64.tar.gz

   # armv7l (32-bit OS) instead:
   # curl -fLO https://soloist-builds.spotifycdn.com/soloist_release_arm32.tar.gz
   # tar xzf soloist_release_arm32.tar.gz

   install -m 755 soloist ~/.local/bin/soloist
   ~/.local/bin/soloist --version
   ```

2. Add `~/.local/bin` to your `PATH` if needed (Raspberry Pi OS adds it on login when the folder exists).
3. Store the API key in a private env file:
   ```bash
   mkdir -p ~/.config/soloist
   nano ~/.config/soloist/env
   chmod 600 ~/.config/soloist/env
   ```
   Add:
   ```env
   SOLOIST_API_KEY=paste_your_key_here
   ```

> **CAUTION:** Soloist receives the key on its command line at every start, so it can appear in process listings, shell history, and logs. Do not paste the key directly into commands you run interactively, and keep screenshots and logs private. Do not redistribute the Soloist binary; always link to or download from Spotify directly.

4. Run it once in the foreground to pair. Open the Spotify app on your phone (same network), tap the device icon, and select Countertop:
   ```bash
   set -a; . ~/.config/soloist/env; set +a
   soloist -n Countertop -k "$SOLOIST_API_KEY" --ws 127.0.0.1:9090 --initial-volume 40 --verbose
   ```
5. Play a track from the Spotify app to Countertop and confirm audio from the DAC. In a second SSH session, check local control:
   ```bash
   soloist ctl status
   soloist ctl now
   soloist ctl pause
   soloist ctl play
   ```
6. Press `Ctrl-C` in the first session. The pairing is stored in Soloist data directory (`~/.local/share/soloist`).

> **VERIFY:** Soloist documents `--initial-volume` and says that, if omitted, it uses the audio system current volume. Check how Soloist volume maps to the PipeWire/DAC volume by changing volume from the Spotify app and watching `wpctl get-volume @DEFAULT_AUDIO_SINK@` and `alsamixer -c BossDAC`.

#### Run Soloist as a user service

```bash
mkdir -p ~/.config/systemd/user
nano ~/.config/systemd/user/soloist.service
```

Paste the following content:

```ini
[Unit]
Description=Spotify Soloist
After=pipewire.service pipewire-pulse.service wireplumber.service
Wants=pipewire.service wireplumber.service

[Service]
EnvironmentFile=%h/.config/soloist/env
ExecStart=%h/.local/bin/soloist -n Countertop -k $SOLOIST_API_KEY --ws 127.0.0.1:9090 --initial-volume 40
Restart=always
RestartSec=5
# Exit code 10 means the build expired. Do not hot-loop; the update timer handles it.
RestartPreventExitStatus=10

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now soloist
journalctl --user -u soloist -f
```

> **NOTE:** The WebSocket is bound to `127.0.0.1` on purpose. It has no authentication or TLS, so only local processes (your backend) should reach it. Never bind it to `0.0.0.0`.

### 1.7 Keep Soloist from expiring (auto-update)

Soloist builds expire 90 days after their build date, and an expired build exits with code 10 and will not start. Because this is an appliance you want to forget about, set up a weekly updater that downloads the current build from Spotify, checks that it runs, and swaps it in.

```bash
nano ~/.local/bin/soloist-update.sh
```

Paste the script:

```bash
#!/bin/sh
set -eu
case "$(uname -m)" in
  aarch64) F="soloist_release_arm64.tar.gz" ;;
  armv7l)  F="soloist_release_arm32.tar.gz" ;;
  *) echo "unsupported architecture"; exit 1 ;;
esac

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
curl -fsSL -o "$TMP/$F" "https://soloist-builds.spotifycdn.com/$F"
tar -xzf "$TMP/$F" -C "$TMP"
chmod +x "$TMP/soloist"
"$TMP/soloist" --version > "$TMP/version.txt"

# sanity check: it runs
if cmp -s "$TMP/soloist" "$HOME/.local/bin/soloist"; then
  echo "soloist already current"; exit 0
fi

install -m 755 "$TMP/soloist" "$HOME/.local/bin/soloist.new"
mv "$HOME/.local/bin/soloist.new" "$HOME/.local/bin/soloist"
systemctl --user restart soloist
echo "soloist updated:"; cat "$TMP/version.txt"
```

```bash
chmod +x ~/.local/bin/soloist-update.sh
nano ~/.config/systemd/user/soloist-update.service
```

Paste the unit configuration:

```ini
[Unit]
Description=Update Spotify Soloist build

[Service]
Type=oneshot
ExecStart=%h/.local/bin/soloist-update.sh
```

```bash
nano ~/.config/systemd/user/soloist-update.timer
```

Paste the timer configuration:

```ini
[Unit]
Description=Weekly Soloist update

[Timer]
OnCalendar=Sun *-*-* 04:30:00
Persistent=true
RandomizedDelaySec=30min

[Install]
WantedBy=timers.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now soloist-update.timer
systemctl --user start soloist-update.service  # run once now to test
systemctl --user list-timers
soloist --version                             # note the build timestamp
```

> **VERIFY:** The updater assumes Spotify republishes the stable download URL regularly. After the first run, compare the build timestamp in `soloist --version` with today. If the published build is itself close to 90 days old, the timer cannot help, and you should watch Spotify Soloist documentation and GitHub issues for guidance. Phase 2 adds an on-screen warning if Soloist stops.

### 1.8 Install shairport-sync (AirPlay for Pandora)

The packaged `shairport-sync` runs as a system service, but PipeWire runs in your user session. Run `shairport-sync` as a user service instead so it can reach PipeWire.

```bash
sudo apt install -y shairport-sync avahi-daemon
sudo systemctl disable --now shairport-sync  # stop the system-level service
shairport-sync -V
```

> **VERIFY:** `shairport-sync -V` prints the build options. You need ALSA and metadata support. If either is missing from the packaged build, build from source following the `shairport-sync` project BUILD instructions with the ALSA and metadata options enabled.

```bash
sudo nano /etc/shairport-sync.conf
```

Set or update the configuration:

```conf
general = {
    name = "Countertop";
};
output_backend = "alsa";
alsa = {
    output_device = "default"; // pipewire-alsa routes "default" to PipeWire
};
metadata = {
    enabled = "yes";
    include_cover_art = "yes";
    pipe_name = "/tmp/shairport-sync-metadata";
    pipe_timeout = 5000;
};
```

AirPlay volume is applied by `shairport-sync` in software, so no hardware mixer entry is needed here. Now create the user service:

```bash
nano ~/.config/systemd/user/shairport-sync.service
```

Paste the following:

```ini
[Unit]
Description=shairport-sync AirPlay receiver
After=pipewire.service pipewire-pulse.service wireplumber.service

[Service]
ExecStart=/usr/bin/shairport-sync
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now shairport-sync
journalctl --user -u shairport-sync -f
```

On your iPhone, play Pandora, tap the AirPlay icon in the app or Control Center, and select Countertop.

> **NOTE:** Pandora stays fully in charge of ads, skips, and the "still listening?" prompt because the phone remains the actual Pandora client. The Pi is simply an AirPlay speaker.

> **VERIFY:** Debian-style packages may run `shairport-sync` with its own default config or as a different user. Because it now runs as you, the metadata pipe in `/tmp` is owned by your user, which is what the backend needs. If `shairport-sync` cannot open the audio device, try `output_device = "pipewire"` or check `aplay -L | grep -i pipewire`.

### 1.9 Provision local MPD through PipeWire

Run MPD as the same appliance user that owns PipeWire, Soloist,
`shairport-sync`, and Countertop. Do not run the package-managed system daemon:
it cannot reliably join this user's PipeWire session and a second daemon could
compete for port 6600.

Install MPD, then stop, disable, and mask both package units before creating
the user service:

```bash
sudo apt update
sudo apt install -y mpd
sudo systemctl stop mpd.service mpd.socket
sudo systemctl disable mpd.service mpd.socket
sudo systemctl mask mpd.service mpd.socket

install -d -m 0755 \
  ~/.config/mpd \
  ~/.local/share/mpd/music \
  ~/.local/share/mpd/playlists \
  ~/.local/state/mpd
nano ~/.config/mpd/mpd.conf
```

Paste this configuration:

```conf
music_directory     "~/.local/share/mpd/music"
playlist_directory  "~/.local/share/mpd/playlists"
db_file             "~/.local/share/mpd/database"
log_file            "~/.local/state/mpd/mpd.log"
pid_file            "~/.local/state/mpd/pid"
state_file          "~/.local/state/mpd/state"
sticker_file        "~/.local/share/mpd/sticker.sql"

bind_to_address     "127.0.0.1"
port                "6600"
auto_update         "no"

audio_output {
    type            "pulse"
    name            "Countertop PipeWire"
    mixer_type      "software"
}
```

The empty `music_directory` is intentional. Countertop's existing external
Subsonic-compatible catalog supplies stream URLs to MPD; this procedure does
not install a catalog server or change its credentials or network topology.
MPD must remain loopback-only because its protocol is unauthenticated.

Create the systemd user unit:

```bash
nano ~/.config/systemd/user/mpd.service
```

```ini
[Unit]
Description=Countertop local MPD
After=pipewire.service pipewire-pulse.service wireplumber.service
Wants=pipewire.service pipewire-pulse.service wireplumber.service

[Service]
Type=simple
ExecStart=/usr/bin/mpd --no-daemon %h/.config/mpd/mpd.conf
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
```

Section 1.5 already enables linger for this appliance user, so its
`default.target` starts without an interactive login:

```bash
systemctl --user daemon-reload
systemctl --user enable --now mpd.service
systemctl --user status mpd.service --no-pager
```

#### Real-hardware verification

These checks run on the representative Pi; they are not automated application
tests and do not replace the mocked test suite.

1. Reboot without logging in, reconnect after boot, and confirm the audio
   session and MPD user service started:

   ```bash
   sudo reboot
   # Reconnect after boot as the appliance user.
   systemctl --user status pipewire pipewire-pulse wireplumber mpd --no-pager
   pgrep -a mpd
   test "$(pgrep -cx mpd)" -eq 1
   ```

2. Confirm the package units cannot start and exactly one loopback listener
   owns port 6600. The `is-enabled` checks should print `masked`, both
   `is-active` checks should print `inactive`, and `ss` must show
   `127.0.0.1:6600`, never `0.0.0.0:6600`, `[::]:6600`, or a LAN address.

   ```bash
   systemctl is-enabled mpd.service mpd.socket
   systemctl is-active mpd.service mpd.socket
   ss -ltnp | grep ':6600'
   ```

3. Check the existing backend health response, then use Countertop's Local
   screen to select one track from the existing external catalog. Confirm the
   existing Subsonic stream-queue handoff starts playback through MPD:

   ```bash
   curl -fsS http://127.0.0.1:8000/api/health
   wpctl status
   ```

4. Play Local, Spotify, and AirPlay in turn. Confirm all three appear on the
   shared PipeWire output and no source reports a device-busy error.

If any check fails, keep diagnosis bounded to the existing topology:

```bash
systemctl --user status pipewire pipewire-pulse wireplumber mpd --no-pager
journalctl --user -u mpd -b --no-pager
systemctl status mpd.service mpd.socket --no-pager
ss -ltnp | grep ':6600'
wpctl status
```

An inactive or failed PipeWire service explains Pulse-output failures. An
unmasked or active package unit explains a second daemon or listener conflict.
If MPD is healthy but Local catalog browsing or stream queueing fails, inspect
the existing Countertop service and external catalog availability; do not put
catalog credentials in MPD or change the catalog topology here.

Repeat the reboot, single-daemon, loopback-listener, Local playback, and
source-switching checks three times and record the non-secret evidence as
described in the feature quickstart.

### 1.10 Calibrate AirPlay and Local Library peak volume

Run this procedure on the target Pi only after Spotify, AirPlay, Local Library,
PipeWire, and the DAC pass their existing checks. This is a source-local
calibration, not an application feature.

#### Scope and constraints

- Spotify at maximum source volume is the unchanged acoustic reference. Do not
  change Soloist, Spotify normalization, or Spotify gain to make another source
  pass.
- AirPlay remains controlled only by its sender. Do not add a Countertop
  AirPlay volume control, disable sender volume, or change metadata-pipe
  ownership.
- Local Library retains `mixer_type "software"`, its loopback-only MPD
  listener, and the existing listener-facing 0--100 volume range.
- Do not change the shared PipeWire sink volume, DAC mixer, source selection,
  playback, metadata, browsing, queueing, transport, API, or UI. `wpctl` and
  `amixer` readings below are diagnostics, not evidence of acoustic parity.
- A safe rejection is a valid result. If source-local attenuation cannot be
  removed safely, or a candidate needs a prohibited shared-path change, restore
  the source backup and record rejection.

> **CAUTION:** Maximum-source measurements can be loud. Lower the physical
> amplifier before starting, then establish one safe fixed amplifier setting
> and do not move it, the speakers, furnishings, or phone during the session.
> Never use `wpctl`, `alsamixer`, or the DAC mixer to compensate for a source.

#### Capture the baseline and create a dated record

Use a new UTC session identifier for every attempt. Preserve file metadata in
the backups, record the current service state, and stop if the live
configuration differs from sections 1.8 or 1.9 in a way you do not understand.

```bash
SESSION="$(date -u +%Y%m%dT%H%M%SZ)"
CAL_DIR="$HOME/countertop-calibration/$SESSION"
mkdir -p "$CAL_DIR"

sudo cp --preserve=all /etc/shairport-sync.conf \
  "$CAL_DIR/shairport-sync.conf.before"
cp --preserve=all "$HOME/.config/mpd/mpd.conf" \
  "$CAL_DIR/mpd.conf.before"

systemctl --user status soloist shairport-sync mpd countertop \
  pipewire pipewire-pulse wireplumber --no-pager \
  > "$CAL_DIR/services.before.txt"
wpctl status > "$CAL_DIR/wpctl.before.txt"
wpctl get-volume @DEFAULT_AUDIO_SINK@ \
  > "$CAL_DIR/sink-volume.before.txt"
amixer -c BossDAC > "$CAL_DIR/dac-mixer.before.txt"

RECORD="$CAL_DIR/calibration-record.md"
nano "$RECORD"  # paste and complete the template at the end of this section
```

Confirm that the two backups are non-empty and that the expected services are
healthy before continuing:

```bash
test -s "$CAL_DIR/shairport-sync.conf.before"
test -s "$CAL_DIR/mpd.conf.before"
systemctl --user is-active soloist shairport-sync mpd countertop \
  pipewire pipewire-pulse wireplumber
```

If a service or baseline check fails, write `DEFERRED - baseline mismatch` in
the record and reconcile the appliance with the earlier guide sections. Do not
calibrate around an unexplained fault.

#### Establish the shared Spotify reference

1. Choose one recording and recording version available through Spotify,
   AirPlay, and Local Library. Record its identifying details and an exact
   30-second interval, for example `01:15.000` through `01:45.000`.
2. On one phone, open an app that reports A-weighted LAeq over a timed
   interval. Place the phone at the normal listening position and record the
   phone model, app/version, app settings, orientation, and placement. Keep
   that exact setup fixed for all three measurements. A dedicated calibrated
   sound meter is not required: this procedure compares relative readings from
   the same phone within one session and does not claim an accurate absolute
   sound-pressure level. If this phone cannot keep measuring while it sends
   AirPlay, use a separate phone, tablet, or computer as the AirPlay sender;
   otherwise defer the AirPlay measurement.
3. Stop other audio and noise sources. Set Spotify/Soloist to maximum source
   volume without changing the fixed physical amplifier, PipeWire sink, or DAC
   mixer.
4. Play the selected interval from its exact start and record the 30-second
   A-weighted equivalent level as `Spotify LAeq`. Also note clipping, dropouts,
   `pw-top` xruns, and service instability.
5. Do not proceed if Spotify is unhealthy or the reference measurement is
   interrupted. If any source cannot play the same recording/version and
   interval, select material available to all three and restart all
   measurements, including Spotify. Never combine measurements from different
   material or sessions.

For each candidate below calculate:

```text
absolute difference = abs(candidate LAeq - Spotify LAeq)
```

Accept a source only when the absolute difference is no more than 3 dB, there
is no persistent clipping, dropout, xrun growth, or service instability, the
source-specific checks pass, and the full source-switch regression passes.
Otherwise reject it, restore its backup, restart only that source service, and
record the restored result.

#### Calibrate AirPlay at sender maximum

First inspect the effective source-local volume controls. Do not edit
`volume_range_db`: it changes the sender-control range, not peak headroom.
`volume_max_db` must contain a decimal point and the software mixer's maximum
is `0.0` dB. AirPlay's everyday volume is changed with the sender's volume
slider or buttons; there is intentionally no Countertop or Pi shell command
for that listener-facing control. The Pi command below changes only
Shairport Sync's maximum-output ceiling.

```bash
sudo grep -nE \
  'volume_(max|range)_db|ignore_volume_control|metadata|pipe_name|output_device' \
  /etc/shairport-sync.conf
shairport-sync -V
```

If the inspection shows an explicit negative `volume_max_db`, open the file:

```bash
sudo nano /etc/shairport-sync.conf
```

Inside the existing `general = { ... };` block, replace only the negative
ceiling with `0.0`. For example:

```conf
general = {
    name = "Countertop";
    volume_max_db = 0.0;
};
```

Save in `nano` with `Ctrl+O`, press `Enter`, then exit with `Ctrl+X`. Do not
duplicate the `general` block. If `volume_max_db` is absent, its default is
already the software mixer's maximum; adding the line explicitly is optional
and does not increase volume.

- Keep `ignore_volume_control` absent or set to `"no"` so the sender remains
  the only listener-facing AirPlay volume control.
- Preserve `output_device = "default"`, metadata enablement, cover art, and
  `pipe_name = "/tmp/shairport-sync-metadata"`.
- If an explicit negative `volume_max_db` limits output, make one candidate
  change toward `0.0`, never above `0.0`. For example, change
  `volume_max_db = -6.0;` to `volume_max_db = 0.0;` in the existing `general`
  block. Record the actual before/after value.
- If `volume_max_db` is absent or already `0.0`, the software mixer is already
  using its maximum. Do not invent boost, change `volume_range_db`, set
  `ignore_volume_control = "yes"`, or raise shared gain. Measure the unchanged
  baseline and reject it if it remains outside tolerance.

After a candidate edit, validate and restart only AirPlay:

```bash
systemctl --user restart shairport-sync
systemctl --user is-active shairport-sync
journalctl --user -u shairport-sync -n 50 --no-pager
ls -l /tmp/shairport-sync-metadata
```

Treat any configuration parse error, startup warning, or restart loop as a
rejection. Start an active AirPlay session, set the sender to maximum, play
the exact reference interval, and record its 30-second LAeq and observations.
If there is no active sender, or the sender cannot be set to maximum, defer
the decision; idle service or PipeWire telemetry is not an AirPlay
measurement. Confirm lower sender settings still reduce volume and that
title, artist, album, and artwork continue through the existing metadata pipe.

On any failed AirPlay acceptance condition, restore and verify:

```bash
sudo cp --preserve=all "$CAL_DIR/shairport-sync.conf.before" \
  /etc/shairport-sync.conf
systemctl --user restart shairport-sync
systemctl --user is-active shairport-sync
journalctl --user -u shairport-sync -n 50 --no-pager
```

#### Calibrate Local Library at volume 100

Inspect the MPD output and all ReplayGain directives before editing:

```bash
grep -nE \
  'bind_to_address|audio_output|type|mixer_type|replaygain|replay_gain' \
  "$HOME/.config/mpd/mpd.conf"
ss -ltnp | grep ':6600'
```

Local Library's everyday volume is the existing Countertop 0--100 slider. Set
that slider to 100 for the peak measurement. The only persistent source-local
configuration change available here is removal of ReplayGain attenuation.
Open MPD's configuration with:

```bash
nano "$HOME/.config/mpd/mpd.conf"
```

If a top-level `replaygain` directive is `album`, `track`, or `auto`, replace
it with the following line outside every `audio_output { ... }` block:

```conf
replaygain "off"
```

Save in `nano` with `Ctrl+O`, press `Enter`, then exit with `Ctrl+X`. If no
`replaygain` directive exists, MPD already defaults to `off`; adding the line
explicitly is optional and does not raise output above volume 100. Do not
change `mixer_type "software"`.

The candidate may remove only MPD-local attenuation:

- Preserve `bind_to_address "127.0.0.1"`, the Pulse output, and
  `mixer_type "software"`. Never select a hardware/shared mixer or
  `mixer_type "none"`; either change would break the established topology or
  MPD's listener-facing 0--100 control.
- If global `replaygain` is `album`, `track`, or `auto`, and it attenuates the
  reference recording, the candidate may set `replaygain "off"`. Record the
  previous mode and any `replaygain_preamp`, `replaygain_missing_preamp`,
  `replaygain_limit`, or per-output `replay_gain_handler` directives.
- Do not add positive preamp gain or claim that MPD's software volume can boost
  above unity. If volume 100 with ReplayGain off is still too quiet, no safe
  MPD-local headroom remains; measure, reject, and restore.

Restart only MPD after a candidate, then confirm one daemon, its loopback
listener, and the full software range:

```bash
systemctl --user restart mpd
systemctl --user is-active mpd
journalctl --user -u mpd -n 50 --no-pager
test "$(pgrep -cx mpd)" -eq 1
ss -ltnp | grep '127.0.0.1:6600'
```

From Countertop's Local screen, verify several settings between 0 and 100
still change volume, then set Local Library to exactly 100. Play the exact
reference interval and record its 30-second LAeq, clipping/dropout/xrun
observations, and service state.

On any failed Local Library acceptance condition, restore and verify:

```bash
cp --preserve=all "$CAL_DIR/mpd.conf.before" \
  "$HOME/.config/mpd/mpd.conf"
systemctl --user restart mpd
systemctl --user is-active mpd
test "$(pgrep -cx mpd)" -eq 1
ss -ltnp | grep '127.0.0.1:6600'
```

#### Verify source switching, services, and rollback

After the source measurements, exercise the existing behavior rather than
adding source-specific exceptions:

1. Switch Spotify -> AirPlay -> Local Library -> Spotify, then repeat in the
   reverse order. Confirm each selected source starts playback and relinquishes
   playback as it did before calibration.
2. Confirm Spotify metadata, artwork, supported transport controls, browse,
   search, direct play, and queue still work.
3. Confirm AirPlay title/artist/album/artwork still update, the sender remains
   responsible for volume and transport, and unsupported Countertop AirPlay
   controls remain disabled.
4. Confirm Local Library browse, stream queueing, metadata, play/pause, seek,
   previous/next where available, and the complete 0--100 volume range still
   work.
5. Confirm `soloist`, `shairport-sync`, `mpd`, `countertop`, PipeWire, and
   WirePlumber remain active. Observe `pw-top` during playback and record any
   xruns, dropouts, restart loops, or device-busy errors.
6. Perform a rollback drill for each changed source: restore its backup,
   restart only that source, verify its service and playback, then reapply an
   accepted source-local candidate and repeat its service check. If rollback
   or reapplication is not clean, reject the candidate and leave the backup
   restored.

```bash
systemctl --user is-active soloist shairport-sync mpd countertop \
  pipewire pipewire-pulse wireplumber
wpctl get-volume @DEFAULT_AUDIO_SINK@
amixer -c BossDAC
pw-top
```

Compare the final `wpctl` and `amixer` readings with the baseline record. Any
unexplained shared sink or DAC mixer difference invalidates the session:
restore both source backups, restart the two source services, and record
rejection. Do not "restore" shared gain by guessing; reconcile it with the
known baseline.

Run a final manual Spotify/AirPlay/Local listening A/B at safe volume. This
supports the measured decision but never replaces the 30-second LAeq results.
Save the completed dated record. An accepted source must have every relevant
check marked pass; rejected, deferred, and unchanged/no-headroom outcomes must
say why and record the verified final configuration.

#### Calibration record template

Paste this template into the `$RECORD` created above and complete it during the
session. Do not include credentials, tokens, or unrelated logs.

```markdown
# Countertop source-volume calibration record

- Session UTC/date:
- Operator:
- Appliance/hostname:
- Build-guide revision:
- Record path:

## Fixed setup

- Recording, artist, and exact version/master:
- Recording identifiers for Spotify, AirPlay, and Local:
- Exact segment start/end (30 seconds):
- Phone model and identifier:
- LAeq app name/version and settings:
- Phone position/orientation:
- Physical amplifier setting (fixed for all measurements):
- Room/noise observations:
- Shairport Sync version:
- MPD version:
- Backup paths:
  - AirPlay:
  - MPD:
- Baseline service status: PASS / FAIL (details):
- Baseline PipeWire sink reading (diagnostic only):
- Baseline DAC mixer reading (diagnostic only):
- Baseline differences reconciled: YES / NO / N/A (details):

## Measurements

| Source              | Required maximum      | 30-second LAeq dBA | Absolute difference from Spotify | Clipping/dropouts/xruns/service faults | Parity                 |
| ------------------- | --------------------- | -----------------: | -------------------------------: | -------------------------------------- | ---------------------- |
| Spotify reference   | Maximum source volume |                    |                           0.0 dB |                                        | REFERENCE / INVALID    |
| AirPlay             | Active sender maximum |                    |                                  |                                        | PASS / FAIL / DEFERRED |
| Local Library (MPD) | Volume 100            |                    |                                  |                                        | PASS / FAIL / DEFERRED |

## AirPlay

- Original `volume_max_db` or default:
- Candidate `volume_max_db` (never above 0.0 dB):
- `volume_range_db` unchanged: YES / NO
- `ignore_volume_control` absent or `"no"`: YES / NO
- Output device and metadata-pipe settings unchanged: YES / NO
- Sender lower-volume control still works: PASS / FAIL / NOT TESTED
- Metadata/artwork after restart: PASS / FAIL / NOT TESTED
- Service/journal observation:
- Decision: ACCEPTED / REJECTED / DEFERRED / UNCHANGED
- Decision reason:
- Rollback performed and verified: YES / NO / N/A (details):

## Local Library (MPD)

- Original ReplayGain mode/directives:
- Candidate ReplayGain mode/directives:
- `mixer_type "software"` retained: YES / NO
- Loopback-only `127.0.0.1:6600` retained: YES / NO
- Listener-facing 0--100 range verified: PASS / FAIL / NOT TESTED
- Local browse/queue/playback/metadata/transport: PASS / FAIL / NOT TESTED
- Service/journal observation:
- Decision: ACCEPTED / REJECTED / DEFERRED / UNCHANGED
- Decision reason:
- Rollback performed and verified: YES / NO / N/A (details):

## Cross-source and final checks

- Spotify -> AirPlay -> Local -> Spotify: PASS / FAIL
- Reverse-order source switching: PASS / FAIL
- Spotify playback/metadata/browse/search/queue/transport: PASS / FAIL
- AirPlay playback/metadata/sender ownership: PASS / FAIL
- Local playback/metadata/browse/queue/transport/volume: PASS / FAIL
- All user services stable: PASS / FAIL
- Final PipeWire sink equals baseline: YES / NO
- Final DAC mixer equals baseline: YES / NO
- Persistent clipping, dropouts, xruns, or instability: YES / NO (details):
- Rollback drill: PASS / FAIL / NOT APPLICABLE (details):
- Final manual A/B: PASS / FAIL / NOT PERFORMED (details):
- Final accepted configuration or restored backup identity:
- Overall session result: ACCEPTED / REJECTED / DEFERRED
- Operator sign-off/date:
```

### 1.11 All sources share the DAC through PipeWire

PipeWire mixes the Soloist, `shairport-sync`, and MPD streams, so none blocks
another with a "device busy" error. That also means sources could play at once,
so the Phase 2 backend decides which source is active and pauses the other.
See Appendix B for the optional exclusive-DAC tradeoff.

### 1.12 Confirm metadata from AirPlay

```bash
timeout 10 cat /tmp/shairport-sync-metadata | head -c 1500
ls -l /tmp/shairport-sync-metadata
```

- While Pandora plays over AirPlay you should see XML-like `<item>...</item>` entries with hex type and code fields and base64 data (title, artist, album, cover art).
- The pipe should be owned by your user, which lets the backend read it with no extra permissions.

### 1.13 Reboot and go/no-go check

```bash
sudo reboot
# after boot, with no one logged in:
systemctl --user status soloist shairport-sync mpd pipewire pipewire-pulse wireplumber --no-pager
free -m
```

Play Spotify for several minutes, then Pandora over AirPlay, and record memory and CPU:

```bash
free -m
top -b -n 1 | head -n 15
vcgencmd measure_temp
vcgencmd get_throttled  # expect 0x0
pw-top                 # xruns should stay near zero
```

> **CAUTION:** This is the go/no-go point for the touchscreen appliance. If audio crackles constantly, or free memory is already low before the Chromium UI is added, investigate the audio stack and memory pressure before continuing. The Pi 3B+ must retain comfortable headroom with Chromium in Phase 3.

### Exit criteria

- [ ] `wpctl status` shows `BossDAC` as the default sink, and Soloist and AirPlay both play through it.
- [ ] Soloist survives a reboot, shows as a Spotify Connect device, and `soloist ctl status` works.
- [ ] Pandora plays via AirPlay and the metadata pipe shows title and artist.
- [ ] Exactly one MPD daemon survives a reboot, listens only on `127.0.0.1:6600`, and Local playback works through the existing external catalog.
- [ ] The weekly update timer exists and a manual run of the update script succeeds.
- [ ] With no UI yet, memory use is comfortable (aim for several hundred MB free) and xruns are rare.

---

## Phase 2: Backend and source adapters

> **Implementation status (2026-10-22):** Implemented in this repository under
> `backend/`. The service and its deterministic, mocked test suite are complete;
> the remaining deployment gate is the manual Raspberry Pi smoke test described
> in section 2.7. Do not recreate the illustrative code that previously appeared
> in this guide: deploy and verify the versioned implementation instead.

**Goal:** Run the existing FastAPI backend as a user service. It normalizes
Soloist, AirPlay, and MPD-backed Local playback behind one source contract;
arbitrates the shared output; and exposes a trusted-LAN HTTP/WebSocket API for
the later kiosk and phone UI.

### 2.1 Implemented architecture

```
                       Browser UI (Phase 3) / LAN phone
                                      |
                              HTTP + WebSocket
                                      |
                  FastAPI app with managed async lifespan
                                      |
                     Hub: state + source arbitration
                       /             |              \
              SoloistSource      AirPlaySource     MpdSource
              loopback WS        metadata pipe     loopback MPD
                    |                  |                |
                    +------------------+----------------+
                                      |
                              PipeWire -> DAC

             Browse: Spotify Web API + Local network media server
```

The implementation lives in `backend/app/`:

| Path                 | Responsibility                                                                |
| :------------------- | :---------------------------------------------------------------------------- |
| `config.py`          | Typed runtime settings and loopback-only Soloist URL validation               |
| `sources/base.py`    | Immutable normalized `NowPlaying` state and common source contract            |
| `sources/soloist.py` | Loopback WebSocket monitoring, reconnect, playback, and queue commands        |
| `sources/airplay.py` | Resilient metadata-pipe reader and atomic artwork persistence                 |
| `sources/mpd.py`     | Loopback MPD monitoring, transport, queue replacement, and metadata           |
| `hub.py`             | Last-started-source arbitration and independent two-second WebSocket delivery |
| `browse.py`          | Spotify browse/search normalization and bounded TTL/LRU cache                 |
| `local_browse.py`    | Network media server browse, validation, stream queueing, and local history   |
| `subsonic.py`        | Bounded Subsonic-compatible media-server client and stream URL construction   |
| `artwork.py`         | Host-restricted, size-limited Spotify artwork proxy and bounded cache         |
| `main.py`            | FastAPI lifespan, API validation, health, artwork, and static UI routes       |

Soloist remains a loopback-only dependency. The backend may listen on the
trusted home LAN; it has no application authentication in this phase.

### 2.2 Deploy and install the versioned backend

Deploy the existing repository from the development machine to the Pi before
creating its virtual environment. Do not copy a development virtual environment,
Spotify cache, or any environment file to the appliance.

If the project is in a private Git remote, clone it on the Pi over SSH. Register
an SSH deploy key or use an SSH agent first. Never embed a password or personal
access token in the clone URL, shell command, Git remote, or unit file:

```bash
sudo apt install -y git python3-venv python3-pip
git clone git@<git-host>:<organisation>/<repository>.git ~/countertop
```

If the repository has no private remote, run this from the repository root on
the development machine instead. This is the recommended production deployment:
it copies the runtime project but not the test suite or development artifacts.
First install the transfer and Python tooling on the Pi:

```bash
sudo apt install -y rsync python3-venv python3-pip
```

```bash
ssh <user>@countertop.local 'mkdir -p ~/countertop'
rsync -a \
  --exclude '.venv/' \
  --exclude 'dist/' \
  --exclude 'tests/' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude '.spotify-cache' \
  backend/ <user>@countertop.local:~/countertop/backend/
```

If you previously followed the obsolete scaffold instructions, leave the
top-level `~/countertop/app`, `web`, `.venv`, and `requirements.txt` untouched
while you verify this deployment. They are not used by the versioned service;
do not merge or move them into `backend/`, and do not reuse the old virtual
environment. After the backend service is verified, archive those legacy
artifacts separately. Do not copy or inspect the legacy environment file;
create the runtime configuration in section 2.3 instead.

On the Pi, install only the runtime dependencies from the deployed source tree:

```bash
cd ~/countertop/backend
python3 --version  # must report Python 3.11 or newer
python3 -m venv .venv
. .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e .
```

Run the backend and frontend checks described in Phase 3 from the development
machine or in CI before deployment. They use mocked external I/O and do not
contact Spotify, Soloist, shairport-sync, PipeWire, or the hardware. The
post-deployment remediation record reports 64 backend tests, 10 pure-client
tests, and 6 mocked browser tests with clean Ruff, ESLint, and Prettier checks.

The Pi does not need `backend/tests/`, pytest, Ruff, Node.js, Playwright,
ESLint, or Prettier to run the application. `httpx` is a runtime dependency for
the bounded Spotify artwork proxy and is installed by `pip install -e .`.
The production `rsync` command deliberately omits test-only files.
If you need to run the automated suite on the Pi for a one-off validation,
remove `--exclude 'tests/'` from the transfer, install `".[dev]"`, and run
`make check`; return to the runtime-only deployment afterwards.

For application updates after initial deployment, see
[Appendix D: Backend and touch-UI updates](#appendix-d-backend-and-touch-ui-updates).

### 2.3 Configure secrets and paths

The backend needs `SPOTIFY_CLIENT_ID` and the configured Subsonic-compatible
network media server URL, username, and password at startup. Put them in a
private runtime file outside the repository; do not create or commit a project
`.env` file. `SPOTIFY_REDIRECT_URI` defaults to the loopback callback from
Phase 0 and `SOLOIST_WS` defaults to `ws://127.0.0.1:9090`.

```bash
install -m 600 /dev/null "$HOME/.config/countertop.env"
nano "$HOME/.config/countertop.env"
```

Add the client ID, and add optional overrides only when needed:

```env
SPOTIFY_CLIENT_ID=your_web_api_client_id
SUBSONIC_URL=https://media-server.example.internal
SUBSONIC_USERNAME=countertop
SUBSONIC_PASSWORD=store_this_secret_here
# SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
# SOLOIST_WS=ws://127.0.0.1:9090
SPOTIFY_CACHE_PATH=/home/<user>/.config/countertop/spotify-cache
# AIRPLAY_METADATA_PATH=/tmp/shairport-sync-metadata
# AIRPLAY_ARTWORK_PATH=/tmp/countertop-airplay-art
```

Keep the Soloist API key exclusively in the Phase 1 Soloist environment file;
the backend never reads it. The settings validator rejects a `SOLOIST_WS` host
that is not loopback and rejects an unsafe network-media-server URL. Neither
settings nor credentials are returned by the API or logged by application code.

#### Authorise Spotify browsing once

Perform this on the development machine with a browser, not on the headless Pi.
It opens Spotify's authorization page and creates a refresh-token cache for the
same Web API Client ID that you put in `~/.config/countertop.env` on the Pi.
The redirect URI must exactly match the Phase 0 dashboard entry:
`http://127.0.0.1:8888/callback`.

Create a small, local authorization script outside the repository:

```bash
mkdir -p ~/.cache/countertop-auth
cat > ~/.cache/countertop-auth/auth_once.py <<'PY'
from getpass import getpass
from pathlib import Path

import spotipy
from spotipy.cache_handler import CacheFileHandler
from spotipy.oauth2 import SpotifyPKCE

cache_path = Path.home() / ".cache" / "countertop-auth" / "spotify-cache"
client_id = getpass("Spotify Web API Client ID: ")
scope = "playlist-read-private user-library-read user-read-recently-played"

auth = SpotifyPKCE(
    client_id=client_id,
    redirect_uri="http://127.0.0.1:8888/callback",
    scope=scope,
    cache_handler=CacheFileHandler(cache_path=str(cache_path)),
    open_browser=True,
)
spotipy.Spotify(auth_manager=auth).current_user()
print(f"Authorization cache saved to {cache_path}")
PY

python3 -m venv ~/.cache/countertop-auth/.venv
. ~/.cache/countertop-auth/.venv/bin/activate
python -m pip install --upgrade pip spotipy
python ~/.cache/countertop-auth/auth_once.py
chmod 600 ~/.cache/countertop-auth/spotify-cache
deactivate
```

Enter the Client ID when prompted, approve the requested scopes in the browser,
and wait for the confirmation message. Do not paste the Client ID into a shell
command or store it in the script. If Spotify reports an invalid redirect URI,
return to Phase 0 and correct the dashboard entry before retrying.

Copy the resulting cache to the Pi outside `backend/` so future source updates
cannot replace it. These commands run on the development machine:

```bash
ssh <user>@countertop.local 'install -d -m 700 ~/.config/countertop'
scp ~/.cache/countertop-auth/spotify-cache \
  <user>@countertop.local:~/.config/countertop/spotify-cache
ssh <user>@countertop.local \
  'chmod 600 ~/.config/countertop/spotify-cache'
```

The cache file contains a refresh credential. Keep it out of source control,
logs, screenshots, and the deployment payload. Do not delete it from the Pi
when updating `backend/`.

### 2.4 What the deployed service does

- Soloist reconnects after a local WebSocket disconnect, ignores malformed or
  unknown events, and maps its events to normalized state and capabilities.
- AirPlay retries when its metadata pipe is absent, handles metadata and cover
  art, and provides display-only state. When it loses source arbitration, the
  backend restarts the user `shairport-sync` service to relinquish playback.
- The Hub makes only a non-playing-to-playing transition active. It attempts to
  pause the prior active source, records a failure, and still selects the newly
  started source if that pause fails.
- Each WebSocket client receives an initial state immediately. Broadcasts are
  concurrent and a failed or stalled client is closed after two seconds without
  delaying the others.
- Spotify browse results are limited to 50 playlists, 50 saved albums, 30
  recent tracks, and 10 items in each search category. A 256-entry TTL/LRU cache
  uses 300-second playlist/album, 120-second recent, and 600-second search TTLs.
- The Local library reads artists, albums, playlists, collections, and search
  results from the configured network media server. A selected track replaces
  the MPD queue with validated stream URLs and starts Local playback.

### 2.5 HTTP and WebSocket interface

| Interface                                                    | Behavior                                                                                                   |
| :----------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------- |
| `GET /ws`                                                    | Immediately sends `{"type":"state","data":...}` and subsequent active-state updates                        |
| `POST /api/control/{play\|pause\|next\|prev\|seek\|volume}`  | Routes a supported action to the active source; `seek` and `volume` use an integer `value` query parameter |
| `GET /api/health`                                            | Returns Soloist connection/sign-in booleans and the active source name                                     |
| `GET /api/spotify/playlists`, `/albums`, `/recent`           | Returns the bounded cached Spotify collections                                                             |
| `GET /api/spotify/search?q=...`                              | Returns categorized `tracks`, `albums`, and `playlists` results                                            |
| `POST /api/spotify/play`                                     | Accepts a validated Spotify track, album, or playlist URI                                                  |
| `POST /api/spotify/queue`                                    | Accepts a validated Spotify track URI only                                                                 |
| `GET /api/local/artists`, `/albums`, `/playlists`, `/search` | Returns normalized Local library browse and search results from the network media server                   |
| `GET /api/local/collections/{kind}/{id}`                     | Returns a bounded Local album or playlist track page                                                       |
| `POST /api/local/play`                                       | Queues a validated Local track or collection context in MPD and starts playback                            |
| `GET /art/airplay`                                           | Returns the latest artwork or `404` if none has arrived                                                    |
| `GET /`                                                      | Returns the implemented `backend/web/index.html` Now Playing UI                                            |
| `GET /assets/{path}`                                         | Serves the locally vendored static UI assets                                                               |
| `GET /art/spotify?url=...`                                   | Proxies approved Spotify artwork through a bounded same-origin cache                                       |

Unknown controls return `404`; an absent active source returns `409`; unsupported
controls or invalid seek/volume values return `422`. Spotify browse and command
failures return a safe `503` without credential details.

### 2.6 Run the backend as a user service

Create the unit from the deployed repository. `PrivateTmp=false` is intentional:
the AirPlay metadata pipe and artwork are shared through `/tmp`.

```bash
mkdir -p ~/.config/systemd/user
nano ~/.config/systemd/user/countertop.service
```

```ini
[Unit]
Description=Countertop Streamer backend
After=network-online.target soloist.service shairport-sync.service

[Service]
Type=simple
WorkingDirectory=%h/countertop/backend
EnvironmentFile=%h/.config/countertop.env
ExecStart=%h/countertop/backend/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=2
NoNewPrivileges=true
PrivateTmp=false

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now countertop
journalctl --user -u countertop -f
```

### 2.7 Verify the API without the kiosk

Perform these checks only after completing sections 2.3 and 2.6. Run the
commands marked **Pi** over SSH to the Pi. Run the command marked **LAN client**
from a phone, laptop, or other device on the trusted home LAN; this proves the
backend is reachable beyond loopback.

#### 1. Confirm the service, landing page, and health response

**Pi:**

```bash
systemctl --user status countertop --no-pager
journalctl --user -u countertop -n 50 --no-pager
```

The service must be `active (running)` with no credential values in its log.
Then, from a **LAN client**, set the address once and request the landing page,
interactive documentation, and health endpoint:

```bash
BASE=http://countertop.local:8000
curl -fsS -o /dev/null -w 'landing: %{http_code}\n' "$BASE/"
curl -fsS -o /dev/null -w 'docs: %{http_code}\n' "$BASE/docs"
curl -fsS "$BASE/api/health"; echo
```

The landing page and docs must return `200`. Health returns only
`soloist_connected`, `soloist_logged_in`, and `active`; it must never include a
client ID, token, or Soloist key. Before Soloist connects, `active` may be
`"none"` and the Soloist booleans may be `false`.

#### 2. Observe the initial WebSocket state

**Pi:** keep this command open in one SSH terminal, then start Spotify or
AirPlay in another terminal/device. It prints the initial state immediately and
one message for every active-source change.

```bash
cd ~/countertop/backend
. .venv/bin/activate
python - <<'PY'
import asyncio
import websockets

async def observe():
    async with websockets.connect("ws://127.0.0.1:8000/ws") as websocket:
        while True:
            print(await websocket.recv())

asyncio.run(observe())
PY
```

Each message has the form `{"type":"state","data":...}`. Confirm the
state contains `source`, `state`, metadata fields, `position_ms`,
`duration_ms`, `volume`, and the `can` capability map. Only issue transport
commands advertised as `true` in `can`.

#### 3. Verify Spotify state and controls

1. Start a track on the phone with **Countertop** selected as the Spotify
   Connect device.
2. Confirm the WebSocket reports `source: "spotify"`, `state: "playing"`, and
   track metadata. Re-run the health request; both Soloist booleans should be
   `true` and `active` should be `"spotify"`.
3. Lower the amplifier volume before testing controls. From a **LAN client**,
   issue a capability-supported command and confirm the pushed state changes:

   ```bash
   curl -i -X POST "$BASE/api/control/pause"
   curl -i -X POST "$BASE/api/control/play"
   ```

   A supported command returns `200` with `{"ok":true}`. Test `next`, `prev`,
   `seek`, and `volume` only when their matching `can` value is `true`. For
   example, if `can.volume` is true, run
   `curl -i -X POST "$BASE/api/control/volume?value=25"`. If it is false, the
   correct response is `422 {"detail":"Unsupported command"}`. `seek` needs an
   integer millisecond value no greater than the current `duration_ms`, for
   example `curl -i -X POST "$BASE/api/control/seek?value=30000"`. Do not test
   seek when duration is `null`.

4. Verify validation without changing playback: an unknown command must return
   `404`; an unsupported command or invalid value such as
   `volume?value=101` must return `422`; controls with no active source return
   `409`.

#### 4. Verify Spotify browse, search, play, and queue

**LAN client:** the first three commands verify the authorized token cache and
Spotify read scopes. A successful response is `200` with JSON data. A `503`
means the backend could not complete the upstream Spotify request; it is not a
JSON-formatting failure.

```bash
curl -fsS "$BASE/api/spotify/playlists" | python3 -m json.tool
curl -fsS "$BASE/api/spotify/albums" | python3 -m json.tool
curl -fsS "$BASE/api/spotify/recent" | python3 -m json.tool
curl -fsSG --data-urlencode 'q=your search text' \
  "$BASE/api/spotify/search" | python3 -m json.tool
```

If any request returns `503`, do not repeat PKCE blindly. On the **Pi**, verify
that the cache created in section 2.3 exists at the same external path configured
by `SPOTIFY_CACHE_PATH`, then restart the service after any cache or settings
change:

```bash
if test -s ~/.config/countertop/spotify-cache; then
  stat -c 'cache: %a %U:%G %n' ~/.config/countertop/spotify-cache
else
  echo 'Spotify cache is missing or empty'
fi
systemctl --user cat countertop
systemctl --user restart countertop
systemctl --user is-active --quiet countertop
journalctl --user -u countertop -n 50 --no-pager
```

The cache check should print mode `600` and the account that runs the user
service must own it. `systemctl --user cat countertop` must show the expected
`EnvironmentFile` path, not its values. In the runtime configuration, verify
manually that `SPOTIFY_CACHE_PATH` points to this cache file and that
`SPOTIFY_CLIENT_ID` is the same Phase 0 Client ID used during PKCE; do not paste
either value or the cache contents into a terminal, log, or chat. After the
restart, retry one request without `-f` so its safe HTTP status/body are visible:

```bash
curl -sS -i "$BASE/api/spotify/playlists"
```

If it remains `503` despite an existing cache, matching Client ID, and a restart,
the Spotify Web API itself rejected or could not complete the request. Check the
dashboard allowlist and redirect URI from Phase 0, then check the service log
for connection failures without copying secret-bearing output.

Copy a returned Spotify URI and substitute it below. Playing accepts a track,
album, or playlist URI; queueing accepts a track URI only. Both calls require
Soloist to be connected and return `200 {"ok":true}` when accepted:

```bash
curl -i -X POST "$BASE/api/spotify/play" \
  -H 'content-type: application/json' \
  -d '{"uri":"spotify:playlist:REPLACE_WITH_RETURNED_ID"}'
curl -i -X POST "$BASE/api/spotify/queue" \
  -H 'content-type: application/json' \
  -d '{"uri":"spotify:track:REPLACE_WITH_RETURNED_ID"}'
```

Confirm playback state changes arrive through the WebSocket; command acceptance
is not itself confirmation that the player has begun playback.

#### 5. Verify AirPlay metadata, artwork, and source arbitration

First verify the receiver and metadata pipe on the **Pi**:

```bash
systemctl --user status shairport-sync --no-pager
ls -l /tmp/shairport-sync-metadata
```

`shairport-sync` must be `active (running)`. The pipe must exist and be readable
by the account that runs `countertop`. If either check fails, return to Phase
1.8 and confirm that shairport-sync runs as the same user, metadata is enabled,
and `pipe_name` is `/tmp/shairport-sync-metadata`.

1. On the iPhone, start Pandora or another AirPlay sender and select
   **Countertop**. Keep the WebSocket observer from step 2 open.
2. Within a few seconds, confirm the WebSocket reports `source: "airplay"` and
   `state: "playing"`. After the sender provides metadata, it must also report
   non-empty title, artist, and album fields. AirPlay capabilities must remain
   false because the Pi cannot reliably control the phone app.
3. From a **LAN client**, confirm artwork after the sender provides it:

   ```bash
   curl -sS -o /dev/null -w 'artwork: %{http_code}\n' "$BASE/art/airplay"
   ```

   Expect `200` when artwork arrived and `404` before it has. A `200` response
   alone is sufficient; do not copy the artwork file from the Pi.

4. If AirPlay reaches `playing` but title, artist, album, or artwork remain
   empty, inspect one metadata session without a competing FIFO reader. On the
   **Pi**, stop the backend, start or change AirPlay playback, collect a short
   sample, then restart the backend:

   ```bash
   systemctl --user stop countertop
   timeout 10 head -c 2000 /tmp/shairport-sync-metadata
   systemctl --user start countertop
   systemctl --user is-active --quiet countertop
   ```

   Do not run `cat` on the metadata pipe while the backend is running: two
   readers split FIFO events unpredictably. The sample should include XML-like
   `<item>` records. The pipe encodes names as hex: `core/minm` is
   `636f7265/6d696e6d` (title), `core/asar` is artist, `core/asal` is album,
   `ssnc/PICT` is artwork, and `ssnc/pbeg` or `ssnc/prsm` means playing. If
   the sample contains only playback events, the sender or shairport-sync build
   is not supplying track metadata. If it contains `core` or `PICT` records but
   the WebSocket remains empty after the backend restart, inspect
   `journalctl --user -u countertop -n 50 --no-pager` and preserve the sample
   locally for parser troubleshooting.

5. Verify source arbitration in both directions:
   - While AirPlay is playing, start Spotify. The next active state must be
     `source: "spotify"` and `state: "playing"`; shairport-sync is restarted to
     relinquish the AirPlay stream.
   - While Spotify is playing, start AirPlay. The next active state must be
     `source: "airplay"` and `state: "playing"`; Spotify must receive a pause.
   - In both cases, verify the change from the WebSocket observer rather than
     assuming a command acceptance response proves playback changed.

#### 6. Verify recovery and resource budget

**Pi:** restart each source separately, wait for it to recover, and confirm the
other API routes and source remain usable throughout:

```bash
systemctl --user restart soloist
curl -fsS http://127.0.0.1:8000/api/health; echo
systemctl --user restart shairport-sync
curl -fsS http://127.0.0.1:8000/api/health; echo
```

Immediately after restarting Soloist, `soloist_connected` is expected to be
`false`; the adapter retries every two seconds. `soloist_logged_in` is the last
authentication state received from Soloist, so it can remain `true` while the
connection is temporarily false. Wait at least three seconds, then check again:

```bash
sleep 3
curl -fsS http://127.0.0.1:8000/api/health; echo
```

When Soloist has recovered, `soloist_connected` must return to `true`. If
Pandora/AirPlay was the active source before the Soloist restart, `active` must
remain `"airplay"` throughout this check; restarting an inactive Soloist source
must not steal active-source priority. If it instead reports `"spotify"`, keep
the WebSocket observer open, stop and reconnect the AirPlay sender to create a
new non-playing-to-playing transition, and record the result as a source
arbitration failure.

After restarting shairport-sync, begin a new AirPlay session and confirm
metadata/artwork resumes. Finally, while both sources have been exercised,
record the resource observations:

```bash
free -m
pw-top
```

The physical-appliance checks above remain pending until they are performed and
recorded in `specs/001-backend-and-source-adapters/quickstart.md`. They are a
deployment gate, not a substitute for the mocked automated suite.

### Exit criteria

- [ ] `make check` passes from the full source repository on a development machine or in CI before deployment.
- [ ] `countertop` starts at boot as a user service and keeps Soloist loopback-only.
- [ ] Spotify state, supported controls, browse/search, play, and queue work on the target.
- [ ] AirPlay metadata/artwork and both source-switch directions work on the target.
- [ ] Local library browsing, stream queueing, playback, and MPD recovery work on the target.
- [ ] Soloist, AirPlay, and MPD recovery, `free -m`, and `pw-top` observations are recorded.

---

## Phase 3: Chromium kiosk touch UI

> **IMPLEMENTATION STATUS:** The web UI is implemented under `backend/web/` and
> served by FastAPI. It includes Home, Spotify and Local library views, Search,
> playlist/album track-list drill-down, bounded browse requests, direct and
> contextual play, track queueing, same-origin artwork normalization, and
> physical-keyboard search entry. The custom kiosk keyboard and other deferred
> work are listed in Appendix B. Do not recreate the illustrative top-level
> `~/countertop/web/` scaffold from older revisions of this guide.

### Phase 3A: Now Playing touchscreen and phone remote (implemented)

**Goal:** The 800x480 screen boots into the source-agnostic Now Playing UI, and
the same page works as a trusted-LAN phone remote.

#### 3A.1 Confirm display and touch

```bash
dmesg | grep -iE 'dsi panel|touch'
sudo apt install -y libinput-tools evtest
sudo libinput list-devices
```

The console should already show on the panel. If the picture or touch is
flipped, adjust the overlay parameters using the OSOYOO panel documentation.
Tap the screen while running `sudo evtest` on the touch device to confirm that
events arrive.

#### 3A.2 Install a minimal kiosk stack

Raspberry Pi OS Lite has no desktop. Cage runs one fullscreen Wayland
application and keeps the kiosk footprint appropriate for a 1 GB Pi.

```bash
sudo apt update
sudo apt install -y --no-install-recommends \
  cage chromium fonts-noto-core fonts-noto-color-emoji
```

On older releases the browser package is `chromium-browser`. Confirm both
executables before configuring startup:

```bash
command -v cage
command -v chromium || command -v chromium-browser
```

#### 3A.3 Create a transparent kiosk cursor theme

Cage 0.3.1 honors `XCURSOR_PATH` and `XCURSOR_THEME`. Create a per-user
transparent theme so Chromium reloads cannot restore the compositor cursor.
This does not overwrite system cursor files. `xcursorgen` is needed only to
generate the static cursor file:

```bash
sudo apt install -y --no-install-recommends x11-apps

theme="$HOME/.local/share/icons/CountertopBlank"
work="$HOME/.cache/countertop-blank-cursor"
install -d "$theme/cursors" "$work"

printf '%s' \
  'iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAGklEQVR42u3BAQEAAACCIP+vbkhAAQAAAO8GECAAAcm1w7EAAAAASUVORK5CYII=' \
  | base64 --decode > "$work/blank.png"
printf '32 0 0 blank.png\n' > "$work/blank.cursor"
(cd "$work" && xcursorgen blank.cursor "$theme/cursors/left_ptr")

for name in default arrow pointer hand1 hand2 text xterm crosshair move \
  not-allowed wait progress; do
  ln -sfn left_ptr "$theme/cursors/$name"
done

cat > "$theme/index.theme" <<'EOF'
[Icon Theme]
Name=CountertopBlank
Comment=Transparent cursor for the Countertop kiosk
EOF

# Cage/wlroots may request the special default theme rather than the named one.
if [ ! -e "$HOME/.local/share/icons/default" ] && \
  [ ! -L "$HOME/.local/share/icons/default" ]; then
  ln -s CountertopBlank "$HOME/.local/share/icons/default"
fi
```

The generated theme has no runtime process. After confirming it works,
`x11-apps` may be removed; the files under `~/.local/share/icons` remain. Do
not replace `default` if it already exists as a real directory; inspect that
existing per-user theme before changing it.

#### 3A.4 Auto-login and auto-start

The kiosk starts from the tty1 login shell. Console autologin is therefore a
hard prerequisite, not an optional convenience.

```bash
sudo raspi-config nonint do_boot_behaviour B2  # console autologin
nano ~/.bash_profile
```

Add this block. It waits for FastAPI before opening the page, uses `$HOME`
rather than a literal placeholder username, and supports either Chromium
package name:

```bash
if [ -z "$WAYLAND_DISPLAY" ] && [ "$(tty)" = "/dev/tty1" ]; then
  browser="$(command -v chromium || command -v chromium-browser)"
  if [ -z "$browser" ]; then
    echo "Chromium is not installed" >&2
    exit 1
  fi

  export XCURSOR_PATH="$HOME/.local/share/icons"
  export XCURSOR_THEME="CountertopBlank"

  until curl -fsS -o /dev/null http://127.0.0.1:8000/; do
    sleep 1
  done

  exec cage -s -- "$browser" \
    --kiosk \
    --noerrdialogs \
    --disable-infobars \
    --no-first-run \
    --ozone-platform=wayland \
    --password-store=basic \
    --disable-features=Translate \
    --check-for-update-interval=31536000 \
    --user-data-dir="$HOME/.kiosk" \
    http://127.0.0.1:8000/
fi
```

Cage disables virtual-terminal switching by default, so the `-s` option above
is required. With a physical keyboard attached, press `Ctrl`+`Alt`+`F2` to
switch from the tty1 Cage/Chromium kiosk to a terminal on tty2. Press
`Ctrl`+`Alt`+`F1` to return to the kiosk on tty1. On keyboards whose function
row defaults to media controls, include the keyboard's `Fn` key. This
maintenance path requires a physical keyboard; there is no touchscreen-only
terminal access.

If the key chord still does not switch terminals, use SSH to separate Cage
configuration from console availability:

```bash
sudo chvt 2
systemctl status getty@tty2 --no-pager --full
sudo chvt 1
```

If `chvt` works, verify that the running Cage command includes `-s`. If tty2
has no login prompt, inspect `getty@tty2` before changing any provisioning.

Reboot, then verify from SSH that the service, kiosk processes, and cursor
environment are present:

```bash
sudo reboot
```

```bash
systemctl --user is-active countertop
curl -fsS -o /dev/null -w 'landing: %{http_code}\n' \
  http://127.0.0.1:8000/
pgrep -a -f 'cage|chromium'
tr '\0' '\n' < "/proc/$(pgrep -o cage)/environ" | \
  grep -E '^XCURSOR_(PATH|THEME)='
systemctl status getty@tty1 --no-pager --full
```

The landing request must report `200`. The tty1 `agetty` command must include
autologin. If Cage or Chromium is absent, inspect:

```bash
journalctl -b -u getty@tty1 --no-pager -n 100
journalctl -b --no-pager -n 300 | \
  grep -iE 'cage|chromium|wayland|drm|seat|tty1|failed|error'
```

If Chromium shows a blank page, first confirm the three HTTP requests in
section 3A.5. Test `--disable-gpu` only after the HTTP path is known to work.

#### 3A.5 Implemented frontend structure

FastAPI returns `backend/web/index.html` at `/` and mounts the same directory
read-only at `/assets`. Runtime scripts, styles, and Preact modules are
same-origin files:

```text
backend/web/
├── index.html
├── app.css
├── app.js
├── client-core.js
└── vendor/
    ├── preact.module.js
    └── hooks.module.js
```

`package.json`, Playwright, Node tests, ESLint, and Prettier are development/CI
tooling. The required Preact runtime files are already checked in. Do not
install Node.js or run `npm` on the Pi.

Run all automated gates on the development machine before deployment:

```bash
cd backend
make check
cd web
npm ci
npm run check
```

The automated browser suite mocks every HTTP and WebSocket interaction; it
must not contact the Pi, Soloist, Spotify, or use credentials.

#### 3A.6 Verify static delivery and live behavior

Verify the shipped document and representative assets with GET requests. Do
not use `curl -I` for `/`; the explicit landing route accepts GET.

```bash
curl -fsS -o /dev/null -w 'landing: %{http_code}\n' \
  http://127.0.0.1:8000/
curl -fsS -o /dev/null -w 'css: %{http_code}\n' \
  http://127.0.0.1:8000/assets/app.css
curl -fsS -o /dev/null -w 'javascript: %{http_code}\n' \
  http://127.0.0.1:8000/assets/app.js
```

All three must report `200`. On the touchscreen:

- Confirm Spotify and AirPlay metadata update without reloading.
- Confirm previous, play/pause, next, seek, and volume are enabled only when
  their corresponding `can.*` values are true.
- Confirm a Spotify state with valid volume telemetry exposes
  `can.volume: true` and that changing the slider updates volume.
- Confirm Spotify artwork loads through the same-origin `/art/spotify` proxy.
  The proxy permits only approved Spotify HTTPS image hosts and image media
  types, does not follow redirects, enforces a five-second/2 MiB download
  bound, and keeps a 16-entry/8 MiB memory cache.
- Confirm AirPlay artwork loads through `/art/airplay`; unavailable artwork
  uses the stable fallback.
- Confirm AirPlay without transport capabilities shows the originating-device
  control hint and cannot send local transport commands.
- Stop and restart Soloist. The unavailable/reconnecting presentation must be
  visible, controls must remain disabled while disconnected, and live state
  must recover without a page reload.
- Leave paused/stopped playback inactive for five minutes. The dim clock view
  must appear, and its first pointer or keyboard interaction must wake only.

#### 3A.7 Verify the phone remote

The application listens on port 8000 and does not provide HTTPS. Use:

```text
http://countertop.local:8000/
http://<Pi-IP-address>:8000/
```

Do not omit `http://` or `:8000`. If the hostname fails but the direct address
works, check `systemctl is-active avahi-daemon`. If both fail:

```bash
hostname -I
ss -ltnp | grep ':8000'
PI_IP="$(hostname -I | awk '{print $1}')"
curl -fsS -o /dev/null -w 'LAN address: %{http_code}\n' \
  "http://$PI_IP:8000/"
```

The listener must show `0.0.0.0:8000` and the LAN-address request must return
`200`. The phone must be on the same trusted Wi-Fi, without guest-network
client isolation or a VPN that blocks local traffic. Verify the 360-430 CSS
pixel portrait layout has no horizontal scrolling and all controls remain at
least 48x48 CSS pixels.

#### 3A.8 Performance and audio checks

```bash
free -m
vcgencmd measure_temp
vcgencmd get_throttled
top -o %CPU
pw-top
```

Confirm comfortable memory headroom, `get_throttled=0x0`, and no audio xruns
while artwork changes and controls are used. If Chromium is sluggish, reduce
images or transitions before adding dependencies or visual effects.

#### Phase 3A exit criteria

- [ ] Pi boots to the UI with no keyboard or login prompt.
- [ ] Now Playing updates live for Spotify and AirPlay.
- [ ] Capability-gated transport, seek, and volume controls behave correctly.
- [ ] Spotify and AirPlay artwork render, with a safe fallback when unavailable.
- [ ] The phone URL works at 360-430 CSS pixels without horizontal scrolling.
- [ ] Idle dimming works and the first interaction only wakes the display.
- [ ] Memory stays comfortably below the 1 GB limit during use, with Soloist,
      PipeWire, `shairport-sync`, the backend, and Chromium all running.
- [ ] Audio does not crackle while artwork changes or controls are used.
- [ ] The "Spotify unavailable" banner appears when you stop the Soloist service and clears when it returns.

### Phase 3B: Spotify browse, search, and collection drill-down (implemented)

> **STATUS:** The backend browse, search, play, and queue contracts and the
> static Preact views are implemented and tested. The deployed UI uses a
> physical keyboard for search entry, while album and playlist cards open a
> bounded track-list view. The custom kiosk keyboard remains deferred and is
> listed in Appendix B.

**Goal:** A listener can browse recent Spotify playback, saved albums, and
playlists; search tracks, albums, and playlists; open a playlist or album to
inspect bounded track pages; start a selected collection position; queue a
track; and enter search text with a physical keyboard or a phone's native
keyboard.

#### 3B.1 Use the existing bounded backend contract

Phase 3B consumes the existing same-origin endpoints; it must not call the
Spotify Web API directly or expose the token cache to the browser.

| Action          | Backend contract                                             | UI behavior                                                  |
| :-------------- | :----------------------------------------------------------- | :----------------------------------------------------------- | ----------------------------------------------------------------- |
| Recent playback | `GET /api/spotify/recent`                                    | Render up to 30 normalized track cards                       |
| Playlists       | `GET /api/spotify/playlists`                                 | Render up to 50 normalized playlist cards                    |
| Saved albums    | `GET /api/spotify/albums`                                    | Render up to 50 normalized album cards                       |
| Search          | `GET /api/spotify/search?q=...`                              | Group up to 10 tracks, albums, and playlists per result type |
| Collection page | `GET /api/spotify/collections/{kind}/{id}?offset=N`          | Return one bounded page of up to 25 normalized entries       |
| Direct play     | `POST /api/spotify/play` with `{"uri":"spotify:..."}`        | Accept track, album, or playlist URIs                        |
| Contextual play | `POST /api/spotify/play` with `{"uri":"spotify:album         | playlist:...","offset":N}`                                   | Start the containing collection at the selected playable position |
| Queue track     | `POST /api/spotify/queue` with `{"uri":"spotify:track:..."}` | Offer only for track results                                 |

The backend already bounds and caches these calls: recent playback for two
minutes, playlists/albums for five minutes, and normalized search queries for
ten minutes in a 256-entry TTL/LRU cache. Collection metadata is cached for
five minutes and collection pages for one minute. The UI must fetch on entry,
Load more, Retry, or an explicit refresh, not add continuous polling or fetch
an entire collection eagerly.

Normalized browse items contain `kind`, `uri`, `name`, `subtitle`, and
`image`. Backend normalization rewrites approved Spotify image URLs through
the existing same-origin `/art/spotify?url=...` proxy before returning them.
Never place arbitrary remote image URLs directly in `<img>` elements.

Collection pages contain a collection header and ordered entries with
`ordinal`, `uri`, `name`, `artist`, `duration_ms`, and `available`. Region-
restricted, local, missing, and otherwise unplayable entries remain visible as
disabled **Unavailable** rows so later entries retain their original
positions. Playlist and album requests use the authenticated account market.
Soloist's local WebSocket API does not accept a native context offset, so the
Spotify adapter loads the collection with the supported URI command and
advances through ordered playable entries. The UI therefore excludes
unavailable preceding rows when calculating the number of skips; this keeps a
selected row aligned even when regional restrictions are present.

#### 3B.2 Add browse and search views without weakening Now Playing

Extend the existing Preact page rather than creating a second frontend or
runtime application:

- Add large, persistent navigation between **Now Playing**, **Home**,
  **Library**, and **Search**. Now Playing remains the default route.
- Home shows recently played items and playlists with explicit loading, empty,
  and safe unavailable states.
- Library provides Playlists and Albums tabs. Album and playlist cards have
  separate Play and Open actions. Open retains the originating browse state,
  then shows the collection header, artwork fallback, text-only track rows,
  disabled unavailable rows, bounded Load more, and inline Retry.
- Search groups tracks, albums, and playlists. Selecting a result exposes a
  clear Play action; album and playlist results also expose Open, while track
  results may expose Queue.
- Back from a collection restores the originating Home, Library, or Search
  view, including its loaded data, tab/query, and scroll position. The
  drill-down page is discarded so reopening requests the first page again.
- Selecting a playable drill-down row starts its containing playlist or album
  at that row. A failed play keeps the loaded list visible for another
  attempt; no Queue action is added to drill-down rows.
- Keep the existing WebSocket, health polling, reconnect overlay, and
  capability-gated Now Playing state alive while another view is open.
- A `409`, `422`, `503`, or network failure remains non-fatal. Show concise
  unavailable/try-again copy, never raw upstream responses or credentials.
- Do not infer transport capability from a browse item's Spotify identity.
  Browse actions are Spotify-specific content operations; Now Playing
  transport remains authorized exclusively by the live `can.*` map.

Keep card counts and DOM size bounded. Use lazy images and inexpensive
opacity/transform transitions; use the mandated esbuild production bundle and
minification step, but do not add a runtime CDN or another browser framework.

#### 3B.3 Preserve test-first and mocked-I/O boundaries

The implemented slice was delivered test-first. Backend unit and contract
tests, Node client-core tests, and Playwright browser tests mock all Spotify,
Soloist, health, WebSocket, and artwork traffic. No automated test contacts
Spotify, the Pi, or an external artwork host. Run the gates from the
development machine or CI:

```bash
cd backend
make check
cd web
npm ci
npm run check
```

The current recorded results are 73 backend tests, 19 Node tests, and 14
mocked Playwright scenarios, with Ruff, ESLint, and Prettier checks passing.
The tests cover bounded collection pages, unavailable and region-restricted
entries, playable-position offsets, all collection states, scoped Retry,
direct/contextual play, track queue confirmation, navigation, same-origin
artwork fallback, accessible 48px controls, and the 800x480/phone layouts.

#### 3B.4 Validate Phase 3B on the Pi

Check endpoint status without printing private library contents:

```bash
BASE=http://127.0.0.1:8000
curl -fsS -o /dev/null -w 'recent: %{http_code}\n' \
  "$BASE/api/spotify/recent"
curl -fsS -o /dev/null -w 'playlists: %{http_code}\n' \
  "$BASE/api/spotify/playlists"
curl -fsS -o /dev/null -w 'albums: %{http_code}\n' \
  "$BASE/api/spotify/albums"
curl -fsS -G -o /dev/null -w 'search: %{http_code}\n' \
  --data-urlencode 'q=test' "$BASE/api/spotify/search"
```

Then validate by touch:

- Navigate among all four views without stopping playback or losing live state.
- Play one playlist, one album, and one track; queue one track.
- Open one playlist and one album. Confirm the title, one collection artwork
  fallback or image, text-only rows, disabled region-unavailable rows, and no
  row-level Queue actions.
- Select a playable row after an unavailable row and confirm playback starts
  at the selected row rather than the following track. Load another page,
  exercise later-page Retry, then use Back and confirm the originating view
  and query/tab return intact.
- Confirm the first interaction from the dim view only wakes the display.
- Enter, edit, clear, and submit a query with a physical keyboard. Confirm a
  phone uses its native keyboard and has no horizontal scrolling.
- Repeat `free -m`, `top -o %CPU`, and `pw-top` while scrolling result cards and
  loading artwork.

#### Phase 3B exit criteria

The automated implementation and mocked test criteria below are complete. The
Pi-specific memory, audio, and touch checks remain unchecked until they are
performed on the target appliance.

- [ ] Home, Library, and Search have loading, empty, success, and safe failure
      states.
- [ ] Playlist, album, and track selections invoke the intended validated play
      command; collection rows start at the selected playable position.
- [ ] Playlist and album cards provide Open actions with bounded track pages,
      unavailable-row handling, artwork fallback, Load more, Retry, and Back
      restoration.
- [ ] Queue is available for tracks only and invokes the validated queue command.
- [ ] Physical-keyboard search works, and phone search uses the native keyboard
      without layout overflow.
- [ ] Browse artwork remains same-origin through the bounded proxy.
- [ ] Now Playing state, reconnect, health, idle, and capability rules remain
      intact.
- [ ] Pi memory/CPU remain acceptable and `pw-top` shows no audio xruns.

---

### Phase 3C: Local library browse and playback (implemented)

**Goal:** A listener can browse and search the configured Subsonic-compatible
network media server, open Local artist/album/playlist collections, and start
the selected track or collection position through the existing loopback MPD
service.

The Local UI uses the same-origin `/api/local/*` endpoints. It must not expose
the media-server URL, credentials, or raw stream URLs to the browser. The
backend validates opaque catalog identities, retrieves stream URLs itself, and
replaces the MPD queue only after a valid selection.

Validate by touch:

- Open **Local** and confirm artists, newest albums, and playlists load.
- Open one artist, then an album; open one playlist; and use Local search.
- Start a track directly and start a track from an album or playlist. Confirm
  the selected position plays, Now Playing identifies the Local source, and
  the artwork fallback works when cover art is unavailable.
- Stop MPD and confirm Local actions present a safe unavailable state. Restart
  it with `systemctl --user restart mpd`, wait for `/api/health` to report MPD
  available, and repeat playback without reloading the page.
- Confirm Spotify and AirPlay source switching still leaves only the newly
  active source playing.

#### Phase 3C exit criteria

- [ ] Local artists, albums, playlists, collections, and search are usable.
- [ ] Direct and contextual Local playback queue only validated media-server
      streams in MPD and update Now Playing.
- [ ] Local library failure and MPD recovery are non-fatal to the rest of the
      UI and do not expose media-server credentials or stream URLs.
- [ ] Local playback passes the same memory, source-arbitration, and audio-xrun
      checks as Spotify and AirPlay.

---

## Phase 4: Polish and reliability

**Goal:** A device you can plug in and forget. It restarts services on failure, protects the SD card, stays secure on your LAN, and passes a written acceptance test.

### 4.1 Service resilience

- Every service has `Restart=always`. Soloist, `shairport-sync`, MPD, and the
  backend are user services from Phases 1 and 2; confirm with
  `systemctl --user cat <service>`.
- Test failure handling: `systemctl --user kill -s KILL countertop`, then
  confirm it restarts. Repeat for `soloist`, `shairport-sync`, and `mpd`.
- Confirm user services start at boot with nobody logged in: `loginctl show-user $USER | grep Linger` should say `yes`.
- Confirm the kiosk recovers if Chromium exits (the `exec cage` approach ends the session; add a simple loop or switch to a systemd unit if you see this).

### 4.2 Soloist build expiry

Soloist builds stop working 90 days after their build date, so this is the one maintenance item unique to this version.

- Confirm the weekly timer is active: `systemctl --user list-timers soloist-update.timer`, and review the last run with `journalctl --user -u soloist-update`.
- Check the installed build any time with `soloist --version` and note the build timestamp. It should be recent after each update.
- If Soloist stops with exit code 10, the service will not restart on its own (by design). Run `systemctl --user start soloist-update.service` manually, then `systemctl --user status soloist`.
- The on-screen "Spotify unavailable" banner from Phase 3 is your early warning. Check `systemctl --user status soloist` when you see it.
- Keep a reminder (calendar entry every 60 days) to confirm the updater is still delivering fresh builds, and re-check the Soloist documentation page for changes to the download process.

> **VERIFY:** If Spotify stops publishing updated builds at the stable URL, or changes the process, the updater will silently keep installing an old build. This is why the periodic manual check matters.

### 4.3 Wi-Fi stability (if not using Ethernet)

```bash
sudo nano /etc/NetworkManager/conf.d/wifi-powersave-off.conf
```

Add:

```ini
[connection]
wifi.powersave = 2
```

```bash
sudo systemctl restart NetworkManager
```

> **NOTE:** Disabling Wi-Fi power saving prevents the stutter and slow wake-up that cause "device not found" moments on Connect and AirPlay.

### 4.4 Protect the SD card

1. Keep logs in RAM: set `Storage=volatile` in `/etc/systemd/journald.conf` and restart `journald`.
2. Add `noatime` to the root filesystem options in `/etc/fstab`.
3. Install `log2ram` if you still write many logs.
4. Make sure the Spotify token cache and any saved settings live in your home directory, not in a read-only area.

> **VERIFY:** A fully read-only root (`raspi-config` overlay file system) gives the best protection but would discard the Spotify token cache and settings on reboot. Only enable it after moving those to a separate writable partition. Start with the three steps above.

### 4.5 Hardware watchdog

Edit `/boot/firmware/config.txt`:

```ini
dtparam=watchdog=on
```

Edit `/etc/systemd/system.conf`:

```ini
RuntimeWatchdogSec=15
```

Reboot. If the system hangs, the watchdog restarts it automatically.

### 4.6 Security on your LAN

- **SSH:** Keys only. Set `PasswordAuthentication no` in `/etc/ssh/sshd_config` once your key works.
- The backend listens on all interfaces so phones can use it. It has no
  application authentication: restrict port 8000 to the trusted LAN subnet and
  do not port-forward it. If HTTPS or authentication is required, terminate it
  on another managed host rather than adding a reverse proxy to this appliance.
- **File permissions:** `~/.config/countertop.env`, the Spotify cache, and
  `~/.config/soloist/env` must be mode 600. Never commit them or paste the
  Soloist key or network-media-server credentials into screenshots or shared
  logs.
- Confirm the Soloist WebSocket is local only: `ss -ltnp | grep 9090` must show `127.0.0.1`, never `0.0.0.0` or a LAN address.
- Remember the Soloist key appears on the process command line; this is acceptable on a single-user appliance but do not run `ps` output into public posts.
- Keep the Pi off guest networks (AirPlay and Spotify Connect need normal LAN discovery anyway).
- Enable automatic security updates: `sudo apt install unattended-upgrades`.

### 4.7 Update and backup strategy

- Commit your code and config files (PipeWire conf, `/etc/shairport-sync.conf`, the systemd user units) to a private git repo, excluding the key and token files.
- Soloist updates come from the weekly timer, not `apt`. Update `shairport-sync` and PipeWire deliberately, and re-run the Phase 1 exit checks afterwards.
- When everything works, create and retain a dated image of the SD card.

### 4.8 Final acceptance test

|   #    | Test                              | Pass condition                                                                               |
| :----: | :-------------------------------- | :------------------------------------------------------------------------------------------- |
| **1**  | Cold boot with no keyboard        | UI appears within about 60 to 90 seconds                                                     |
| **2**  | Spotify Connect from phone        | Countertop (Soloist) is listed; audio, art, and title appear on screen within about a second |
| **3**  | Browse and play Spotify on-screen | Playlist, album, and search playback work by touch                                           |
| **4**  | Browse and play Local library     | Artists, albums, playlists, and search load; selected Local tracks play through MPD          |
| **5**  | Pandora over AirPlay from iPhone  | Audio plays; title, artist, and art appear on screen                                         |
| **6**  | Source switching                  | Starting any source while another plays leaves one source playing                            |
| **7**  | Volume                            | Phone and on-screen volume both change DAC output                                            |
| **8**  | Power cycle during playback       | Device recovers without manual steps                                                         |
| **9**  | Network drop and return           | Services reconnect within about a minute                                                     |
| **10** | Kill each service                 | Each restarts automatically                                                                  |
| **11** | Four-hour soak test               | No stutter, no memory growth, no xruns in `pw-top`, temperature stable                       |
| **12** | Soloist stopped                   | UI shows "Spotify unavailable", then recovers when Soloist returns                           |
| **13** | Soloist update run                | The updater runs cleanly and `soloist --version` shows a recent build                        |
| **14** | Local-only services               | `ss -ltnp` shows Soloist on `127.0.0.1:9090` and MPD on `127.0.0.1:6600`                     |

### Exit criteria

- [ ] All fourteen acceptance tests pass.
- [ ] Configuration is in git and the SD card is imaged.
- [ ] You have a short note of the Web API Client ID, device name, file locations, and the date of your last Soloist update.

---

## Appendix A: Troubleshooting

| Symptom                                          | Likely cause and fix                                                                                                                                                                  |
| :----------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Countertop not visible in the Spotify app**    | Phone and Pi on different networks or guest Wi-Fi. Check `systemctl --user status soloist` and `journalctl --user -u soloist`. Re-pair if needed (section 1.6).                       |
| **Soloist exits immediately with code 10**       | Build expired. Run `systemctl --user start soloist-update.service` or reinstall from the official download page (section 1.7).                                                        |
| **Soloist exits with code 1**                    | Check the log for the cause: bad arguments or key, unwritable data/cache directory, or another Soloist already using the data directory. Only run one instance.                       |
| **Soloist runs but no sound**                    | Check `wpctl status` for the default sink, `wpctl get-volume @DEFAULT_AUDIO_SINK@`, and that the user PipeWire services are running (`systemctl --user status pipewire wireplumber`). |
| **Services do not start at boot**                | Linger is not enabled. Run `sudo loginctl enable-linger $USER` and reboot.                                                                                                            |
| **`systemctl --user` cannot connect to the bus** | Log out and SSH in again, or set `XDG_RUNTIME_DIR=/run/user/$(id -u)` for the session.                                                                                                |
| **Pi missing from the AirPlay list**             | `systemctl status avahi-daemon` and `systemctl --user status shairport-sync`; same network/VLAN as the iPhone; no client isolation on the router.                                     |
| **`shairport-sync` cannot open audio**           | Confirm `pipewire-alsa` is installed and `aplay -L` lists a default or pipewire device; try `output_device = "pipewire"`.                                                             |
| **Crackles or dropouts**                         | Under-voltage (`vcgencmd get_throttled`), Wi-Fi power save, weak Wi-Fi; raise PipeWire quantum values (section 1.5); watch xruns in `pw-top`.                                         |
| **Wrong sample rate or audio pitch**             | Check the PipeWire clock rate settings (`pw-metadata -n settings`) and that only the DAC is the default sink.                                                                         |
| **Spotify volume does nothing audible**          | Check how Soloist volume maps to the sink (`wpctl get-volume`) and the DAC mixer (`alsamixer -c BossDAC`); keep one of Digital/Analogue at max.                                       |
| **Local library unavailable**                    | Check `systemctl --user status mpd countertop`, then `/api/health`; confirm the media-server URL is reachable from the Pi and its account can browse and stream.                      |
| **Touch offset or inverted**                     | Verify the display overlay and rotation parameters against the OSOYOO panel documentation.                                                                                            |
| **Chromium blank or crashing**                   | Try `--disable-gpu`; check `free -m`; read `journalctl -b`; confirm the backend answers on port 8000.                                                                                 |
| **Browse calls return 401**                      | Re-run `auth_once.py` on your laptop and re-copy the cache file; confirm the redirect URI matches exactly.                                                                            |
| **Browse calls return 403**                      | Your account is not on the development-mode allowlist, or the endpoint is restricted. Check User Management in the dashboard.                                                         |
| **Browse calls return 429 / `QUOTA_EXCEEDED`**   | Shared dev-mode quota exceeded. Lengthen cache lifetimes and reduce refreshes.                                                                                                        |
| **No AirPlay metadata**                          | Build lacks metadata support (`shairport-sync -V`), or the pipe path is wrong. The pipe is owned by your user in this version.                                                        |
| **AirPlay does not stop when Spotify starts**    | Check `systemctl --user restart shairport-sync` works from your shell, and that the backend runs as a user service.                                                                   |

### Useful commands

```bash
systemctl --user status soloist shairport-sync countertop --no-pager
journalctl --user -u soloist -f
soloist ctl status; soloist ctl now; soloist ctl trace
wpctl status; pw-top
aplay -l; amixer -c BossDAC
vcgencmd measure_temp; vcgencmd get_throttled
free -m; df -h
```

---

## Appendix B: Future work

### B.1 Local library audio refinements

The Local library is a supported capability: section 1.9 provisions MPD and
the configured Subsonic-compatible network media server supplies catalog data,
artwork, and stream URLs. A direct NAS mount is neither required nor used by
this deployment.

> **CAUTION:** PipeWire tradeoff for hi-res: with PipeWire in the path, MPD playing through it is resampled to the graph clock and mixed, which is fine for CD-quality files but not bit-perfect. For true bit-perfect or higher-than-48 kHz playback, MPD needs exclusive ALSA access to the DAC, which means PipeWire must release it first (it suspends idle sinks after a short time). Plan for the backend to pause Spotify and AirPlay, wait for the sink to idle, then let MPD open the hardware device directly. This is a trade-off to evaluate before requiring bit-perfect or higher-than-48 kHz playback.

### B.2 Pandora beyond AirPlay

Pandora offers no public registration for hobbyist developers, so any richer control (stations, thumbs, station switching from the Pi) would rely on unofficial methods: a community partner-API client such as `pianobar` or `pydora`, or driving the real web player in a browser. Both are fragile and may violate Pandora terms. Treat them as optional experiments behind the same `Source` interface, and keep AirPlay as the dependable default.

### B.3 Other ideas

- Use Soloist queue events to show an "Up next" strip on the Now Playing screen.
- Soloist single-track mode (`--single-track URI`) could drive alarms or doorbell sounds from scripts.
- Hardware volume knob via a rotary encoder on free GPIO pins (check which pins the DAC HAT leaves exposed).
- A second headless Soloist endpoint on a Pi Zero 2 W elsewhere in the house; each device needs its own paired session.

### B.4 Kiosk on-screen keyboard

The deployed kiosk uses a physical keyboard for search and phones use their
native keyboard. A future touchscreen-only pass may add a custom QWERTY Preact
keyboard for the 800x480 display, including focus restoration, wake-only
behavior, and 48px accessible keys. This is deferred work, not a Phase 3
acceptance failure.

### B.5 Additional source-specific browse behavior

Phase 3 includes the Local library's artists, albums, playlists, search,
collection detail, contextual playback, and history alongside Spotify browse.
Playback transport remains capability-gated and source-agnostic. Richer
Pandora control remains optional because it would rely on fragile or
unofficial integrations.

### B.6 Routing and expanded contract shapes

The current frontend intentionally keeps root-level in-memory view state and
the existing browse/play/queue API boundaries. A router, history-backed
navigation, or a broader provider contract remains deferred until a later
feature requires durable URLs, deep links, or cross-source browsing.

---

## Appendix C: Pi Zero 2 W headless variant

This optional variant runs the same audio and backend services on a Raspberry Pi
Zero 2 W (512 MB RAM), but serves the web UI only to phones, tablets, and
computers on the trusted LAN. It does not run a display, Chromium, Cage, a
desktop environment, or any other local graphical stack.

### C.1 When to use this variant

Use this profile when the appliance is a network speaker with a remote web UI,
not a local touchscreen. It shifts rendering, JavaScript execution, image
decoding, and search keyboard handling to the remote browser. It does not
change Soloist, AirPlay, MPD, the backend API, or the UI itself.

Choose Raspberry Pi OS Lite. The Zero 2 W can run either a 64-bit image with
Soloist's ARM64 build or a 32-bit image with its ARM32 build. Start with the
image best supported by the current operating-system release; choose 32-bit
Lite only if measurements show that its smaller footprint is necessary.

### C.2 Provisioning differences

Follow Phases 0 through 2, with these substitutions:

- Select Raspberry Pi Zero 2 W and Raspberry Pi OS Lite in Raspberry Pi Imager.
  Enable SSH and configure Wi-Fi, locale, and a strong account password.
- Configure the DAC or USB audio device as appropriate. Do not add the DSI
  display or touchscreen overlay lines unless that hardware is independently
  required for another purpose.
- Do not install `cage`, `chromium`, `chromium-browser`, `x11-apps`, display
  fonts, touchscreen diagnostics, or the tty1 autologin and `.bash_profile`
  kiosk block from Phase 3A.
- Build and verify `backend/web/dist/` on a development machine or CI runner.
  Deploy only the generated production assets to the Pi; do not install Node.js,
  Playwright, `node_modules`, or frontend source tooling there.
- Set `COUNTERTOP_PRODUCTION_ASSETS=true` in the protected runtime environment
  file. The existing `countertop` user service already listens on port 8000 for
  the trusted LAN.

### C.3 Remote web UI

From a browser on the same trusted LAN, open:

```text
http://countertop.local:8000/
http://<Pi-IP-address>:8000/
```

The UI uses same-origin API requests and derives its WebSocket address from the
page host, so no CORS configuration or separate frontend server is needed.
Verify that port 8000 is listening on `0.0.0.0` and that the remote device is
not on a guest network, isolated VLAN, or VPN that blocks local clients:

```bash
hostname -I
ss -ltnp | grep ':8000'
PI_IP="$(hostname -I | awk '{print $1}')"
curl -fsS -o /dev/null -w 'LAN address: %{http_code}\n' \
  "http://$PI_IP:8000/"
```

The application has no user authentication. Restrict port 8000 to the trusted
LAN subnet, do not port-forward it, and keep Soloist on `127.0.0.1:9090`. If
HTTPS, authentication, or remote access outside the LAN is needed, provide it
from another managed host rather than adding a reverse proxy to this 512 MB
audio appliance.

### C.4 Resource gate

Remote browsers do not use Pi memory for UI rendering, but the Zero 2 W must
still sustain Soloist, PipeWire, `shairport-sync`, the Python backend, and
optional MPD. During Spotify playback, AirPlay playback, source changes,
artwork changes, and remote browse/search, run:

```bash
free -m
zramctl || true
vcgencmd measure_temp
vcgencmd get_throttled
top -o %CPU
pw-top
```

Accept the variant only with no OOM kills, no sustained swap activity,
`get_throttled=0x0`, and no PipeWire xruns. Optional zram may absorb a brief
allocation spike, but disk-backed swap is not a normal operating mode for an
audio appliance. Keep logs volatile or rate-limited and use a quality SD card.

---

## Appendix D: Backend and touch-UI updates

The update procedures below apply only after section 2.6 has created and
enabled `countertop.service` on the Pi. Do not run their `systemctl` or
directory-swap commands on the development machine. For an initial deployment,
continue through sections 2.3, 2.6, and Phase 3A; then complete the implemented
Phase 3B browse/search/drill-down validation. The deferred Phase 3 items are
listed in Appendix B and are not required for this deployment.

The production touch UI is the generated asset set under `backend/web/dist/`,
not the raw modules under `backend/web/`. Esbuild bundles Preact, application
JavaScript, and CSS on the development machine. The Pi must not install Node.js,
run `npm`, receive `node_modules/`, or serve the development module graph. Do
not copy files to the obsolete top-level `~/countertop/web/`.

Before the first production-asset deployment, use an editor on the Pi to add
`COUNTERTOP_PRODUCTION_ASSETS=true` to the existing protected
`~/.config/countertop.env` file, then preserve its permissions without printing
its contents:

```bash
chmod 600 ~/.config/countertop.env
```

### D.1 Build, verify, and stage the release

Run every automated gate from a clean repository on the build host. It requires
Python 3.11 or newer with `venv`, Node.js 20 or newer, npm, and the system
libraries required by Playwright Chromium. The commands create or refresh the
repository-local Python environment and install both backend and frontend
development dependencies; they do not assume `.venv/` already exists. The
build host must have a complete checkout of the release revision, including
`backend/tests/` and `backend/web/tests/`. A runtime-only rsync payload prepared
for the Pi, or a sparse checkout that omits tests, is not a valid build source.
The shared release gate performs a deterministic build, enforces the checked-in
raw/gzip limits, and runs the existing mocked browser journey against the
generated assets:

```bash
if test -n "$(git status --porcelain)"; then
  echo "Commit or stash local changes before preparing a release"
elif ! test -f backend/tests/conftest.py ||
  ! test -f backend/web/tests/build-production.test.js ||
  ! test -f backend/web/tests/now-playing.spec.js; then
  echo "A complete source checkout with backend and frontend tests is required"
else
  (
    cd backend &&
      python3 -m venv .venv &&
      .venv/bin/python -m pip install -e ".[dev]" &&
      PATH="$PWD/.venv/bin:$PATH" make check
  ) &&
    (
      cd backend/web &&
        npm ci &&
        npx playwright install chromium &&
        npm run check &&
        npm run verify:release
    )
fi
```

This development-machine block deliberately uses conditional execution instead
of `set -e`. A failed check stops the remaining gates but does not close the
interactive terminal.

The release gate reports the current checked-in approved production limits.
They are release policy and may change only through an explicit reviewed source
change; use the values reported by `npm run verify:release` rather than copying
them into this guide. The generated directory must contain exactly `index.html`,
`app.js`, `app.css`, and `manifest.json`, with no source maps.

Because `backend/web/dist/` is generated and Git-ignored, stage it separately
for either update method. Run this from the repository root on the development
machine, replacing the SSH account if needed:

```bash
set -e
release_revision=$(git rev-parse HEAD)
ssh shawn-smith@countertop.local \
  'test ! -e "$HOME/countertop-web-dist.next" &&
   test ! -e "$HOME/countertop-web-dist.next.revision" &&
   mkdir "$HOME/countertop-web-dist.next"'
rsync -a --delete backend/web/dist/ \
  shawn-smith@countertop.local:countertop-web-dist.next/
printf '%s\n' "$release_revision" |
  ssh shawn-smith@countertop.local \
    'cat > "$HOME/countertop-web-dist.next.revision"'
```

Do not overwrite a previously staged `next` directory. Its presence indicates
an unfinished deployment that must be investigated or rolled back first.

### D.2 Git-based update

Run the following in one shell on the Pi. Leave the running service online
while the new revision and Python dependencies are prepared. The revision
check prevents installing a generated asset set built from different source.
`pip install -e .` remains required for frontend-focused releases because the
deployed revision also declares backend runtime dependencies.

```bash
set -e
cd ~/countertop
if test -n "$(git status --porcelain)"; then
  echo "Commit or stash local changes before deploying"
  exit 1
fi
previous_revision=$(git rev-parse HEAD)
git pull --ff-only
test "$(cat "$HOME/countertop-web-dist.next.revision")" = \
  "$(git rev-parse HEAD)"
cd backend
. .venv/bin/activate
python -m pip install -e .

asset_backup=""
if test -d web/dist; then
  asset_backup="$HOME/countertop-web-dist.previous.$(date +%Y%m%d%H%M%S)"
  mv web/dist "$asset_backup"
fi
mv "$HOME/countertop-web-dist.next" web/dist
mv "$HOME/countertop-web-dist.next.revision" \
  "$HOME/countertop-web-dist.deployed.revision"

systemctl --user restart countertop
systemctl --user is-active --quiet countertop
```

Verify the document, generated assets, health endpoint, and production-only
asset boundary:

```bash
curl -fsS -o /dev/null -w 'landing: %{http_code}\n' \
  http://127.0.0.1:8000/
curl -fsS -o /dev/null -w 'css: %{http_code}\n' \
  http://127.0.0.1:8000/assets/app.css
curl -fsS -o /dev/null -w 'javascript: %{http_code}\n' \
  http://127.0.0.1:8000/assets/app.js
curl -fsS http://127.0.0.1:8000/api/health; echo
test "$(curl -sS -o /dev/null -w '%{http_code}' \
  http://127.0.0.1:8000/assets/hooks/use-playback-connection.js)" = 404
test "$(curl -sS -o /dev/null -w '%{http_code}' \
  http://127.0.0.1:8000/node_modules/preact/dist/preact.module.js)" = 404
```

The three status lines must report `200`. A running page automatically
reconnects its WebSocket after a backend-only restart. Reload Chromium or
reboot the Pi after every frontend deployment so the kiosk does not continue
running previously loaded JavaScript and CSS. Then verify the phone remote at
`http://countertop.local:8000/` or `http://<Pi-IP-address>:8000/`.

If any command before `systemctl --user restart countertop` fails, do not restart
the service: it continues running the previously loaded code. If the final
health or asset-boundary check fails, roll back in the same shell to the saved
revision and generated asset set, reinstall, and restart:

```bash
set -e
systemctl --user stop countertop
cd ~/countertop
git reset --hard "$previous_revision"
cd backend
failed_assets="$HOME/countertop-web-dist.failed.$(date +%Y%m%d%H%M%S)"
mv web/dist "$failed_assets"
if test -n "$asset_backup"; then
  mv "$asset_backup" web/dist
fi
. .venv/bin/activate
python -m pip install -e .
systemctl --user restart countertop
systemctl --user is-active --quiet countertop
```

After rollback, repeat the HTTP checks and reload Chromium.

### D.3 Rsync-based update

For an `rsync`-based production update, transfer the runtime-only payload to a
staging directory, verify it installs, then replace the live source only
during the short service restart. The generated assets were staged separately
in D.1; manual Preact vendor files no longer exist. Run the source transfer
from the repository root on the development machine:

```bash
ssh shawn-smith@countertop.local 'test ! -e ~/countertop/backend.next && mkdir -p ~/countertop/backend.next'
rsync -a \
  --exclude '.venv/' \
  --exclude 'dist/' \
  --exclude 'web/node_modules/' \
  --exclude 'tests/' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude '.spotify-cache' \
  backend/ shawn-smith@countertop.local:~/countertop/backend.next/
```

Then run the following on the Pi. The temporary verification environment is
outside the staged source directory so moving that directory does not invalidate
it. `set -e` prevents a missing or stopped service from allowing the directory
swap to continue:

```bash
set -e
test -f "$HOME/countertop-web-dist.next/manifest.json"
mv "$HOME/countertop-web-dist.next" \
  "$HOME/countertop/backend.next/web/dist"
mv "$HOME/countertop-web-dist.next.revision" \
  "$HOME/countertop-web-dist.deployed.revision"

python3 -m venv ~/countertop/.deployment-verify-venv
. ~/countertop/.deployment-verify-venv/bin/activate
python -m pip install -e "$HOME/countertop/backend.next"
deactivate

systemctl --user stop countertop
backup="$HOME/countertop/backend.previous.$(date +%Y%m%d%H%M%S)"
mv ~/countertop/backend "$backup"
mv ~/countertop/backend.next ~/countertop/backend
cd ~/countertop/backend
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -e .
systemctl --user start countertop
systemctl --user is-active --quiet countertop
```

Run the same landing, asset, and health requests shown in the Git procedure.
Both raw-source requests must return `404`. Reload Chromium or reboot, then
complete the Phase 3A touchscreen, phone, artwork, volume, reconnect, memory,
CPU, and `pw-top` checks. Repeat the implemented Phase 3B browse,
physical-keyboard search, play, and queue validation after every related
update. Do not validate the deferred custom kiosk keyboard or track-list
drill-down until a later feature adds them.

If the final start fails, run this in the same shell to restore the known-good
directory, then reinstall and start it:

```bash
set -e
systemctl --user stop countertop
failed="$HOME/countertop/backend.failed.$(date +%Y%m%d%H%M%S)"
mv ~/countertop/backend "$failed"
mv "$backup" ~/countertop/backend
cd ~/countertop/backend
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -e .
systemctl --user start countertop
systemctl --user is-active --quiet countertop
```

Keep the runtime environment file and Spotify token cache on the Pi; neither
belongs in a source deployment.

---

## Appendix E: Basic operations and diagnostics

Run the user-service commands as the appliance account that owns the
configuration files. `systemctl --user` does not control system services, and
it will fail if the shell is attached to the wrong user session. If it cannot
connect to the user bus, reconnect over SSH or set:

```bash
export XDG_RUNTIME_DIR="/run/user/$(id -u)"
```

### E.1 Service status

The application services are user services:

```bash
systemctl --user status pipewire pipewire-pulse wireplumber --no-pager
systemctl --user status soloist shairport-sync countertop --no-pager
systemctl --user list-units --type=service --state=failed
```

The updater is a user timer and a oneshot service:

```bash
systemctl --user status soloist-update.timer --no-pager
systemctl --user list-timers --all
```

Avahi and tty1 are system services:

```bash
sudo systemctl status avahi-daemon --no-pager
sudo systemctl status getty@tty1 --no-pager --full
```

### E.2 Stop, start, and restart

Restart one user service without changing its boot enablement:

```bash
systemctl --user restart soloist
systemctl --user restart shairport-sync
systemctl --user restart countertop
```

Stop or start one service explicitly:

```bash
systemctl --user stop countertop
systemctl --user start countertop
systemctl --user is-active --quiet countertop
```

For a full audio/application restart, use this order so dependent processes do
not race the audio graph:

```bash
systemctl --user stop countertop
systemctl --user stop soloist shairport-sync
systemctl --user restart pipewire pipewire-pulse wireplumber
systemctl --user start soloist shairport-sync
systemctl --user start countertop
```

To restart the LAN discovery service:

```bash
sudo systemctl restart avahi-daemon
```

After editing a user unit file, reload the user manager before restarting it:

```bash
systemctl --user daemon-reload
systemctl --user restart countertop
```

Enable services to start with the user manager, or disable them without
deleting their unit files:

```bash
systemctl --user enable --now soloist shairport-sync countertop
systemctl --user disable --now soloist-update.timer
```

Do not use `systemctl --user stop` for the kiosk itself. Chromium is launched
from the tty1 login shell through Cage. To stop the current kiosk session from
SSH, terminate Chromium and let tty1 autologin relaunch it:

```bash
pkill -TERM -u "$USER" -x chromium || true
pkill -TERM -u "$USER" -x chromium-browser || true
```

If the kiosk does not relaunch, inspect `getty@tty1` and reboot after fixing
the autologin block:

```bash
sudo systemctl restart getty@tty1
```

### E.3 Logs

Show the last 100 lines for one service:

```bash
journalctl --user -u countertop -n 100 --no-pager
journalctl --user -u soloist -n 100 --no-pager
journalctl --user -u shairport-sync -n 100 --no-pager
```

Follow one service live while reproducing a problem:

```bash
journalctl --user -u countertop -f
```

Follow the complete application stack:

```bash
journalctl --user -u pipewire -u pipewire-pulse -u wireplumber \
  -u soloist -u shairport-sync -u countertop -f
```

Show warnings and errors from the current boot:

```bash
journalctl --user -b -p warning..alert --no-pager
journalctl -b -p warning..alert --no-pager
```

Do not paste logs containing environment-file paths, credentials, tokens, or
upstream response bodies into an issue or chat. The service logs should contain
safe status and error summaries only.

### E.4 Health and connectivity

Run these checks on the Pi:

```bash
curl -fsS http://127.0.0.1:8000/api/health; echo
curl -fsS -o /dev/null -w 'landing: %{http_code}\n' \
  http://127.0.0.1:8000/
curl -fsS -o /dev/null -w 'assets: %{http_code}\n' \
  http://127.0.0.1:8000/assets/app.js
ss -ltnp | grep -E ':8000|:9090' || true
```

Port 8000 should be reachable on the trusted LAN; Soloist port 9090 must
remain loopback-only. From a phone or laptop on the same trusted network:

```text
http://countertop.local:8000/
http://<Pi-IP-address>:8000/
```

Use `http://` and include `:8000`. If the hostname fails, check:

```bash
systemctl is-active avahi-daemon
hostname -I
```

### E.5 Resource and audio diagnostics

Capture a compact health snapshot:

```bash
date
uptime
free -m
df -h
vcgencmd measure_temp
vcgencmd get_throttled
```

Inspect CPU and memory interactively:

```bash
top -o %CPU
```

Or print a one-shot process summary:

```bash
ps -eo pid,ppid,%cpu,%mem,etime,comm,args --sort=-%cpu | head -20
```

Inspect PipeWire routing and live audio pressure:

```bash
wpctl status
wpctl get-volume @DEFAULT_AUDIO_SINK@
pw-top
```

Keep the appliance under observation while loading artwork, changing volume,
and using the touchscreen. Record memory headroom, temperature, throttling, and
audio xruns during the Phase 3 acceptance pass. `pw-top` is interactive; press
`q` to exit.
