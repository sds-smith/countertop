# Countertop Streamer Build Guide (Option B: Soloist)

**Countertop Streamer**  
*Option B: Spotify Soloist edition*  
*Step-by-step build guide, Phases 0 to 4*  

Raspberry Pi 3B+ with InnoMaker PCM5122 DAC HAT and OSOYOO 7-inch DSI touchscreen. Spotify plays through the official Spotify Soloist client and is controlled over its local WebSocket API. The Spotify Web API is used only for browsing and search. Pandora arrives over AirPlay, and a Chromium kiosk provides the touch UI. NAS support is deferred but designed in.

---

## How Option B Differs from Option A

| Area | Option A (Raspotify) | Option B (this guide) |
| :--- | :--- | :--- |
| **Spotify player** | Raspotify/librespot (community, reverse-engineered) | Spotify Soloist (official Spotify client for Linux) |
| **Playback state and control** | Spotify Web API polling over the internet | Soloist local WebSocket on `127.0.0.1` (instant events) |
| **Web API developer app** | Playback control and browsing | Browsing and search only (smaller quota use) |
| **Audio stack** | ALSA with a dmix software mixer | PipeWire (Soloist requires PipeWire or PulseAudio) |
| **Service model** | System services | User services with linger (PipeWire is per-user) |
| **Maintenance** | Occasional `apt` updates | Soloist builds expire after 90 days, so an auto-update timer is required |
| **Biggest risk** | Unofficial player; API polling and quota | Build expiry; PipeWire and Chromium sharing 1 GB RAM |

---

## Hardware and Prerequisites

| Item | Detail |
| :--- | :--- |
| **Computer** | Raspberry Pi 3B+ (1 GB RAM, 2.4/5 GHz Wi-Fi, Ethernet over USB 2) |
| **DAC** | InnoMaker HiFi DAC HAT, PCM5122, uses the `allo-boss-dac-pcm512x-audio` overlay |
| **Display** | OSOYOO 7-inch DSI capacitive touchscreen, 800x480 |
| **Storage** | New microSD card, 16 GB or larger, A1/A2 rated (keep the moode card as your rollback) |
| **Power** | Quality 5V/3A supply (Pi + DAC + display) |
| **Accounts** | Spotify Premium (required for both the Soloist key and the Web API app owner); free Pandora account on your iPhone |
| **Your computer** | Raspberry Pi Imager, an SSH client, and a text editor |

---

## The Build at a Glance

| Source | How it plays | How it is controlled |
| :--- | :--- | :--- |
| **Spotify** | Soloist as a Spotify Connect device, audio through PipeWire | Soloist WebSocket for playback; Web API for browse and search |
| **Pandora** | iPhone casts over AirPlay to `shairport-sync`, audio through PipeWire | Pandora app on the phone; track info on the touchscreen |
| **NAS/local (deferred)** | MPD over SMB/NFS | Same source interface, added later |

---

## Time Estimates

| Phase | Scope | Effort |
| :---: | :--- | :--- |
| **0** | Baseline, backup, Spotify keys | 1 hour |
| **1** | Headless audio: DAC, PipeWire, Soloist, shairport-sync, auto-update | 2 evenings |
| **2** | Python backend and source adapters | 2 to 3 evenings |
| **3** | Chromium kiosk touch UI | 3 to 4 evenings |
| **4** | Reliability, security, acceptance tests | 1 to 2 evenings |

---

## Conventions

`<user>` means the username you create when flashing. `countertop` is the hostname used throughout.

* **VERIFY** boxes flag details I could not confirm for your exact hardware or current software versions. Check them against the commands shown before relying on them.
* **CAUTION** boxes flag steps that can lose data, expose secrets, or cause loud audio.
* Commands run on the Pi over SSH unless stated otherwise.

> **Note:** Spotify Soloist is new. This guide follows its official documentation at `developer.spotify.com/documentation/soloist`; re-check that page if behaviour differs from what is written here.

### Contents
1. **Phase 0:** Baseline, backup, and Spotify keys
2. **Phase 1:** Headless audio foundation (PipeWire, Soloist, AirPlay)
3. **Phase 2:** Backend and source adapters
4. **Phase 3:** Chromium kiosk touch UI
5. **Phase 4:** Polish and reliability
6. **Appendix A:** Troubleshooting
7. **Appendix B:** Future work
8. **Appendix C:** Reverting to Option A

---

## Phase 0: Baseline, backup, and Spotify keys

Your rig currently runs moode, so the hardware is already proven. Before replacing the OS, capture everything that works today. This also gives you the exact display and DAC overlay lines, which I could not confirm for the OSOYOO panel.

### 0.1 Capture the working configuration from moode
1. SSH into the moode system.
2. Find the boot config (newer images use `/boot/firmware/config.txt`, older use `/boot/config.txt`) and save diagnostics:
   ```bash
   mkdir -p ~/moode-backup && cd ~/moode-backup
   ls /boot/firmware/config.txt /boot/config.txt 2>/dev/null
   cat /boot/firmware/config.txt > config.txt 2>/dev/null || cat /boot/config.txt > config.txt
   cat /etc/os-release > os-release.txt
   aplay -l > aplay-l.txt
   aplay -L > aplay-L.txt
   amixer -c BossDAC scontrols > mixer-controls.txt 2>&1
   dmesg | grep -iE 'dsi panel|touch|goodix|ft5|edt' > dmesg-display.txt
   libinput list-devices > touch-devices.txt 2>&1
   ip -br addr > network.txt
   uname -m > arch.txt
   ```
3. Copy the folder to your computer, then keep it somewhere safe:
   ```bash
   scp -r <user>@moode.local:~/moode-backup .
   ```
4. Open `config.txt` and highlight the lines that mention the DAC (`allo-boss...`), the display/DSI panel, touch, rotation, and `vc4-kms-v3d`. You will paste these into the new install in Phase 1.

> **NOTE:** If `amixer -c BossDAC` fails, run `aplay -l` and use the card name it shows. The vendor-documented card name is `BossDAC`, but confirm it on your unit.

### 0.2 Preserve a rollback
The simplest rollback is to leave the moode card untouched and flash Raspberry Pi OS onto a new card. If you must reuse one card, image it first:

```bash
# Linux host (replace sdX; double-check the device first with lsblk)
sudo dd if=/dev/sdX of=moode-backup.img bs=4M status=progress conv=fsync

# macOS:
# sudo dd if=/dev/rdiskN of=moode-backup.img bs=4m

# Windows: use Win32 Disk Imager to read the card to an img file
```

