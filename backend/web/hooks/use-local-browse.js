import { useEffect, useState } from "preact/hooks";

import {
  localPlayPayload,
  normalizeLocalCollection,
  normalizeLocalItems,
  normalizeLocalSearch,
} from "../helpers/local-browse-helpers.js";

const emptyCollection = () => ({ status: "idle", items: [] });

export function useLocalBrowse({ view, setView }) {
  const [category, setCategory] = useState("albums");
  const [collections, setCollections] = useState({
    artists: emptyCollection(),
    albums: emptyCollection(),
    playlists: emptyCollection(),
  });
  const [screen, setScreen] = useState("library");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState({ status: "idle", groups: null });
  const [detail, setDetail] = useState({ status: "idle", items: [] });
  const [message, setMessage] = useState("");

  const loadCategory = async (selected = category) => {
    setCollections((value) => ({
      ...value,
      [selected]: { ...value[selected], status: "loading" },
    }));
    try {
      const response = await fetch(`/api/local/${selected}`);
      const items = response.ok ? normalizeLocalItems(await response.json()) : null;
      if (items === null) throw new Error("invalid local catalog");
      setCollections((value) => ({
        ...value,
        [selected]: { status: "success", items },
      }));
    } catch {
      setCollections((value) => ({
        ...value,
        [selected]: { ...value[selected], status: "unavailable" },
      }));
    }
  };

  useEffect(() => {
    if (
      view === "local" &&
      screen === "library" &&
      collections[category].status === "idle"
    ) {
      void loadCategory();
    }
  }, [view, screen, category]);

  const chooseCategory = (selected) => {
    setCategory(selected);
    setScreen("library");
    setMessage("");
  };

  const submitSearch = async (event) => {
    event?.preventDefault();
    const query = searchDraft.trim();
    if (!query) return;
    setSearch({ status: "loading", groups: null });
    try {
      const response = await fetch(`/api/local/search?q=${encodeURIComponent(query)}`);
      const groups = response.ok ? normalizeLocalSearch(await response.json()) : null;
      if (groups === null) throw new Error("invalid local search");
      setSearch({ status: "success", groups });
    } catch {
      setSearch({ status: "unavailable", groups: null });
    }
  };

  const openDetail = async (item) => {
    if (!["album", "playlist"].includes(item.kind)) return;
    setScreen("detail");
    setDetail({ status: "loading", items: [], collection: item });
    try {
      const response = await fetch(
        `/api/local/collections/${item.kind}/${encodeURIComponent(item.id)}`,
      );
      const page = response.ok
        ? normalizeLocalCollection(await response.json())
        : null;
      if (page === null) throw new Error("invalid local detail");
      setDetail({ status: "success", ...page });
    } catch {
      setDetail({ status: "unavailable", items: [], collection: item });
    }
  };

  const play = async (track, context = null) => {
    setMessage("");
    const payload = localPlayPayload(track, context);
    if (!payload) return;
    try {
      const response = await fetch("/api/local/play", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("local playback unavailable");
      setView("now-playing");
    } catch {
      setMessage("Could not start local playback. Try again.");
    }
  };

  return {
    category,
    chooseCategory,
    collection: collections[category],
    retryCategory: () => loadCategory(),
    screen,
    setScreen,
    searchDraft,
    setSearchDraft,
    search,
    submitSearch,
    detail,
    openDetail,
    play,
    message,
  };
}
