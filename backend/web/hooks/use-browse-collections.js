import { useEffect, useRef, useState } from "preact/hooks";
import {
  EMPTY_COLLECTION,
  beginCollectionRequest,
  completeCollectionRequest,
  failCollectionRequest,
  normalizeBrowseItems,
  normalizeHomeRecent,
  normalizeSpotifySearch,
} from "../helpers/browse-helpers.js";
import { useSourceSearch } from "./use-source-search.js";

function newCollection() {
  return { ...EMPTY_COLLECTION, items: [] };
}

const EMPTY_SEARCH_GROUPS = {
  tracks: [],
  albums: [],
  playlists: [],
};

export function useBrowseCollections({ view, setView }) {
  const [recent, setRecent] = useState(newCollection);
  const [libraryTab, setLibraryTab] = useState("playlists");
  const [libraryPlaylists, setLibraryPlaylists] = useState(newCollection);
  const [albums, setAlbums] = useState(newCollection);
  const { search, submitSearch, retrySearch, clearSearch } = useSourceSearch({
    endpoint: "/api/spotify/search",
    normalize: normalizeSpotifySearch,
    emptyGroups: EMPTY_SEARCH_GROUPS,
  });
  const [actionMessage, setActionMessage] = useState("");
  const [queueNotice, setQueueNotice] = useState("");
  const queueTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(queueTimerRef.current), []);

  const load = async (path, setCollection, normalize = normalizeBrowseItems) => {
    const request = { path };
    setCollection((collection) => beginCollectionRequest(collection, request));
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error("browse unavailable");
      const items = normalize(await response.json());
      if (items === null) throw new Error("invalid browse response");
      setCollection((collection) => completeCollectionRequest(collection, items));
    } catch {
      setCollection((collection) => failCollectionRequest(collection));
    }
  };

  const loadIfIdle = (collection, path, setCollection) => {
    if (collection.status === "idle") void load(path, setCollection);
  };

  const libraryTabIsCollection = libraryTab === "playlists" || libraryTab === "albums";
  const libraryPath = libraryTabIsCollection ? `/api/spotify/${libraryTab}` : null;
  const librarySetter = libraryTab === "playlists" ? setLibraryPlaylists : setAlbums;

  useEffect(() => {
    if (view !== "home") return;
    if (recent.status === "idle") {
      void load("/api/home/recent", setRecent, normalizeHomeRecent);
    }
  }, [view]);

  useEffect(() => {
    if (view !== "library" || !libraryTabIsCollection) return;
    loadIfIdle(
      libraryTab === "playlists" ? libraryPlaylists : albums,
      libraryPath,
      librarySetter,
    );
  }, [view, libraryTab]);

  const performAction = async (operation, item) => {
    setActionMessage("");
    try {
      const response = await fetch(`/api/spotify/${operation}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ uri: item.uri }),
      });
      if (!response.ok) throw new Error("action unavailable");
      if (operation === "play") {
        setView("now-playing");
      } else {
        setQueueNotice(`${item.name} queued.`);
        clearTimeout(queueTimerRef.current);
        queueTimerRef.current = setTimeout(() => setQueueNotice(""), 3_000);
      }
    } catch {
      setActionMessage(
        operation === "play"
          ? "Could not start playback. Try again."
          : "Could not queue that track. Try again.",
      );
    }
  };

  const replayRecent = async (_operation, item) => {
    if (!item.replay) return;
    const local = item.replay.kind === "local";
    const path = local ? "/api/local/play" : "/api/spotify/play";
    const payload = local
      ? {
          track_id: item.replay.track_id,
          context_kind: item.replay.context_kind,
          context_id: item.replay.context_id,
        }
      : { uri: item.replay.uri };
    setActionMessage("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) throw new Error("replay unavailable");
      setView("now-playing");
    } catch {
      setActionMessage("Could not start playback. Try again.");
    }
  };

  return {
    recent,
    retryRecent: () => load("/api/home/recent", setRecent, normalizeHomeRecent),
    libraryTab,
    setLibraryTab,
    libraryPlaylists,
    albums,
    retryLibraryCollection: () => load(libraryPath, librarySetter),
    search,
    submitSearch,
    retrySearch,
    clearSearch,
    actionMessage,
    setActionMessage,
    queueNotice,
    performAction,
    replayRecent,
  };
}