> **CAUTION:** Triple-check the device name before running `dd`. Reading from the wrong device is harmless; writing to it destroys data.

### 0.3 Record network details
* Wired Ethernet is more reliable than Wi-Fi for streaming. If you can run a cable to the Pi, do. AirPlay and Spotify Connect both rely on local-network discovery (mDNS/Bonjour). Both fail on guest networks or isolated VLANs. Soloist documentation also requires the Spotify app and the Pi to be on the same local network.
* Optional: reserve a fixed IP for the Pi in your router so the touchscreen and phone remote always find it.

### 0.4 Create the two Spotify credentials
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

### 0.5 Check your architecture and gather materials
* After flashing in Phase 1, `uname -m` returns `aarch64` (64-bit OS, uses the arm64 Soloist build) or `armv7l` (32-bit OS, uses the arm32 build). Both are supported.
* New microSD card, 5 V/3 A power supply, optional Ethernet cable.

### Exit criteria
* [ ] `moode` config, audio listings, and display diagnostics saved off the Pi.
* [ ] A rollback card or image exists.
* [ ] Soloist API key stored in a password manager.
* [ ] Web API app created with Client ID noted and your account on the allowlist.

---

## Phase 1: Headless audio foundation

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
* Find `dtparam=audio=on` and change it to `dtparam=audio=off` (disables the 3.5 mm jack and onboard audio).
* Add the DAC overlay below.
* If `dtoverlay=vc4-kms-v3d` is present, add `,noaudio` so HDMI audio does not appear as a second output.
* Add the display and touch lines you copied from moode in Phase 0.

```ini
dtparam=audio=off
dtoverlay=allo-boss-dac-pcm512x-audio
dtoverlay=vc4-kms-v3d,noaudio
# Display / touch: paste the working lines from your moode config.txt here.
# For similar 800x480 DSI panels these are usually of the form below (unconfirmed for OSOYOO):
# dtoverlay=vc4-kms-dsi-7inch
# Flip the picture/touch if upside down: dtoverlay=vc4-kms-dsi-7inch,invx,invy
```

> **VERIFY:** The vendor manual specifies the Allo Boss overlay for this DAC because the board acts as its own $\text{I}^2\text{S}$ clock master. Do not substitute a HiFiBerry or IQaudIO overlay. For the display, treat moode as the source of truth.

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
* Expect a card named `BossDAC` in `aplay -l`.
* Note the mixer control names (likely Digital and/or Analogue).
* Start with the amplifier or headphones at low volume, then raise it.

> **CAUTION:** Turn amplifier volume down before running `speaker-test`. Test noise can be loud.

### 1.5 Install PipeWire as a user service
Soloist plays audio through PipeWire or PulseAudio, so the sound server must run in your user session. On Raspberry Pi OS Lite it is not installed by default. "Linger" keeps your user services running at boot without anyone logging in.

```bash
sudo apt install -y pipewire pipewire-pulse pipewire-alsa wireplumber pulseaudio-utils
sudo loginctl enable-linger $USER
systemctl --user enable --now pipewire pipewire-pulse wireplumber
wpctl status
```
* `wpctl status` should list the `BossDAC` under Sinks. With onboard audio off and HDMI audio disabled it should be the only sink and therefore the default.
* If more than one sink appears, set the default: `wpctl set-default <sink-id>`.
* Test through PipeWire at low volume: `wpctl set-volume @DEFAULT_AUDIO_SINK@ 0.3` then `speaker-test -D default -c 2 -t wav -l 1`.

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

### 1.9 Both sources share the DAC through PipeWire
PipeWire mixes the Soloist and `shairport-sync` streams, so neither blocks the other and there is no "device busy" error. That also means both could play at once, so the Phase 2 backend decides which source is active and pauses the other. When you add hi-res local playback later (MPD from a NAS), see Appendix B for the exclusive-DAC tradeoff.

### 1.10 Confirm metadata from AirPlay
```bash
timeout 10 cat /tmp/shairport-sync-metadata | head -c 1500
ls -l /tmp/shairport-sync-metadata
```
* While Pandora plays over AirPlay you should see XML-like `<item>...</item>` entries with hex type and code fields and base64 data (title, artist, album, cover art).
* The pipe should be owned by your user, which lets the backend read it with no extra permissions.

### 1.11 Reboot and go/no-go check
```bash
sudo reboot
# after boot, with no one logged in:
systemctl --user status soloist shairport-sync pipewire wireplumber --no-pager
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

> **CAUTION:** This is the go/no-go point for Option B. If audio crackles constantly, or free memory is already very low before the Chromium UI is added, stop and consider Option A (Appendix C). A 1 GB Pi must also fit Chromium in Phase 3.

### Exit criteria
* [ ] `wpctl status` shows `BossDAC` as the default sink, and Soloist and AirPlay both play through it.
* [ ] Soloist survives a reboot, shows as a Spotify Connect device, and `soloist ctl status` works.
* [ ] Pandora plays via AirPlay and the metadata pipe shows title and artist.
* [ ] The weekly update timer exists and a manual run of the update script succeeds.
* [ ] With no UI yet, memory use is comfortable (aim for several hundred MB free) and xruns are rare.

---

## Phase 2: Backend and source adapters

**Goal:** One Python service that knows what is playing, from which source, and exposes it to the UI over HTTP and WebSocket. Every source (Spotify via Soloist, AirPlay, and later MPD/NAS) sits behind the same interface so the UI never cares where audio comes from.

### 2.1 Architecture

```
                       Browser UI (touchscreen + phone)
                                      |
                              HTTP + WebSocket
                                      |
                      FastAPI backend (app/main.py) [user service]
                                      |
                      +---------------+---------------+
                      | Hub: state + source arbitration|
                      +---------------+---------------+
                                      |
        +-----------------------------+-----------------------------+
        |                             |                             |
 SoloistSource                 Browse                        AirPlaySource
 ws://127.0.0.1:9090           Spotify Web API               shairport-sync metadata pipe
 (playback, state, queue)      (playlists, search only)      
        |                             |                             |
        +-----------------------------+-----------------------------+
                                      |
                                  MpdSource
                           (stub for future NAS)
                                      |
                            PipeWire -> BossDAC
