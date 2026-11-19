import { h } from "preact";
import { SOURCE_LABELS } from "../helpers/playback-helpers.js";

export function pageHeader(title, description) {
  return h(
    "header",
    { class: "page-header" },
    h("p", { class: "eyebrow" }, "Countertop collection"),
    h("h1", null, title),
    h("p", null, description),
  );
}

export function statePanel(message, actionLabel, action) {
  return h(
    "div",
    { class: "state-panel" },
    h("p", null, message),
    actionLabel &&
      h(
        "button",
        {
          class: "retry-button",
          type: "button",
          "aria-label": actionLabel,
          onClick: action,
        },
        "Retry",
      ),
  );
}

export function collectionCard(item, open, key = item.uri) {
  const playlist = item.kind === "playlist";
  return h(
    "article",
    { class: "browse-card", key },
    h(
      "button",
      {
        class: "card-play collection-action",
        "aria-label": `Open ${item.kind} ${item.name}${
          playlist ? "" : ` by ${item.subtitle || "Unknown artist"}`
        }`,
        onClick: () => open(item),
      },
      item.image
        ? h("img", {
            class: `browse-art-placeholder${playlist ? " playlist-art" : ""}`,
            src: item.image,
            alt: "",
          })
        : h("span", {
            class: `browse-art-placeholder${playlist ? " playlist-art" : ""}`,
          }),
      playlist && h("strong", null, item.name),
    ),
  );
}

function recentCard(item, action) {
  const readOnly = !item.replay;
  const sourceLabel = SOURCE_LABELS[item.source];
  return h(
    "article",
    { class: `browse-card${readOnly ? " read-only" : ""}`, key: item.uri },
    h(
      "button",
      {
        class: "card-play",
        type: "button",
        disabled: readOnly,
        "aria-label": readOnly
          ? `${item.name} from ${sourceLabel}, read only`
          : `Play ${item.name}`,
        onClick: readOnly ? undefined : () => action("play", item),
      },
      item.image
        ? h("img", { src: item.image, alt: "", loading: "lazy" })
        : h(
            "span",
            {
              class: "browse-art-placeholder",
              "data-testid": "browse-art-placeholder",
              "aria-hidden": "true",
            },
            "No art",
          ),
      h(
        "span",
        { class: "card-copy" },
        h("strong", null, item.name),
        h("span", null, item.subtitle || item.kind),
        sourceLabel && h("span", { class: "recent-source-badge" }, sourceLabel),
      ),
    ),
  );
}

export function browseCard(item, action, queue = false, open = null) {
  const readOnly = item.kind === "recent" && !item.replay;
  const sourceLabel = SOURCE_LABELS[item.source];
  return h(
    "article",
    { class: `browse-card${readOnly ? " read-only" : ""}`, key: item.uri },
    h(
      "button",
      {
        class: "card-play",
        type: "button",
        disabled: readOnly,
        "aria-label": readOnly
          ? `${item.name} from ${sourceLabel}, read only`
          : `Play ${item.name}`,
        onClick: readOnly ? undefined : () => action("play", item),
      },
      item.image
        ? h("img", { src: item.image, alt: "", loading: "lazy" })
        : h(
            "span",
            {
              class: "browse-art-placeholder",
              "data-testid": "browse-art-placeholder",
              "aria-hidden": "true",
            },
            "No art",
          ),
      h(
        "span",
        { class: "card-copy" },
        h("strong", null, item.name),
        h("span", null, item.subtitle || item.kind),
        sourceLabel && h("span", { class: "recent-source-badge" }, sourceLabel),
      ),
    ),
    open &&
      ["album", "playlist"].includes(item.kind) &&
      h(
        "button",
        {
          class: "open-button",
          type: "button",
          "aria-label": `Open ${item.name}`,
          onClick: () => open(item),
        },
        "Open",
      ),
    queue &&
      h(
        "button",
        {
          class: "queue-button",
          type: "button",
          "aria-label": `Queue ${item.name}`,
          onClick: () => action("queue", item),
        },
        "Queue",
      ),
  );
}

export function collectionSection(title, collection, stateName, retry, action, open) {
  let content = null;
  if (collection.status === "loading") {
    content = statePanel(`Loading ${stateName}...`);
  } else if (collection.status === "unavailable") {
    content = statePanel(`${title} are unavailable.`, `Retry ${stateName}`, retry);
  } else if (collection.status === "success" && collection.items.length === 0) {
    content = statePanel(`No ${stateName} found.`);
  } else if (collection.status === "success") {
    content = h(
      "div",
      { class: "card-grid" },
      collection.items.map((item) =>
        open ? collectionCard(item, open) : recentCard(item, action),
      ),
    );
  }

  return h(
    "section",
    { class: "collection-section", "aria-labelledby": `collection-${stateName}` },
    h("h2", { id: `collection-${stateName}` }, title),
    content,
  );
}

export function searchResults(groups, action, open) {
  const total = Object.values(groups).reduce((sum, items) => sum + items.length, 0);
  if (total === 0) return statePanel("No matches found.");
  return h(
    "div",
    { class: "search-results" },
    [
      ["tracks", "Tracks"],
      ["albums", "Albums"],
      ["playlists", "Playlists"],
    ].map(([key, title]) =>
      h(
        "section",
        { class: "collection-section", key },
        h("h2", null, title),
        groups[key].length === 0
          ? h("p", { class: "empty-group" }, `No ${key} found.`)
          : h(
              "div",
              { class: "card-grid" },
              groups[key].map((item) =>
                browseCard(item, action, key === "tracks", open),
              ),
            ),
      ),
    ),
  );
}

export function controlButton(label, glyph, enabled, action, primary = false) {
  return h(
    "button",
    {
      class: `control-button${primary ? " primary" : ""}`,
      type: "button",
      disabled: !enabled,
      "aria-label": label,
      onClick: action,
    },
    h("span", { "aria-hidden": "true" }, glyph),
  );
}
