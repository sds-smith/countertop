import { h } from "preact";
import { collectionSection, pageHeader } from "./shared.js";

function playbackStateLabel(state) {
  if (state === "playing") return "Playing";
  if (state === "paused") return "Paused";
  return "Stopped";
}

export function homePlaybackSummary({ playback, onOpen }) {
  return h(
    "button",
    {
      class: "home-playback-summary",
      type: "button",
      "aria-label": "Open Now Playing",
      onClick: onOpen,
    },
    h(
      "span",
      { class: "home-summary-art" },
      playback.art_url
        ? h("img", {
            src: playback.art_url,
            alt: "",
            onError: (event) => event.currentTarget.remove(),
          })
        : h("span", { class: "home-art-fallback" }, "No artwork"),
    ),
    h(
      "span",
      { class: "home-summary-copy" },
      h("span", { class: "home-summary-state" }, playbackStateLabel(playback.state)),
      h("strong", null, playback.title || "Nothing playing"),
      h("span", null, playback.artist || "Unknown artist"),
    ),
    h("span", { class: "home-summary-open", "aria-hidden": "true" }, "Open >"),
  );
}

export function homeSourceList({ sources, onSelect }) {
  return h(
    "section",
    { class: "home-sources", "aria-labelledby": "home-sources-title" },
    h("h2", { id: "home-sources-title" }, "Sources"),
    sources.map((source) => {
      const status =
        source.availability === "playback-only"
          ? "Playback only"
          : source.enabled
            ? "Available"
            : "Unavailable";
      return h(
        "button",
        {
          class: "home-source-row",
          key: source.id,
          type: "button",
          disabled: !source.enabled,
          "aria-label": source.enabled
            ? `Browse ${source.label}, ${status}`
            : `${source.label}, ${status}`,
          onClick: source.enabled ? () => onSelect(source.destination) : undefined,
        },
        h("strong", null, source.label),
        h("span", null, status),
      );
    }),
  );
}

export function homeView({
  recent,
  retryRecent,
  replayRecent,
  actionMessage,
  playback,
  onOpenNowPlaying,
  sources,
  onSelectSource,
  localAvailable,
}) {
  const visibleRecent =
    recent.status === "success" && !localAvailable
      ? {
          ...recent,
          items: recent.items.map((item) =>
            item.source === "mpd" ? { ...item, replay: null } : item,
          ),
        }
      : recent;
  return h(
    "main",
    { class: "browse-view home-view" },
    pageHeader("Home", "Playback, sources, and the latest listening in one place."),
    h(
      "div",
      { class: "home-overview" },
      h(
        "section",
        { class: "home-now-playing", "aria-labelledby": "home-now-playing-title" },
        h("h2", { id: "home-now-playing-title" }, "Now Playing"),
        homePlaybackSummary({ playback, onOpen: onOpenNowPlaying }),
      ),
      homeSourceList({ sources, onSelect: onSelectSource }),
    ),
    h(
      "div",
      { class: "home-sections" },
      collectionSection(
        "Recently played",
        visibleRecent,
        "recently played",
        retryRecent,
        replayRecent,
        null,
      ),
    ),
    actionMessage && h("p", { class: "action-message", role: "alert" }, actionMessage),
  );
}
