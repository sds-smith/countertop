import { useEffect, useState } from "preact/hooks";

import {
  localPlayPayload,
  normalizeLocalCollection,
  normalizeLocalItems,
} from "../helpers/local-browse-helpers.js";

const emptyCollection = () => ({ status: "idle", items: [] });

async function localItems(path) {
  const response = await fetch(path);
  return response.ok ? normalizeLocalItems(await response.json()) : null;
}

export function useLocalBrowse({ view, setView }) {
  const [category, setCategory] = useState("albums");
  const [collections, setCollections] = useState({
    artists: emptyCollection(),
    albums: emptyCollection(),
    playlists: emptyCollection(),
  });
  const [screen, setScreen] = useState("library");
  const [detail, setDetail] = useState({ status: "idle", items: [] });
  const [message, setMessage] = useState("");

  const loadCategory = async (selected = category) => {
    setCollections((value) => ({
      ...value,
      [selected]: { ...value[selected], status: "loading" },
    }));
    try {
      const items = await localItems(`/api/local/${selected}`);
      if (items === null) throw new Error();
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

  const openDetail = async (item) => {
    const artist = item.kind === "artist";
    setScreen(artist ? "artist" : "detail");
    setDetail({ status: "loading", items: [], collection: item });
    try {
      let page;
      if (artist) {
        const items = await localItems(
          `/api/local/artists/${encodeURIComponent(item.id)}/albums`,
        );
        page = items && { collection: item, items };
      } else {
        const response = await fetch(
          `/api/local/collections/${item.kind}/${encodeURIComponent(item.id)}`,
        );
        page = response.ok ? normalizeLocalCollection(await response.json()) : null;
      }
      if (page === null) throw new Error();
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
      if (!response.ok) throw new Error();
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
    detail,
    openDetail,
    play,
    message,
  };
}
