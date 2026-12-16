import { h } from "preact";
import {
  browseCard,
  collectionCard,
  collectionSection,
  pageHeader,
  statePanel,
} from "./shared.js";

function localCard(item, local) {
  const artist = item.kind === "artist";
  if (!artist) return collectionCard(item, local.openDetail, item.id);
  return h(
    "button",
    {
      class: "browse-card local-card",
      key: item.id,
      type: "button",
      onClick: () => local.openDetail(item),
    },
    item.image
      ? h("img", { src: item.image, alt: "", loading: "lazy" })
      : h("span", { class: "browse-art-placeholder" }, "No art"),
    h("strong", null, item.name),
    h("span", null, item.subtitle || item.kind),
  );
}

function searchForm(label, search, submitSearch, clearSearch) {
  return h(
    "form",
    {
      class: "search-form",
      role: "search",
      onSubmit: (event) => {
        event.preventDefault();
        submitSearch(new FormData(event.currentTarget).get("q"));
      },
    },
    h("input", {
      key: search.query,
      class: "search-input",
      type: "search",
      name: "q",
      "aria-label": label,
      placeholder: "Search",
      defaultValue: search.query,
    }),
    h("button", { class: "search-submit", type: "submit" }, "Search"),
    h(
      "button",
      { class: "search-clear", type: "button", onClick: clearSearch },
      "Clear",
    ),
  );
}

function searchStatePanel(search, retrySearch) {
  if (search.status === "loading") return statePanel("Searching...");
  if (search.status === "unavailable") {
    return statePanel("Search is unavailable.", "Retry search", retrySearch);
  }
  return null;
}

function localSearchResults(search, local) {
  const total = Object.values(search.groups).reduce(
    (sum, items) => sum + items.length,
    0,
  );
  if (total === 0) return statePanel("No matches found.");
  return h(
    "div",
    { class: "search-results" },
    [
      ["artists", "Artists"],
      ["albums", "Albums"],
      ["songs", "Songs"],
    ].map(
      ([key, title]) =>
        search.groups[key].length > 0 &&
        h(
          "section",
          { class: "collection-section", key },
          h("h2", null, title),
          h(
            "div",
            { class: "card-grid" },
            search.groups[key].map((item) =>
              key === "songs"
                ? browseCard(item, (_operation, track) => local.play(track))
                : localCard(item, local),
            ),
          ),
        ),
    ),
  );
}

export function localLibraryView(local) {
  const category = local.category ?? local.tab ?? "albums";
  const artistView = local.screen === "artist";
  const searchView = !artistView && category === "search";
  const collection = artistView
    ? local.detail
    : (local.collection ?? { status: "idle", items: [] });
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
      artistView
        ? `${collection.collection.name} albums`
        : searchView
          ? "Search Local"
          : "Local Library",
      "Albums, artists, and playlists from your music server.",
    ),
    !artistView &&
      h(
        "div",
        { class: "tabs", role: "tablist", "aria-label": "Local categories" },
        ["artists", "albums", "playlists", "search"].map((category) =>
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
    searchView &&
      h(
        "section",
        { class: "collection-section" },
        searchForm("Search Local", local.search, local.submitSearch, local.clearSearch),
        local.search.prompt &&
          h("p", { class: "action-message", role: "status" }, local.search.prompt),
        searchStatePanel(local.search, local.retrySearch),
        local.search.status === "success" && localSearchResults(local.search, local),
      ),
    !searchView &&
      collection.status === "loading" &&
      statePanel("Loading local library..."),
    !searchView &&
      collection.status === "unavailable" &&
      statePanel(
        "Local library is unavailable.",
        artistView ? null : "Retry local library",
        artistView ? null : local.retryCategory,
      ),
    !searchView &&
      collection.status === "success" &&
      collection.items.length === 0 &&
      statePanel(`No ${artistView ? "albums" : local.category} found.`),
    !searchView &&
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

function spotifySearchResults(search, performAction, openDetail) {
  const total = Object.values(search.groups).reduce(
    (sum, items) => sum + items.length,
    0,
  );
  if (total === 0) return statePanel("No matches found.");
  return h(
    "div",
    { class: "search-results" },
    [
      ["tracks", "Tracks", true],
      ["albums", "Albums", false],
      ["playlists", "Playlists", false],
    ].map(
      ([key, title, queue]) =>
        search.groups[key].length > 0 &&
        h(
          "section",
          { class: "collection-section", key },
          h("h2", null, title),
          h(
            "div",
            { class: "card-grid" },
            search.groups[key].map((item) =>
              browseCard(item, performAction, queue, openDetail),
            ),
          ),
        ),
    ),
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
  queueNotice,
  search,
  submitSearch,
  retrySearch,
  clearSearch,
}) {
  const searchView = libraryTab === "search";
  return h(
    "main",
    { class: "browse-view" },
    pageHeader(
      searchView ? "Search Spotify" : "Library",
      "Your saved shelves, kept simple.",
    ),
    h(
      "div",
      { class: "tabs", role: "tablist", "aria-label": "Library collections" },
      ["playlists", "albums", "search"].map((tab) =>
        h(
          "button",
          {
            class: `tab-button${libraryTab === tab ? " active" : ""}`,
            type: "button",
            role: "tab",
            "aria-selected": String(libraryTab === tab),
            onClick: () => setLibraryTab(tab),
          },
          tab[0].toUpperCase() + tab.slice(1),
        ),
      ),
    ),
    searchView
      ? h(
          "section",
          { class: "collection-section" },
          searchForm("Search Spotify", search, submitSearch, clearSearch),
          search.prompt &&
            h("p", { class: "action-message", role: "status" }, search.prompt),
          searchStatePanel(search, retrySearch),
          search.status === "success" &&
            spotifySearchResults(search, performAction, openDetail),
        )
      : collectionSection(
          libraryTab === "playlists" ? "Playlists" : "Albums",
          libraryTab === "playlists" ? libraryPlaylists : albums,
          libraryTab,
          retryLibraryCollection,
          performAction,
          openDetail,
        ),
    actionMessage && h("p", { class: "action-message", role: "alert" }, actionMessage),
    queueNotice && h("p", { class: "action-message", role: "status" }, queueNotice),
  );
}
