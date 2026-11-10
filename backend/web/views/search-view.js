import { h } from "preact";
import { pageHeader, searchResults, statePanel } from "./shared.js";

export function searchView({
  searchDraft,
  setSearchDraft,
  searchState,
  submitSearch,
  performAction,
  openDetail,
  actionMessage,
  queueNotice,
}) {
  return h(
    "main",
    { class: "browse-view search-view" },
    pageHeader("Search", "Type a phrase, then send it when you're ready."),
    h(
      "form",
      { class: "search-form", role: "search", onSubmit: submitSearch },
      h("input", {
        type: "search",
        value: searchDraft,
        "aria-label": "Search music",
        placeholder: "Artist, album, playlist...",
        onInput: (event) => setSearchDraft(event.currentTarget.value),
      }),
      h(
        "button",
        { class: "submit-button", type: "submit", "aria-label": "Submit search" },
        "Search",
      ),
    ),
    searchState.message && h("p", { class: "state-panel" }, searchState.message),
    searchState.status === "loading" &&
      h("p", { class: "state-panel" }, "Searching..."),
    searchState.status === "unavailable" &&
      statePanel("Search is unavailable.", "Retry search", () =>
        submitSearch(null, searchState.query),
      ),
    searchState.status === "success" &&
      searchResults(searchState.groups, performAction, openDetail),
    actionMessage && h("p", { class: "action-message", role: "alert" }, actionMessage),
    queueNotice &&
      h(
        "p",
        { class: "queue-notice", role: "status", "aria-live": "polite" },
        queueNotice,
      ),
  );
}

export function localSearchView(local) {
  const groups = local.search.groups;
  return h(
    "main",
    { class: "browse-view search-view local-search" },
    pageHeader("Search Local", "Find artists, albums, songs, and playlists."),
    h(
      "button",
      {
        class: "detail-back",
        type: "button",
        onClick: () => local.setScreen("library"),
      },
      "Back to Local Library",
    ),
    h(
      "form",
      { class: "search-form", role: "search", onSubmit: local.submitSearch },
      h("input", {
        type: "search",
        value: local.searchDraft,
        "aria-label": "Search local music",
        onInput: (event) => local.setSearchDraft(event.currentTarget.value),
      }),
      h("button", { class: "submit-button", type: "submit" }, "Search"),
    ),
    local.search.status === "loading" && statePanel("Searching local library..."),
    local.search.status === "unavailable" &&
      statePanel("Local search is unavailable.", "Retry local search", local.submitSearch),
    local.search.status === "success" &&
      h(
        "div",
        { class: "search-results" },
        ["artists", "albums", "songs", "playlists"].map((key) =>
          h(
            "section",
            { class: "collection-section", key },
            h("h2", null, key[0].toUpperCase() + key.slice(1)),
            groups[key].map((item) =>
              h(
                "button",
                {
                  class: "local-result",
                  type: "button",
                  onClick: () =>
                    item.kind === "song"
                      ? local.play(item)
                      : local.openDetail(item),
                },
                item.name,
              ),
            ),
          ),
        ),
      ),
    local.message && h("p", { class: "action-message", role: "alert" }, local.message),
  );
}