```

### 2.2 Project setup
```bash
sudo apt install -y python3-venv python3-pip git
mkdir -p ~/countertop/app/sources ~/countertop/web && cd ~/countertop
python3 -m venv .venv
. .venv/bin/activate
pip install fastapi "uvicorn[standard]" spotipy websockets
pip freeze > requirements.txt
touch app/__init__.py app/sources/__init__.py
git init
```

Secrets live in `~/countertop/.env` (mode 600), kept out of git. The Soloist key stays in its own file from Phase 1 and the backend never needs it.

```bash
nano ~/countertop/.env
```

Add configuration variables:
```env
SPOTIFY_CLIENT_ID=your_web_api_client_id
SPOTIFY_REDIRECT_URI=http://127.0.0.1:8888/callback
SOLOIST_WS=ws://127.0.0.1:9090
```

```bash
chmod 600 ~/countertop/.env
echo ".env" >> .gitignore && echo ".venv/" >> .gitignore && echo ".spotify-cache" >> .gitignore
```

### 2.3 The source interface
Create `app/sources/base.py`. This is the contract that keeps NAS and any future source pluggable.

```python
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Callable, Optional

@dataclass
class NowPlaying:
    source: str = "none"
    state: str = "stopped"  # playing | paused | stopped
    title: str = ""
    artist: str = ""
    album: str = ""
    art_url: Optional[str] = None
    position_ms: int = 0    # position at the moment of this update
    duration_ms: int = 0
    volume: Optional[int] = None  # 0-100, None if unknown
    can: dict = field(default_factory=lambda: {
        "pause": False, "next": False, "prev": False, "seek": False
    })

class Source(ABC):
    name: str = "base"

    @abstractmethod
    async def start(self, publish: Callable[[NowPlaying], None]) -> None:
        """Begin monitoring; call publish() whenever state changes."""
        pass

    @abstractmethod
    async def pause(self) -> None: pass
    @abstractmethod
    async def play(self) -> None: pass
    @abstractmethod
    async def next(self) -> None: pass
    @abstractmethod
    async def prev(self) -> None: pass
    @abstractmethod
    async def seek(self, ms: int) -> None: pass
    @abstractmethod
    async def set_volume(self, pct: int) -> None: pass
```

### 2.4 Soloist source (playback and state)
Soloist exposes a local WebSocket API. On connect it sends `auth_state` and, if you are logged in, a full `playback_state`. After that it pushes granular events: `track_changed`, `playback_changed`, `volume_changed`, `position_sync`, and `queue_changed`. Commands are JSON messages of the form `{"type": "command", "command": "pause"}`. This replaces all of the polling and device-ID lookup from Option A.

Create `app/sources/soloist.py`:

```python
import asyncio, copy, json, os
import websockets
from .base import Source, NowPlaying

WS_URL = os.environ.get("SOLOIST_WS", "ws://127.0.0.1:9090")

def _name(entity):
    return ((entity or {}).get("decorations", {})
            .get("identity", {}).get("name", ""))

def _first_creator(item):
    creators = item.get("decorations", {}).get("creators") or []
    return ", ".join(_name(c.get("entity")) for c in creators if c.get("entity"))

def _album(item):
    parent = item.get("decorations", {}).get("parent", {}).get("entity")
    return _name(parent)

def _cover(item):
    covers = item.get("decorations", {}).get("visual_identity", {}).get("cover") or []
    by_size = {c.get("size"): c.get("url") for c in covers}
    return by_size.get("default") or by_size.get("large") or (covers[0]["url"] if covers else None)

class SoloistSource(Source):
    name = "spotify"

    def __init__(self):
        self.np = NowPlaying(source="spotify")
        self.publish = None
        self.ws = None
        self.logged_in = False
        self.connected = False

    async def start(self, publish):
        self.publish = publish
        asyncio.create_task(self._run())

    async def _run(self):
        while True:
            try:
                async with websockets.connect(WS_URL) as ws:
                    self.ws, self.connected = ws, True
                    async for raw in ws:
                        self._on_event(json.loads(raw))
            except Exception as e:
                print("soloist websocket:", e)
                self.ws, self.connected = None, False
                await asyncio.sleep(2)

    def _status(self, status):
        self.np.state = {
            "playing": "playing", 
            "buffering": "playing",
            "paused": "paused"
        }.get(status, "stopped")

    def _item(self, item):
        if not item: return
        n = self.np
        n.title = _name(item)
        n.artist = _first_creator(item)
        n.album = _album(item)
        n.art_url = _cover(item)
        n.duration_ms = item.get("decorations", {}).get("playback", {}).get("duration_ms", 0)

    def _pos(self, pos):
        if pos:
            # Anchor to the moment we received it. Do not trust the server
            # timestamp, because the Pi clock may differ slightly.
            self.np.position_ms = int(pos.get("position_ms", 0))

    def _on_event(self, ev):
        t, n = ev.get("type"), self.np
        if t == "auth_state":
            self.logged_in = ev.get("logged_in", False)
            return
        if t == "playback_state":
            self._status(ev.get("status"))
            self._item(ev.get("item"))
            self._pos(ev.get("position"))
            n.volume = ev.get("volume", n.volume)
            acts = ev.get("available_actions") or {}
            n.can = {
                "pause": ("pause" in acts) or ("play" in acts),
                "next": "skip_next" in acts, 
                "prev": "skip_prev" in acts,
                "seek": "seek" in acts
            }
        elif t == "track_changed":
            self._item(ev.get("item"))
        elif t == "playback_changed":
            self._status(ev.get("status"))
        elif t == "position_sync":
            self._pos(ev.get("position"))
        elif t == "volume_changed":
            n.volume = ev.get("volume")
        else:
            return
        self.publish(copy.copy(n))

    async def _cmd(self, command, **fields):
        if not self.ws:
            raise RuntimeError("Soloist is not connected")
        await self.ws.send(json.dumps({"type": "command", "command": command, **fields}))

    async def pause(self): await self._cmd("pause")
    async def play(self): await self._cmd("play")
    async def next(self): await self._cmd("skip_next")
    async def prev(self): await self._cmd("skip_prev")
    async def seek(self, ms): await self._cmd("seek", position_ms=int(ms))
    async def set_volume(self, pct): await self._cmd("set_volume", volume=int(pct))

    async def play_uri(self, uri: str):
        await self._cmd("activate")
        await self._cmd("play", uri=uri)

    async def add_to_queue(self, uri: str):
        await self._cmd("add_to_queue", uri=uri)  # track URIs only
