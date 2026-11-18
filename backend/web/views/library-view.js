import { h } from "preact";
import { collectionSection, pageHeader, statePanel } from "./shared.js";

function localCard(item, local) {
  const artist = item.kind === "artist";
  return h(
    artist ? "button" : "article",
    {
      class: "browse-card local-card",
      key: item.id,
      type: artist ? "button" : undefined,
      onClick: artist ? () => local.openDetail(item) : undefined,
    },
    item.image
      ? h("img", { src: item.image, alt: "", loading: "lazy" })
      : h("span", { class: "browse-art-placeholder" }, "No art"),
    h("strong", null, item.name),
    h("span", null, item.subtitle || item.kind),
    ["album", "playlist"].includes(item.kind) &&
      h(
        "button",
        {
          class: "open-button",
          type: "button",
          "aria-label": `Open ${item.name}`,
          onClick: () => local.openDetail(item),
        },
        "Open",
      ),
  );
}

export function localLibraryView(local) {
  const artistView = local.screen === "artist";
  const collection = artistView ? local.detail : local.collection;
  return h(
    "main",
    { class: "browse-view" },
    artistView &&
      h(
        "button",
        {
          class: "detail-back",
          type: "button",
          onClick: () => local.chooseCategory("artists"),
        },
        "Back to Local Library",
      ),
    pageHeader(
      artistView ? `${collection.collection.name} albums` : "Local Library",
      "Albums, artists, and playlists from your music server.",
    ),
    !artistView &&
      h(
        "div",
        { class: "tabs", role: "tablist", "aria-label": "Local categories" },
        ["artists", "albums", "playlists"].map((category) =>
          h(
            "button",
            {
              class: `tab-button${local.category === category ? " active" : ""}`,
              type: "button",
              role: "tab",
              "aria-selected": String(local.category === category),
              onClick: () => local.chooseCategory(category),
            },
            category[0].toUpperCase() + category.slice(1),
          ),
        ),
      ),
    collection.status === "loading" && statePanel("Loading local library..."),
    collection.status === "unavailable" &&
      statePanel(
        "Local library is unavailable.",
        artistView ? null : "Retry local library",
        artistView ? null : local.retryCategory,
      ),
    collection.status === "success" &&
      collection.items.length === 0 &&
      statePanel(`No ${artistView ? "albums" : local.category} found.`),
    collection.status === "success" &&
      collection.items.length > 0 &&
      h(
        "div",
        { class: "card-grid" },
        collection.items.map((item) => localCard(item, local)),
      ),
    local.message && h("p", { class: "action-message", role: "alert" }, local.message),
  );
}

export function libraryView({
  libraryTab,
  setLibraryTab,
  libraryPlaylists,
  albums,
  retryLibraryCollection,
  performAction,
  openDetail,
  actionMessage,
}) {
  return h(
    "main",
    { class: "browse-view" },
    pageHeader("Library", "Your saved shelves, kept simple."),
    h(
      "div",
      { class: "tabs", role: "tablist", "aria-label": "Library collections" },
      ["playlists", "albums"].map((tab) =>
        h(
          "button",
          {
            class: `tab-button${libraryTab === tab ? " active" : ""}`,
            type: "button",
            role: "tab",
            "aria-selected": String(libraryTab === tab),
            onClick: () => setLibraryTab(tab),
          },
          tab === "playlists" ? "Playlists" : "Albums",
        ),
      ),
    ),
    collectionSection(
      libraryTab === "playlists" ? "Playlists" : "Albums",
      libraryTab === "playlists" ? libraryPlaylists : albums,
      libraryTab,
      retryLibraryCollection,
      performAction,
      openDetail,
    ),
    actionMessage && h("p", { class: "action-message", role: "alert" }, actionMessage),
  );
}
