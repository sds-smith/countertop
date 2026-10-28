import { h } from "../vendor/preact.module.js";
import { collectionSection, pageHeader } from "./shared.js";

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