```

> **VERIFY:** Two behaviours to confirm on your Pi: (1) whether `play` with a URI works when no Spotify app has selected Countertop yet, or whether `activate` must come first (the code sends it first to be safe); (2) the artist and album fields are present in `playback_state` items. Run `soloist ctl trace` or print the raw events to see what your build actually sends. The code reads them defensively.

> **NOTE:** `command_result` means the command was accepted, not that playback has already changed. The UI should update from the pushed events, not from the command response.

### 2.5 Spotify Web API (browse and search only)
Soloist plays what you tell it to play; it does not browse your library. The Web API development app from Phase 0 supplies playlists, saved albums, recently played, and search. Because playback no longer goes through the Web API, you only need read scopes, and you can cache aggressively to stay well inside the shared dev-mode quota.

#### Authorise once, from your computer
1. On your computer, install `spotipy` (`pip install spotipy`) and save this as `auth_once.py`:
   ```python
   import spotipy
   from spotipy.oauth2 import SpotifyPKCE
   from spotipy.cache_handler import CacheFileHandler

   SCOPES = "playlist-read-private user-library-read user-read-recently-played"

   auth = SpotifyPKCE(
       client_id="YOUR_CLIENT_ID",
       redirect_uri="http://127.0.0.1:8888/callback",
       scope=SCOPES,
       cache_handler=CacheFileHandler(cache_path=".spotify-cache")
   )
   sp = spotipy.Spotify(auth_manager=auth)
   print(sp.current_user()["display_name"])
   ```
2. Run it, approve the login in the browser, and confirm your name prints.
3. Copy the token cache to the Pi and lock it down:
   ```bash
   scp .spotify-cache <user>@countertop.local:~/countertop/.spotify-cache
   ssh <user>@countertop.local "chmod 600 ~/countertop/.spotify-cache"
   ```

#### Browse module with caching
Create `app/browse.py`:

```python
import asyncio, os, time
import spotipy
from spotipy.oauth2 import SpotifyPKCE
from spotipy.cache_handler import CacheFileHandler

SCOPES = "playlist-read-private user-library-read user-read-recently-played"

def _img(images):
    if not images: return None
    return images[1]["url"] if len(images) > 1 else images[0]["url"]

class Browse:
    def __init__(self):
        auth = SpotifyPKCE(
            client_id=os.environ["SPOTIFY_CLIENT_ID"],
            redirect_uri=os.environ["SPOTIFY_REDIRECT_URI"],
            scope=SCOPES, open_browser=False,
            cache_handler=CacheFileHandler(cache_path=".spotify-cache")
        )
        self.sp = spotipy.Spotify(auth_manager=auth)
        self._cache = {}

    async def _cached(self, key, ttl, fn):
        hit = self._cache.get(key)
        if hit and time.time() - hit[0] < ttl:
            return hit[1]
        value = await asyncio.to_thread(fn)
        self._cache[key] = (time.time(), value)
        return value

    async def playlists(self):
        def run():
            r = self.sp.current_user_playlists(limit=50)
            return [{"uri": i["uri"], "name": i["name"], "image": _img(i["images"])}
                    for i in r["items"] if i]
        return await self._cached("playlists", 300, run)

    async def albums(self):
        def run():
            r = self.sp.current_user_saved_albums(limit=50)
            return [{"uri": i["album"]["uri"], "name": i["album"]["name"],
                     "subtitle": ", ".join(a["name"] for a in i["album"]["artists"]),
                     "image": _img(i["album"]["images"])} for i in r["items"]]
        return await self._cached("albums", 300, run)

    async def recent(self):
        def run():
            r = self.sp.current_user_recently_played(limit=30)
            return [{"uri": i["track"]["uri"], "name": i["track"]["name"],
                     "subtitle": ", ".join(a["name"] for a in i["track"]["artists"]),
                     "image": _img(i["track"]["album"]["images"])} for i in r["items"]]
        return await self._cached("recent", 120, run)

    async def search(self, q: str):
        def run():
            r = self.sp.search(q=q, type="track,album,playlist", limit=10)
            out = []
            for t in r["tracks"]["items"]:
                out.append({"kind": "track", "uri": t["uri"], "name": t["name"],
                            "subtitle": ", ".join(a["name"] for a in t["artists"]),
                            "image": _img(t["album"]["images"])})
            for a in r["albums"]["items"]:
                out.append({"kind": "album", "uri": a["uri"], "name": a["name"],
                            "subtitle": ", ".join(x["name"] for x in a["artists"]),
                            "image": _img(a["images"])})
            for p in r["playlists"]["items"]:
                if p:
                    out.append({"kind": "playlist", "uri": p["uri"], "name": p["name"],
                                "image": _img(p["images"])})
            return out
        return await self._cached("search:" + q.lower(), 600, run)
```

> **VERIFY:** Spotify changes which Web API endpoints and fields are available to development-mode apps. If a call returns 403 or 404, or a field is missing, check the current Web API reference for that endpoint. Showing track lists inside an album or playlist needs one more call (`album_tracks` or `playlist_items`); add it the same way and re-check its availability. As a fallback, tapping an album or playlist can simply play it without listing tracks first.

### 2.6 AirPlay source (shairport-sync metadata)
Create `app/sources/airplay.py`. It reads the metadata pipe on a background thread and publishes now-playing updates. AirPlay metadata is a stream of items with hex-encoded type and code and base64 data.

```python
import asyncio, base64, re, threading, time
from .base import Source, NowPlaying

ITEM = re.compile(
    rb"<item><type>([0-9a-f]{8})</type><code>([0-9a-f]{8})</code>"
    rb"<length>(\d+)</length>(?:\s*<data encoding=\"base64\">(.*?)</data>)?</item>", re.S
)

def _hex(b): return bytes.fromhex(b.decode()).decode("ascii", "ignore")

