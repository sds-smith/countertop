import { useEffect, useRef, useState } from "../vendor/hooks.module.js";
import {
  EMPTY_COLLECTION,
  beginCollectionRequest,
  completeCollectionRequest,
  failCollectionRequest,
  normalizeBrowseItems,
  normalizeSearchQuery,
  normalizeSearchResponse,
} from "../helpers/browse-helpers.js";

function newCollection() {
  return { ...EMPTY_COLLECTION, items: [] };
}

export function useBrowseCollections({ view, setView }) {
  const [recent, setRecent] = useState(newCollection);
  const [homePlaylists, setHomePlaylists] = useState(newCollection);
  const [libraryTab, setLibraryTab] = useState("playlists");
  const [libraryPlaylists, setLibraryPlaylists] = useState(newCollection);
  const [albums, setAlbums] = useState(newCollection);
  const [searchDraft, setSearchDraft] = useState("");
  const [searchState, setSearchState] = useState({
    status: "idle",
    groups: null,
    query: null,
  });
  const [actionMessage, setActionMessage] = useState("");
  const [queueNotice, setQueueNotice] = useState("");
  const searchRequestRef = useRef(0);
  const queueTimerRef = useRef(null);

  useEffect(() => () => clearTimeout(queueTimerRef.current), []);

  const load = async (path, setCollection) => {
    const request = { path };
    setCollection((collection) => beginCollectionRequest(collection, request));
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error("browse unavailable");
      const items = normalizeBrowseItems(await response.json());
      if (items === null) throw new Error("invalid browse response");
      setCollection((collection) => completeCollectionRequest(collection, items));
    } catch {
      setCollection((collection) => failCollectionRequest(collection));
    }
  };

  const loadIfIdle = (collection, path, setCollection) => {
    if (collection.status === "idle") void load(path, setCollection);
  };

  const libraryPath = `/api/spotify/${libraryTab}`;
  const librarySetter = libraryTab === "playlists" ? setLibraryPlaylists : setAlbums;

  useEffect(() => {
    if (view !== "home") return;
    loadIfIdle(recent, "/api/spotify/recent", setRecent);
    loadIfIdle(homePlaylists, "/api/spotify/playlists", setHomePlaylists);
  }, [view]);

  useEffect(() => {
    if (view !== "library") return;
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

  const setSearch = (status, groups, query) =>
    setSearchState({ status, groups, query, message: null });

  const submitSearch = async (event, retryQuery = null) => {
    event?.preventDefault();
    const query = normalizeSearchQuery(retryQuery ?? searchDraft);
    if (!query) {
      setSearchState((state) => ({ ...state, message: "Enter a search phrase." }));
      return;
    }
    setSearch("loading", null, query);
    const requestId = searchRequestRef.current + 1;
    searchRequestRef.current = requestId;
    try {
      const response = await fetch(
        `/api/spotify/search?q=${encodeURIComponent(query)}`,
      );
      if (!response.ok) throw new Error("search unavailable");
      const groups = normalizeSearchResponse(await response.json());
      if (groups === null) throw new Error("invalid search response");
      if (requestId === searchRequestRef.current) setSearch("success", groups, query);
    } catch {
      if (requestId === searchRequestRef.current) setSearch("unavailable", null, query);
    }
  };

  return {
    recent,
    homePlaylists,
    retryRecent: () => load("/api/spotify/recent", setRecent),
    retryHomePlaylists: () => load("/api/spotify/playlists", setHomePlaylists),
    libraryTab,
    setLibraryTab,
    libraryPlaylists,
    albums,
    retryLibraryCollection: () => load(libraryPath, librarySetter),
    searchDraft,
    setSearchDraft,
    searchState,
    actionMessage,
    setActionMessage,
    queueNotice,
    performAction,
    submitSearch,
  };
}
