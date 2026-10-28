import { h } from "../vendor/preact.module.js";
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