class AirPlaySource(Source):
    name = "airplay"
    PIPE = "/tmp/shairport-sync-metadata"
    ART = "/tmp/countertop-airplay-art"

    def __init__(self):
        self.np = NowPlaying(source="airplay", can={
            "pause": False, "next": False, "prev": False, "seek": False
        })
        self.publish = None
        self.loop = None

    async def start(self, publish):
        self.publish, self.loop = publish, asyncio.get_running_loop()
        threading.Thread(target=self._reader, daemon=True).start()

    def _emit(self):
        self.loop.call_soon_threadsafe(self.publish, self.np)

    def _reader(self):
        buf = b""
        while True:
            try:
                with open(self.PIPE, "rb") as f:
                    while True:
                        chunk = f.read(4096)
                        if not chunk: break
                        buf += chunk
                        while True:
                            m = ITEM.search(buf)
                            if not m: break
                            buf = buf[m.end():]
                            self._handle(_hex(m.group(1)), _hex(m.group(2)),
                                         base64.b64decode(m.group(4) or b""))
            except FileNotFoundError:
                pass
            time.sleep(1)

    def _handle(self, typ, code, data):
        if typ == "core":
            if code == "minm": self.np.title = data.decode("utf-8", "ignore")
            elif code == "asar": self.np.artist = data.decode("utf-8", "ignore")
            elif code == "asal": self.np.album = data.decode("utf-8", "ignore")
            else: return
            self._emit()
        elif typ == "ssnc":
            if code == "PICT" and data:
                with open(self.ART, "wb") as f: f.write(data)
                self.np.art_url = "/art/airplay?t=%d" % int(time.time())
                self._emit()
            elif code in ("pbeg", "prsm"):
                self.np.state = "playing"; self._emit()
            elif code in ("pend", "pfls"):
                self.np.state = "stopped" if code == "pend" else "paused"
                self._emit()

    async def pause(self):
        # AirPlay has no reliable pause from the receiver side.
        # Fallback: restart the receiver user service (no sudo needed).
        proc = await asyncio.create_subprocess_exec(
            "systemctl", "--user", "restart", "shairport-sync"
        )
        await proc.wait()
```

> **VERIFY:** Compare this parser against real output from `cat /tmp/shairport-sync-metadata` on your Pi and the `shairport-sync` metadata documentation. Field codes (`minm`, `asar`, `asal`, `PICT`, `pbeg`, `pend`, `prsm`, `pfls`) are the ones I expect, but your build may differ.

> **NOTE:** Transport control from the Pi to the iPhone (play/pause/next over AirPlay remote control) is best-effort and depends on the phone app being active, so AirPlay is marked display-only. Enable buttons later if testing shows it is reliable.

### 2.7 Source arbitration
Because PipeWire lets both sources play at once, the backend enforces "last source to start wins". With Soloist pushing events, switching is nearly instant. Create `app/hub.py`:

```python
import asyncio, json
from dataclasses import asdict
from .sources.base import NowPlaying

class Hub:
    def __init__(self):
        self.sources = {}
        self.active = "none"
        self.state = NowPlaying()
        self.clients = set()

    def register(self, src):
        self.sources[src.name] = src

    async def start(self):
        for name, src in self.sources.items():
            await src.start(lambda np, n=name: asyncio.create_task(self.on_update(n, np)))

    async def on_update(self, name, np: NowPlaying):
        if np.state == "playing" and self.active not in (name, "none"):
            loser = self.sources.get(self.active)
            if loser:
                try: await loser.pause()
                except Exception as e: print("pause failed:", e)
        if np.state == "playing":
            self.active = name
        if name == self.active:
            self.state = np
            await self.broadcast()

    async def broadcast(self, extra=None):
        data = asdict(self.state)
        if extra: data.update(extra)
        msg = json.dumps({"type": "state", "data": data})
        for ws in list(self.clients):
            try: await ws.send_text(msg)
            except Exception: self.clients.discard(ws)
```

### 2.8 The FastAPI app
Create `app/main.py`. It wires the hub to HTTP and WebSocket endpoints, exposes browse and play endpoints, reports Soloist health, and serves the UI from `web/`.

```python
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from .hub import Hub
from .browse import Browse
from .sources.soloist import SoloistSource
from .sources.airplay import AirPlaySource

hub = Hub()
soloist, airplay, browse = SoloistSource(), AirPlaySource(), Browse()
hub.register(soloist); hub.register(airplay)

app = FastAPI()

class UriReq(BaseModel):
    uri: str

@app.on_event("startup")
async def startup():
    await hub.start()

@app.websocket("/ws")
async def ws(ws: WebSocket):
    await ws.accept(); hub.clients.add(ws)
    await hub.broadcast()
    try:
        while True: await ws.receive_text()
    except WebSocketDisconnect:
        hub.clients.discard(ws)

def active():
    s = hub.sources.get(hub.active)
    if not s: raise HTTPException(409, "no active source")
    return s

@app.post("/api/control/{cmd}")
async def control(cmd: str, value: int | None = None):
    s = active()
    if cmd == "play": await s.play()
    elif cmd == "pause": await s.pause()
    elif cmd == "next": await s.next()
    elif cmd == "prev": await s.prev()
    elif cmd == "seek": await s.seek(value or 0)
    elif cmd == "volume": await s.set_volume(value or 0)
    else: raise HTTPException(404)
    return {"ok": True}

@app.get("/api/health")
async def health():
    return {
        "soloist_connected": soloist.connected,
        "soloist_logged_in": soloist.logged_in,
        "active": hub.active
    }

@app.get("/api/spotify/playlists")
async def playlists(): return await browse.playlists()

@app.get("/api/spotify/albums")
async def albums(): return await browse.albums()

@app.get("/api/spotify/recent")
async def recent(): return await browse.recent()

@app.get("/api/spotify/search")
async def search(q: str): return await browse.search(q)

@app.post("/api/spotify/play")
async def spotify_play(req: UriReq):
    try: await soloist.play_uri(req.uri)
    except RuntimeError as e: raise HTTPException(503, str(e))
    return {"ok": True}

@app.post("/api/spotify/queue")
async def spotify_queue(req: UriReq):
    await soloist.add_to_queue(req.uri); return {"ok": True}

@app.get("/art/airplay")
async def airplay_art():
    return FileResponse(AirPlaySource.ART)

app.mount("/", StaticFiles(directory="web", html=True), name="web")
```

#### API Endpoints Summary

| Endpoint | Purpose |
| :--- | :--- |
| `GET /ws` | Live now-playing state pushed to every screen |
| `POST /api/control/{play\|pause\|next\|prev\|seek\|volume}` | Transport and volume for the active source |
| `GET /api/spotify/playlists, albums, recent` | Browse lists (Web API, cached) |
| `GET /api/spotify/search?q=...` | Tracks, albums, playlists |
| `POST /api/spotify/play {uri}` | Play a track, album, or playlist through Soloist |
| `POST /api/spotify/queue {uri}` | Add a track URI to the Soloist queue |
| `GET /api/health` | Soloist connection and login status (UI shows a banner if down) |
| `GET /art/airplay` | Latest AirPlay cover art |

### 2.9 Run the backend as a user service
A user service lets the backend run `systemctl --user restart shairport-sync` directly, so no sudoers rule is needed.

```bash
nano ~/.config/systemd/user/countertop.service
```

Paste the following unit definition:
```ini
[Unit]
Description=Countertop backend
After=soloist.service shairport-sync.service

