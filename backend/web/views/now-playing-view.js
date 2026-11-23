import { h } from "preact";
import { formatTime } from "../helpers/shared-helpers.js";
import {
  maySend,
  rangeFillPercent,
  SOURCE_LABELS,
} from "../helpers/playback-helpers.js";
import { controlButton } from "./shared.js";

const SCRUB_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];

function sourceLabel(source) {
  if (!source) return "No source";
  if (SOURCE_LABELS[source]) return SOURCE_LABELS[source];
  return `${source.charAt(0).toUpperCase()}${source.slice(1)}`;
}

export function nowPlayingView({
  playback,
  connected,
  position,
  duration,
  canSeek,
  canVolume,
  volume,
  artFailed,
  onArtError,
  onSeekInput,
  onSeekCommit,
  onVolumeInput,
  onVolumeCommit,
  sendTransport,
}) {
  const playing = playback.state === "playing";
  const playPauseCapability = playing ? "pause" : "play";
  const noAirPlayTransport =
    playback.source.toLowerCase() === "airplay" &&
    !["play", "pause", "next", "prev", "seek"].some((c) => playback.can[c]);

  return h(
    "main",
    { class: "now-playing" },
    playback.art_url &&
      !artFailed &&
      h("img", {
        class: "ambient-art",
        src: playback.art_url,
        alt: "",
        "aria-hidden": "true",
        onError: onArtError,
      }),
    h("div", { class: "now-playing-scrim", "aria-hidden": "true" }),
    h(
      "section",
      { class: "art-panel", "aria-label": "Album artwork" },
      playback.art_url && !artFailed
        ? h("img", {
            src: playback.art_url,
            alt: "",
            loading: "lazy",
            onError: onArtError,
          })
        : h(
            "div",
            { class: "art-placeholder", "data-testid": "art-placeholder" },
            h("span", null, "No artwork"),
          ),
      h("span", { class: "source-badge" }, sourceLabel(playback.source)),
    ),
    h(
      "section",
      { class: "playback-panel", "aria-live": "polite" },
      h(
        "div",
        { class: "metadata-block" },
        h(
          "p",
          { class: "status-line" },
          playing ? "Now playing" : playback.state === "paused" ? "Paused" : "Ready",
        ),
        h("h1", { class: "track-title" }, playback.title || "Nothing playing"),
        h("p", { class: "artist" }, playback.artist || "Unknown artist"),
        h("p", { class: "album" }, playback.album || "Choose something to listen to"),
      ),
      h(
        "div",
        { class: "timeline" },
        h("input", {
          class: "range",
          "data-testid": "seek",
          type: "range",
          min: 0,
          max: duration > 0 ? duration : 1,
          step: 1,
          value: duration > 0 ? position : 0,
          style: {
            "--range-fill": `${rangeFillPercent(
              duration > 0 ? position : 0,
              0,
              duration > 0 ? duration : 1,
            )}%`,
          },
          disabled: !canSeek,
          "aria-label": "Seek",
          onInput: onSeekInput,
          onPointerUp: onSeekCommit,
          onKeyUp: (event) => SCRUB_KEYS.includes(event.key) && onSeekCommit(),
        }),
        h(
          "div",
          { class: "time-row" },
          h("span", { class: "time-value time-current" }, formatTime(position)),
          h("span", { class: "timeline-label", "aria-hidden": "true" }, "elapsed"),
          h(
            "span",
            { class: "time-value time-total" },
            duration > 0 ? formatTime(duration) : "--:--",
          ),
        ),
      ),
      h(
        "div",
        { class: "controls", "aria-label": "Playback controls" },
        controlButton("Previous", "◀◀", maySend(playback, "prev", connected), () =>
          sendTransport("prev"),
        ),
        controlButton(
          playing ? "Pause" : "Play",
          playing ? "Ⅱ" : "▶",
          maySend(playback, playPauseCapability, connected),
          () => sendTransport(playPauseCapability),
          true,
        ),
        controlButton("Next", "▶▶", maySend(playback, "next", connected), () =>
          sendTransport("next"),
        ),
        h(
          "label",
          { class: "volume-control" },
          h("span", { "aria-hidden": "true" }, "◖"),
          h("input", {
            class: "range",
            "data-testid": "volume",
            type: "range",
            min: 0,
            max: 100,
            value: volume,
            style: {
              "--range-fill": `${rangeFillPercent(volume, 0, 100)}%`,
            },
            disabled: !canVolume,
            "aria-label": "Volume",
            onInput: onVolumeInput,
            onPointerUp: onVolumeCommit,
            onKeyUp: (event) => SCRUB_KEYS.includes(event.key) && onVolumeCommit(event),
          }),
        ),
      ),
      noAirPlayTransport &&
        h(
          "p",
          { class: "notice" },
          "Control playback from the originating phone or app.",
        ),
    ),
  );
}
