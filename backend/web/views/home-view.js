import { h } from "../vendor/preact.module.js";
import { collectionSection, pageHeader } from "./shared.js";

export function homeView({
  recent,
  homePlaylists,
  retryRecent,
  retryHomePlaylists,
  performAction,
  openDetail,
  actionMessage,
}) {
  return h(
    "main",
    { class: "browse-view" },
    pageHeader("Home", "Recently heard and ready for another spin."),
    h(
      "div",
      { class: "home-sections" },
      collectionSection(
        "Recently played",
        recent,
        "recently played",
        retryRecent,
        performAction,
        openDetail,
      ),
      collectionSection(
        "Playlists",
        homePlaylists,
        "playlists",
        retryHomePlaylists,
        performAction,
        openDetail,
      ),
    ),
    actionMessage && h("p", { class: "action-message", role: "alert" }, actionMessage),
  );
}