[Service]
WorkingDirectory=%h/countertop
EnvironmentFile=%h/countertop/.env
ExecStart=%h/countertop/.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=3

[Install]
WantedBy=default.target
```

```bash
systemctl --user daemon-reload
systemctl --user enable --now countertop
journalctl --user -u countertop -f
```

### 2.10 Test without a UI
1. Open `http://countertop.local:8000/docs` from your phone or laptop (FastAPI generates an interactive API page).
2. Play to Countertop from the Spotify app and watch `/ws` messages update (use browser dev tools or websocat). Title, artist, art, and progress should arrive within a second.
3. Call `POST /api/control/pause` and confirm Spotify pauses.
4. Call `GET /api/spotify/playlists`, pick a URI, and `POST /api/spotify/play` with it. Confirm it plays.
5. Start Pandora over AirPlay and confirm the state switches to source `"airplay"`.
6. With AirPlay playing, start Spotify. AirPlay should stop (receiver restarts) and Spotify becomes active. Reverse it: Spotify should pause when AirPlay starts.
7. Stop the Soloist service and confirm `/api/health` reports it as disconnected, then start it again and confirm it reconnects.

> **NOTE:** To keep the door open for the NAS, add an empty `app/sources/mpd.py` now with an `MpdSource(Source)` class that raises `NotImplementedError`. Nothing else needs to change when you fill it in (see Appendix B).

### Exit criteria
* [ ] Backend starts on boot as a user service and survives restarts of Soloist and `shairport-sync`.
* [ ] Spotify state arrives by push events, with no polling, within about a second.
* [ ] Transport and volume work for Spotify; AirPlay shows track info.
* [ ] Browse, search, and play-by-URI work and results are cached.
* [ ] Starting a second source stops the first one.
* [ ] The Web API token cache survives a reboot and refreshes without login.

---

## Phase 3: Chromium kiosk touch UI

**Goal:** The $800 \times 480$ screen boots straight into your UI, with Now Playing, Spotify browsing, and a source badge. The same page, opened on a phone, works as a remote.

### 3.1 Confirm display and touch
```bash
dmesg | grep -iE 'dsi panel|touch'
sudo apt install -y libinput-tools evtest
sudo libinput list-devices
```
* The console should already show on the panel. If the picture or touch is flipped, adjust the overlay parameters (for the official-style overlay these are `invx`, `invy`) using the values that worked on moode.
* Tap the screen while running `sudo evtest` on the touch device to confirm events arrive.

### 3.2 Install a minimal kiosk stack
Raspberry Pi OS Lite has no desktop. Cage is a tiny Wayland compositor that runs one fullscreen app, which keeps memory use low on a 1 GB Pi.

```bash
sudo apt install -y --no-install-recommends cage chromium fonts-noto-core fonts-noto-color-emoji
```

> **VERIFY:** On older releases the browser package is called `chromium-browser`. Use `apt search chromium` to see which your OS provides.

### 3.3 Auto-login and auto-start
```bash
sudo raspi-config nonint do_boot_behaviour B2  # console autologin
nano ~/.bash_profile
```

Add the following logic:
```bash
if [ -z "$WAYLAND_DISPLAY" ] && [ "$(tty)" = "/dev/tty1" ]; then
  exec cage chromium \
    --kiosk --noerrdialogs --disable-infobars --no-first-run \
    --ozone-platform=wayland --password-store=basic \
    --disable-features=Translate,check-for-update-interval=31536000 \
    --user-data-dir=/home/<user>/.kiosk \
    http://localhost:8000/
fi
```

Create a temporary placeholder page so there is something to display, then reboot:
```bash
echo '<h1 style="font-family:sans-serif;color:#fff;background:#000;margin:0;padding:40px">Countertop is running</h1>' > ~/countertop/web/index.html
sudo reboot
```

The screen should show the placeholder until you build the real UI in the next sections.

> **VERIFY:** Chromium flags change between versions. If it shows a blank or white screen, try adding `--disable-gpu` to test whether GPU acceleration is the cause, and check `journalctl -b` for errors.

### 3.4 Front-end structure
Serve static files from `~/countertop/web/`. Keep the front end light: vanilla JavaScript or a small library such as Preact, vendored locally so the screen works without internet.

```
web/
├── index.html     # shell, view containers, bottom tab bar
├── app.css        # tokens, layout (800x480 first)
├── app.js         # websocket client, router, views
└── keyboard.js    # on-screen keyboard (search)
```

#### Design rules for the Pi 3B+
* $800 \times 480$ landscape first. Touch targets at least 48 px, body text at least 18 px.
* Avoid heavy effects: no backdrop blur, big shadows, or full-screen animated gradients. Use opacity and transform transitions only.
* Pre-sized images: request 300 px album art from Spotify (the second image in the list) and lazy-load grids.
* Keep the DOM small. Paginate lists to roughly 30 to 50 items and load more on scroll.
* Define colours as CSS variables and support light and dark with a `prefers-color-scheme` query.

### 3.5 Now Playing view
Connect to the backend and render state. Interpolate the progress bar locally between updates so it moves smoothly without extra traffic.

```javascript
let state = {}, lastAt = 0, ws;

function connect() {
  ws = new WebSocket("ws://" + location.host + "/ws");
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.type === "state") {
      state = m.data;
      lastAt = performance.now();
      render();
    }
  };
  ws.onclose = () => setTimeout(connect, 1500); // reconnect
}

function currentPos() {
  if (state.state !== "playing") return state.position_ms || 0;
  return Math.min(
    state.duration_ms || Infinity,
    (state.position_ms || 0) + (performance.now() - lastAt)
  );
}

async function control(cmd, value) {
  await fetch("/api/control/" + cmd + (value != null ? "?value=" + value : ""), {
    method: "POST"
  });
}

connect();
setInterval(updateProgress, 500); // updates the bar from currentPos()
```

* Show album art, title, artist, a progress bar, previous/play-pause/next, and a volume control.
* Show a source badge: "Spotify" or "Pandora via AirPlay". For AirPlay, hide transport buttons (or grey them) and show a small hint to control playback in the Pandora app.
* Thumbs up/down and station switching are not available for Pandora over AirPlay; keep that on the phone.
* Poll `GET /api/health` every 15 seconds. If Soloist is disconnected or not logged in, show a clear banner such as "Spotify unavailable" instead of a silent failure (an expired Soloist build is the most likely cause; see section 4.2).

