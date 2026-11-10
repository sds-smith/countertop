import { h } from "preact";
import { collectionSection, pageHeader, statePanel } from "./shared.js";

export function localLibraryView(local) {
  const collection = local.collection;
  return h(
    "main",
    { class: "browse-view local-library" },
    pageHeader("Local Library", "Albums, artists, and playlists from your music server."),
    h(
      "div",
      { class: "local-toolbar" },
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
      h(
        "button",
        {
          class: "submit-button local-search-button",
          type: "button",
          onClick: () => local.setScreen("search"),
        },
        "Search local",
      ),
    ),
    collection.status === "loading" && statePanel("Loading local library..."),
    collection.status === "unavailable" &&
      statePanel("Local library is unavailable.", "Retry local library", local.retryCategory),
    collection.status === "success" &&
      collection.items.length === 0 &&
      statePanel(`No ${local.category} found.`),
    collection.status === "success" &&
      h(
        "div",
        { class: "card-grid" },
        collection.items.map((item) =>
          h(
            "article",
            { class: "browse-card local-card", key: item.id },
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
                  onClick: () => local.openDetail(item),
                },
                "Open",
              ),
          ),
        ),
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
