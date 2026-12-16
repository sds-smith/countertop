import { h } from "preact";
import { formatTime } from "../helpers/shared-helpers.js";
import { localCollectionPlayable } from "../helpers/local-browse-helpers.js";
import { statePanel } from "./shared.js";

const collectionPlayButton = (name, disabled, onClick) =>
  h(
    "button",
    {
      class: "collection-play",
      type: "button",
      "aria-label": `Play ${name}`,
      disabled,
      onClick,
    },
    "Play",
  );

export function collectionDetailView(
  detail,
  artFailed,
  onArtError,
  back,
  loadMore,
  retry,
  playEntry,
  playCollection,
  playState,
  playPending,
) {
  const originLabel = detail.origin?.view === "library" ? "Library" : "Home";
  const backButton = h(
    "button",
    {
      class: "detail-back",
      type: "button",
      "aria-label": `Back to ${originLabel}`,
      onClick: back,
    },
    `Back to ${originLabel}`,
  );

  if (detail.status === "loading") {
    return h(
      "main",
      { class: "detail-view" },
      backButton,
      statePanel("Loading tracks..."),
    );
  }
  if (detail.status === "unavailable") {
    return h(
      "main",
      { class: "detail-view" },
      backButton,
      statePanel("This collection is unavailable.", "Retry collection", retry),
    );
  }

  const collection = detail.collection;
  return h(
    "main",
    { class: "detail-view" },
    backButton,
    collection &&
      h(
        "header",
        { class: "detail-header" },
        collection.image && !artFailed
          ? h("img", {
              src: collection.image,
              alt: "",
              onError: onArtError,
            })
          : h(
              "div",
              {
                class: "detail-art-placeholder",
                "data-testid": "detail-art-placeholder",
                "aria-hidden": "true",
              },
              "No art",
            ),
        h(
          "div",
          { class: "detail-header-copy" },
          h("p", { class: "eyebrow" }, collection.kind),
          h("h1", null, collection.name),
          h(
            "p",
            { class: "detail-count" },
            `${detail.items.length} track${detail.items.length === 1 ? "" : "s"} loaded`,
          ),
        ),
        playState !== "hidden" &&
          collectionPlayButton(
            collection.name,
            playState !== "ready" || playPending,
            playCollection,
          ),
      ),
    detail.status === "empty"
      ? statePanel("This collection is empty.")
      : h(
          "ol",
          { class: "track-list", "aria-label": "Collection tracks" },
          detail.items.map((entry) =>
            h(
              "li",
              { class: `track-row${entry.available ? "" : " unavailable"}` },
              h("span", { class: "track-ordinal" }, entry.ordinal + 1),
              h(
                "span",
                { class: "track-copy" },
                h("strong", null, entry.name),
                h("span", null, entry.artist),
              ),
              h("span", { class: "track-duration" }, formatTime(entry.duration_ms)),
              h(
                "button",
                {
                  class: "track-play",
                  type: "button",
                  disabled: !entry.available,
                  "aria-label": entry.available ? `Play ${entry.name}` : "Unavailable",
                  onClick: () => playEntry(entry),
                },
                entry.available ? "Play" : "Unavailable",
              ),
            ),
          ),
        ),
    detail.playbackError &&
      h("p", { class: "detail-error", role: "alert" }, detail.playbackError),
    detail.pageStatus === "error" &&
      statePanel("Could not load more tracks.", "Retry tracks", retry),
    detail.pageStatus === "loading" && statePanel("Loading more tracks..."),
    detail.nextOffset !== null &&
      detail.pageStatus === "idle" &&
      h(
        "button",
        {
          class: "load-more-button",
          type: "button",
          "aria-label": "Load more tracks",
          onClick: loadMore,
        },
        "Load more",
      ),
  );
}

export function localCollectionDetailView(local) {
  const detail = local.detail;
  const collection = detail.collection;
  return h(
    "main",
    { class: "detail-view local-detail" },
    h(
      "button",
      {
        class: "detail-back",
        type: "button",
        onClick: () => local.setScreen("library"),
      },
      "Back to Local Library",
    ),
    detail.status === "loading" && statePanel("Loading local tracks..."),
    detail.status === "unavailable" &&
      statePanel("This local collection is unavailable."),
    detail.status === "success" &&
      h(
        "header",
        { class: "detail-header" },
        collection.image
          ? h("img", { src: collection.image, alt: "" })
          : h("div", { class: "detail-art-placeholder" }, "No art"),
        h(
          "div",
          { class: "detail-header-copy" },
          h("p", { class: "eyebrow" }, collection.kind),
          h("h1", null, collection.name),
        ),
        collectionPlayButton(
          collection.name,
          !localCollectionPlayable(detail) || local.playPending,
          () => local.play(detail.items[0], collection),
        ),
      ),
    detail.status === "success" &&
      h(
        "ol",
        { class: "track-list", "aria-label": "Local collection tracks" },
        detail.items.map((track, index) =>
          h(
            "li",
            { class: "track-row", key: track.id },
            h("span", { class: "track-ordinal" }, index + 1),
            h(
              "span",
              { class: "track-copy" },
              h("strong", null, track.name),
              h("span", null, track.artist),
            ),
            h("span", { class: "track-duration" }, formatTime(track.duration_ms)),
            h(
              "button",
              {
                class: "track-play",
                type: "button",
                "aria-label": `Play ${track.name}`,
                onClick: () => local.play(track, collection),
              },
              "Play",
            ),
          ),
        ),
      ),
    local.message && h("p", { class: "detail-error", role: "alert" }, local.message),
  );
}