### 3.6 Spotify library views
* **Home:** Recently played (`GET /api/spotify/recent`) and your playlists as a grid.
* **Library:** Tabs for Playlists and Albums. Tapping an item opens a track list with a Play button (calls `POST /api/spotify/play` with the Spotify URI).
* **Search:** A text field plus results grouped by tracks, albums, artists, playlists.
* Long-press or a secondary button on a track calls `POST /api/spotify/queue` to add it to the Soloist queue.
* Backend caches list responses for several minutes (Web API quota is shared and limited); UI shows a skeleton while loading.

#### On-screen keyboard
Cage does not provide a system on-screen keyboard, so build a simple one in `keyboard.js`: a QWERTY grid of large buttons that writes into the focused input, plus shift, space, backspace, and a Search key. Show it when a text field gains focus.

### 3.7 Idle behaviour and brightness
* After a configurable idle time with nothing playing, switch the page to a dim clock or art screen. The first touch should wake it without triggering a button underneath.
* Backlight control depends on the panel. Check `ls /sys/class/backlight/`; if an entry exists you can write to it for dimming, and if not, rely on the in-page dim mode.

> **VERIFY:** I could not confirm whether the OSOYOO panel exposes a backlight device. If it does not, the in-page dim screen is the supported option.

### 3.8 Performance checks
```bash
free -m                # memory headroom while the UI is running
vcgencmd measure_temp  # keep well under throttling
vcgencmd get_throttled # expect 0x0 (non-zero indicates undervoltage/throttle)
top -o %CPU            # Chromium, PipeWire, Soloist, backend share the CPU
pw-top                 # audio xruns while Chromium is busy
```

> **NOTE:** If Chromium is sluggish on the 3B+, reduce animations and image sizes first. As a last resort, keep the same backend and build the screen as a native Qt/QML or Kivy app that talks to the same WebSocket.

### Exit criteria
* [ ] Pi boots to the UI with no keyboard or login prompt.
* [ ] Now Playing updates live for Spotify and AirPlay.
* [ ] You can find and play a Spotify playlist, album, and search result entirely by touch.
* [ ] Text entry works with the on-screen keyboard.
* [ ] Idle dimming works and the first touch wakes the screen.
* [ ] Memory stays comfortably below the 1 GB limit during use, with Soloist, PipeWire, `shairport-sync`, the backend, and Chromium all running.
* [ ] Audio does not crackle when you scroll or open the keyboard (check `pw-top` for xruns).
* [ ] The "Spotify unavailable" banner appears when you stop the Soloist service and clears when it returns.

---

## Phase 4: Polish and reliability

**Goal:** A device you can plug in and forget. It restarts services on failure, protects the SD card, stays secure on your LAN, and passes a written acceptance test.

### 4.1 Service resilience
* Every service has `Restart=always`. Soloist, `shairport-sync`, and the backend are user services from Phases 1 and 2; confirm with `systemctl --user cat <service>`.
* Test failure handling: `systemctl --user kill -s KILL countertop`, then confirm it restarts. Repeat for `soloist` and `shairport-sync`.
* Confirm user services start at boot with nobody logged in: `loginctl show-user $USER | grep Linger` should say `yes`.
* Confirm the kiosk recovers if Chromium exits (the `exec cage` approach ends the session; add a simple loop or switch to a systemd unit if you see this).

### 4.2 Soloist build expiry
Soloist builds stop working 90 days after their build date, so this is the one maintenance item unique to this version.
* Confirm the weekly timer is active: `systemctl --user list-timers soloist-update.timer`, and review the last run with `journalctl --user -u soloist-update`.
* Check the installed build any time with `soloist --version` and note the build timestamp. It should be recent after each update.
* If Soloist stops with exit code 10, the service will not restart on its own (by design). Run `systemctl --user start soloist-update.service` manually, then `systemctl --user status soloist`.
* The on-screen "Spotify unavailable" banner from Phase 3 is your early warning. Check `systemctl --user status soloist` when you see it.
* Keep a reminder (calendar entry every 60 days) to confirm the updater is still delivering fresh builds, and re-check the Soloist documentation page for changes to the download process.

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
* **SSH:** Keys only. Set `PasswordAuthentication no` in `/etc/ssh/sshd_config` once your key works.
* The backend listens on all interfaces so phones can use it. Add a simple shared PIN or token for control endpoints if others share your network, or bind it to localhost and use a reverse proxy.
* **File permissions:** `~/countertop/.env`, `.spotify-cache`, and `~/.config/soloist/env` must be mode 600. Never commit them or paste the Soloist key into screenshots or shared logs.
* Confirm the Soloist WebSocket is local only: `ss -ltnp | grep 9090` must show `127.0.0.1`, never `0.0.0.0` or a LAN address.
* Remember the Soloist key appears on the process command line; this is acceptable on a single-user appliance but do not run `ps` output into public posts.
* Keep the Pi off guest networks (AirPlay and Spotify Connect need normal LAN discovery anyway).
* Enable automatic security updates: `sudo apt install unattended-upgrades`.

### 4.7 Update and backup strategy
* Commit your code and config files (PipeWire conf, `/etc/shairport-sync.conf`, the systemd user units) to a private git repo, excluding the key and token files.
* Soloist updates come from the weekly timer, not `apt`. Update `shairport-sync` and PipeWire deliberately, and re-run the Phase 1 exit checks afterwards.
* When everything works, image the SD card (as in section 0.2) and label it with the date.

### 4.8 Final acceptance test

| # | Test | Pass condition |
| :---: | :--- | :--- |
| **1** | Cold boot with no keyboard | UI appears within about 60 to 90 seconds |
| **2** | Spotify Connect from phone | Countertop (Soloist) is listed, audio plays, art and title appear on screen within about a second |
| **3** | Browse and play Spotify on-screen | Playlist, album, and search playback work by touch |
| **4** | Pandora over AirPlay from iPhone | Audio plays; title, artist, and art appear on screen |
| **5** | Source switching | Starting Spotify during AirPlay (and the reverse) leaves one source playing |
| **6** | Volume | Phone and on-screen volume both change DAC output |
| **7** | Power cycle during playback | Device recovers without manual steps |
| **8** | Network drop and return | Services reconnect within about a minute |
| **9** | Kill each service | Each restarts automatically |
| **10** | Four-hour soak test | No stutter, no memory growth, no xruns in `pw-top`, temperature stable |
| **11** | Soloist stopped | UI shows "Spotify unavailable", then recovers when Soloist returns |
| **12** | Soloist update run | The updater runs cleanly and `soloist --version` shows a recent build |
| **13** | Local-only WebSocket | `ss -ltnp | grep 9090` shows only `127.0.0.1` |

### Exit criteria
* [ ] All thirteen acceptance tests pass.
* [ ] Configuration is in git and the SD card is imaged.
* [ ] You have a short note of the Web API Client ID, device name, file locations, and the date of your last Soloist update.

---

## Appendix A: Troubleshooting

| Symptom | Likely cause and fix |
| :--- | :--- |
| **Countertop not visible in the Spotify app** | Phone and Pi on different networks or guest Wi-Fi. Check `systemctl --user status soloist` and `journalctl --user -u soloist`. Re-pair if needed (section 1.6). |
| **Soloist exits immediately with code 10** | Build expired. Run `systemctl --user start soloist-update.service` or reinstall from the official download page (section 1.7). |
| **Soloist exits with code 1** | Check the log for the cause: bad arguments or key, unwritable data/cache directory, or another Soloist already using the data directory. Only run one instance. |
| **Soloist runs but no sound** | Check `wpctl status` for the default sink, `wpctl get-volume @DEFAULT_AUDIO_SINK@`, and that the user PipeWire services are running (`systemctl --user status pipewire wireplumber`). |
| **Services do not start at boot** | Linger is not enabled. Run `sudo loginctl enable-linger $USER` and reboot. |
| **`systemctl --user` cannot connect to the bus** | Log out and SSH in again, or set `XDG_RUNTIME_DIR=/run/user/$(id -u)` for the session. |
| **Pi missing from the AirPlay list** | `systemctl status avahi-daemon` and `systemctl --user status shairport-sync`; same network/VLAN as the iPhone; no client isolation on the router. |
| **`shairport-sync` cannot open audio** | Confirm `pipewire-alsa` is installed and `aplay -L` lists a default or pipewire device; try `output_device = "pipewire"`. |
| **Crackles or dropouts** | Under-voltage (`vcgencmd get_throttled`), Wi-Fi power save, weak Wi-Fi; raise PipeWire quantum values (section 1.5); watch xruns in `pw-top`. |
| **Wrong sample rate or audio pitch** | Check the PipeWire clock rate settings (`pw-metadata -n settings`) and that only the DAC is the default sink. |
| **Spotify volume does nothing audible** | Check how Soloist volume maps to the sink (`wpctl get-volume`) and the DAC mixer (`alsamixer -c BossDAC`); keep one of Digital/Analogue at max. |
| **Touch offset or inverted** | Overlay rotation parameters; compare with moode `config.txt`. |
| **Chromium blank or crashing** | Try `--disable-gpu`; check `free -m`; read `journalctl -b`; confirm the backend answers on port 8000. |
| **Browse calls return 401** | Re-run `auth_once.py` on your laptop and re-copy the cache file; confirm the redirect URI matches exactly. |
| **Browse calls return 403** | Your account is not on the development-mode allowlist, or the endpoint is restricted. Check User Management in the dashboard. |
| **Browse calls return 429 / `QUOTA_EXCEEDED`** | Shared dev-mode quota exceeded. Lengthen cache lifetimes and reduce refreshes. |
| **No AirPlay metadata** | Build lacks metadata support (`shairport-sync -V`), or the pipe path is wrong. The pipe is owned by your user in this version. |
| **AirPlay does not stop when Spotify starts** | Check `systemctl --user restart shairport-sync` works from your shell, and that the backend runs as a user service. |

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

### B.1 Adding the NAS (MPD) source
1. Set up the NAS share and mount it read-only with systemd automount so boot never hangs if the NAS sleeps: add `x-systemd.automount,x-systemd.idle-timeout=60,_netdev,ro` options in `/etc/fstab`.
2. Install MPD and point it at the mount: `sudo apt install mpd`; set `music_directory`.
3. Install `python-mpd2` in the backend venv and implement `MpdSource` against the `Source` interface (status, play, pause, next, seek, volume, library browse, cover art).
4. Register it in `main.py` with `hub.register(MpdSource())`.
5. Add a Library tab for local music in the UI.

> **CAUTION:** PipeWire tradeoff for hi-res: with PipeWire in the path, MPD playing through it is resampled to the graph clock and mixed, which is fine for CD-quality files but not bit-perfect. For true bit-perfect or higher-than-48 kHz playback, MPD needs exclusive ALSA access to the DAC, which means PipeWire must release it first (it suspends idle sinks after a short time). Plan for the backend to pause Spotify and AirPlay, wait for the sink to idle, then let MPD open the hardware device directly. This is one place Option A (ALSA/dmix) is simpler.

### B.2 Pandora beyond AirPlay
Pandora offers no public registration for hobbyist developers, so any richer control (stations, thumbs, station switching from the Pi) would rely on unofficial methods: a community partner-API client such as `pianobar` or `pydora`, or driving the real web player in a browser. Both are fragile and may violate Pandora terms. Treat them as optional experiments behind the same `Source` interface, and keep AirPlay as the dependable default.

### B.3 Other ideas
* Use Soloist queue events to show an "Up next" strip on the Now Playing screen.
* Soloist single-track mode (`--single-track URI`) could drive alarms or doorbell sounds from scripts.
* Hardware volume knob via a rotary encoder on free GPIO pins (check which pins the DAC HAT leaves exposed).
* A second headless Soloist endpoint on a Pi Zero 2 W elsewhere in the house; each device needs its own paired session.

---

## Appendix C: Reverting to Option A

If the Phase 1 go/no-go check fails (memory, crackle, or the update chore is not acceptable), you can fall back to the Raspotify edition of the guide with little rework, because only the Spotify source and the audio routing differ.

| Part | What to change |
| :--- | :--- |
| **Spotify player** | Stop and disable the Soloist service and timer; install Raspotify as in the Option A guide. |
| **Audio routing** | Disable PipeWire user services and use the ALSA dmix configuration from Option A (or leave PipeWire installed but unused). |
| **`shairport-sync`** | Re-enable the system service and point it at the dmix device. |
| **Backend** | Replace SoloistSource with the Web API polling source from Option A and add the playback scopes back to the Web API authorisation. |
| **Maintenance** | The 90-day Soloist renewal chore goes away. |