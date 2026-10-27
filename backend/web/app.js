import { h, render } from "./vendor/preact.module.js";
import { useEffect, useRef, useState } from "./vendor/hooks.module.js";

import {
  EMPTY_COLLECTION,
  HEALTH_INTERVAL_MS,
  beginCollectionRequest,
  completeCollectionRequest,
  consumeWake,
  currentProgress,
  failCollectionRequest,
  formatTime,
  idleModeAt,
  maySend,
  normalizeBrowseItems,
  normalizePlayback,
  normalizeSearchQuery,
  normalizeSearchResponse,
  reconnectDelay,
  releaseSeek,
  updateVolumeThrottle,
} from "./client-core.js";

const EMPTY_PLAYBACK = normalizePlayback({});
const VIEWS = [
  ["now-playing", "Now Playing"],
  ["home", "Home"],
  ["library", "Library"],
  ["search", "Search"],
];

function postCommand(path) {
  return fetch(path, { method: "POST" }).catch(() => null);
}

function websocketUrl() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/ws`;
}

function sourceLabel(source) {
  if (!source) return "No source";
  return `${source.charAt(0).toUpperCase()}${source.slice(1)}`;
}

function newCollection() {
  return { ...EMPTY_COLLECTION, items: [] };
}

function App() {
  const [view, setView] = useState("now-playing");
  const [playback, setPlayback] = useState(EMPTY_PLAYBACK);
  const [receivedAt, setReceivedAt] = useState(null);
  const [connection, setConnection] = useState("connecting");
  const [now, setNow] = useState(() => performance.now());
  const [spotifyAvailable, setSpotifyAvailable] = useState(null);
  const [seekPreview, setSeekPreview] = useState(null);
  const [volumePreview, setVolumePreview] = useState(null);
  const [artFailed, setArtFailed] = useState(false);
  const [idleMode, setIdleMode] = useState("active");
  const [clock, setClock] = useState(() => new Date());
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
  const playbackRef = useRef(playback);
  const connectedRef = useRef(false);
  const volumeThrottleRef = useRef(null);
  const searchRequestRef = useRef(0);
  const queueTimerRef = useRef(null);
  const lastInteractionRef = useRef(performance.now());
  const dimViewRef = useRef(null);

  useEffect(() => {
    playbackRef.current = playback;
    if (playback.state === "playing") {
      lastInteractionRef.current = performance.now();
      setIdleMode("active");
    }
  }, [playback]);

  useEffect(() => {
    setArtFailed(false);
  }, [playback.art_url]);

  useEffect(() => {
    if (idleMode === "dimmed") {
      dimViewRef.current?.focus({ preventScroll: true });
    }
  }, [idleMode]);

  useEffect(() => {
    const timer = setInterval(() => {
      const timestamp = performance.now();
      setNow(timestamp);
      setClock(new Date());
      setIdleMode((mode) =>
        idleModeAt(
          mode,
          playbackRef.current.state,
          lastInteractionRef.current,
          timestamp,
        ),
      );
    }, 250);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => clearTimeout(queueTimerRef.current), []);

  const loadCollection = async (path, setCollection) => {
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

  useEffect(() => {
    if (view !== "home") return;
    if (recent.status === "idle") {
      void loadCollection("/api/spotify/recent", setRecent);
    }
    if (homePlaylists.status === "idle") {
      void loadCollection("/api/spotify/playlists", setHomePlaylists);
    }
  }, [view]);

  useEffect(() => {
    if (view !== "library") return;
    if (libraryTab === "playlists" && libraryPlaylists.status === "idle") {
      void loadCollection("/api/spotify/playlists", setLibraryPlaylists);
    }
    if (libraryTab === "albums" && albums.status === "idle") {
      void loadCollection("/api/spotify/albums", setAlbums);
    }
  }, [view, libraryTab]);

  useEffect(() => {
    let stopped = false;
    let socket = null;
    let retryTimer = null;
    let attempt = 0;

    const connect = () => {
      if (stopped) return;
      socket = new WebSocket(websocketUrl());
      socket.addEventListener("message", (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message?.type !== "state" || typeof message.data !== "object") return;
          const state = normalizePlayback(message.data);
          playbackRef.current = state;
          connectedRef.current = true;
          setPlayback(state);
          setReceivedAt(performance.now());
          setSeekPreview(null);
          setVolumePreview(null);
          setConnection("connected");
          attempt = 0;
        } catch {
          // Ignore malformed live messages; the last authoritative state remains.
        }
      });
      socket.addEventListener("close", () => {
        if (stopped) return;
        connectedRef.current = false;
        setConnection("disconnected");
        const delay = reconnectDelay(attempt);
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      });
      socket.addEventListener("error", () => socket.close());
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retryTimer);
      socket?.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const checkHealth = async () => {
      try {
        const response = await fetch("/api/health");
        if (!response.ok) throw new Error("health unavailable");
        const health = await response.json();
        if (active) {
          setSpotifyAvailable(
            health.soloist_connected === true && health.soloist_logged_in === true,
          );
        }
      } catch {
        if (active) setSpotifyAvailable(false);
      }
    };
    checkHealth();
    const timer = setInterval(checkHealth, HEALTH_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const connected = connection === "connected";
  const position = seekPreview ?? currentProgress(playback, receivedAt, now, connected);
  const duration = playback.duration_ms;
  const canSeek = maySend(playback, "seek", connected) && duration > 0;
  const canVolume = maySend(playback, "volume", connected) && playback.volume !== null;
  const volume = volumePreview ?? playback.volume ?? 0;
  const playPauseCapability = playback.state === "playing" ? "pause" : "play";
  const playPauseLabel = playback.state === "playing" ? "Pause" : "Play";

  const sendTransport = (capability) => {
    if (!maySend(playbackRef.current, capability, connectedRef.current)) return;
    void postCommand(`/api/control/${capability}`);
  };

  const sendSeek = () => {
    if (!maySend(playbackRef.current, "seek", connectedRef.current)) return;
    const value = releaseSeek(seekPreview, playbackRef.current.duration_ms);
    if (value === null) return;
    void postCommand(`/api/control/seek?value=${value}`);
    setSeekPreview(null);
  };

  const previewVolume = (value, final) => {
    const numericValue = Number(value);
    setVolumePreview(numericValue);
    if (!maySend(playbackRef.current, "volume", connectedRef.current)) return;
    const result = updateVolumeThrottle(
      volumeThrottleRef.current,
      numericValue,
      performance.now(),
      final,
    );
    volumeThrottleRef.current = result.state;
    if (result.value !== null) {
      void postCommand(`/api/control/volume?value=${result.value}`);
    }
    if (final) setVolumePreview(null);
  };

  const recordInteraction = () => {
    if (idleMode === "dimmed") return;
    lastInteractionRef.current = performance.now();
  };

  const wake = (event) => {
    const result = consumeWake(idleMode);
    if (!result.consumed) return;
    event.preventDefault();
    event.stopPropagation();
    lastInteractionRef.current = performance.now();
    setIdleMode(result.mode);
  };

  const noAirPlayTransport =
    playback.source.toLowerCase() === "airplay" &&
    !["play", "pause", "next", "prev", "seek"].some(
      (capability) => playback.can[capability],
    );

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

  const submitSearch = async (event, retryQuery = null) => {
    event?.preventDefault();
    const query = normalizeSearchQuery(retryQuery ?? searchDraft);
    if (!query) {
      setSearchState((state) => ({ ...state, message: "Enter a search phrase." }));
      return;
    }
    setSearchState({
      status: "loading",
      groups: null,
      query,
      message: null,
    });
    const requestId = searchRequestRef.current + 1;
    searchRequestRef.current = requestId;
    try {
      const response = await fetch(
        `/api/spotify/search?q=${encodeURIComponent(query)}`,
      );
      if (!response.ok) throw new Error("search unavailable");
      const groups = normalizeSearchResponse(await response.json());
      if (groups === null) throw new Error("invalid search response");
      if (requestId !== searchRequestRef.current) return;
      setSearchState({
        status: "success",
        groups,
        query,
        message: null,
      });
    } catch {
      if (requestId !== searchRequestRef.current) return;
      setSearchState({
        status: "unavailable",
        groups: null,
        query,
        message: null,
      });
    }
  };

  return h(
    "div",
    {
      class: "app-shell",
      onPointerDownCapture: recordInteraction,
      onKeyDownCapture: recordInteraction,
    },
    spotifyAvailable === false &&
      h(
        "div",
        { class: "health-banner", role: "status" },
        "Spotify playback is unavailable",
      ),
    h(
      "nav",
      { class: "primary-nav", "aria-label": "Primary navigation" },
      VIEWS.map(([key, label]) =>
        h(
          "button",
          {
            class: `nav-button${view === key ? " active" : ""}`,
            type: "button",
            "aria-current": view === key ? "page" : undefined,
            onClick: () => {
              setActionMessage("");
              setView(key);
            },
          },
          label,
        ),
      ),
    ),
    view === "now-playing" &&
      h(
        "main",
        { class: "now-playing" },
        h(
          "section",
          { class: "art-panel", "aria-label": "Album artwork" },
          playback.art_url && !artFailed
            ? h("img", {
                src: playback.art_url,
                alt: "",
                loading: "lazy",
                onError: () => setArtFailed(true),
              })
            : h(
                "div",
                { class: "art-placeholder", "data-testid": "art-placeholder" },
                h("span", null, "No artwork"),
              ),
          h("span", { class: "source-badge" }, sourceLabel(playback.source)),
        ),
        h(
          "section",
          { class: "playback-panel", "aria-live": "polite" },
          h(
            "p",
            { class: "status-line" },
            playback.state === "playing"
              ? "Now playing"
              : playback.state === "paused"
                ? "Paused"
                : "Ready",
          ),
          h("h1", { class: "track-title" }, playback.title || "Nothing playing"),
          h("p", { class: "artist" }, playback.artist || "Unknown artist"),
          h("p", { class: "album" }, playback.album || "Choose something to listen to"),
          h(
            "div",
            { class: "timeline" },
            h("input", {
              class: "range",
              "data-testid": "seek",
              type: "range",
              min: 0,
              max: duration > 0 ? duration : 1,
              step: 1,
              value: duration > 0 ? position : 0,
              disabled: !canSeek,
              "aria-label": "Seek",
              onInput: (event) => setSeekPreview(Number(event.currentTarget.value)),
              onPointerUp: sendSeek,
              onKeyUp: (event) => {
                if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                  sendSeek();
                }
              },
            }),
            h(
              "div",
              { class: "time-row" },
              h("span", null, formatTime(position)),
              h("span", null, duration > 0 ? formatTime(duration) : "--:--"),
            ),
          ),
          h(
            "div",
            { class: "controls", "aria-label": "Playback controls" },
            controlButton("Previous", "◀◀", maySend(playback, "prev", connected), () =>
              sendTransport("prev"),
            ),
            controlButton(
              playPauseLabel,
              playback.state === "playing" ? "Ⅱ" : "▶",
              maySend(playback, playPauseCapability, connected),
              () => sendTransport(playPauseCapability),
              true,
            ),
            controlButton("Next", "▶▶", maySend(playback, "next", connected), () =>
              sendTransport("next"),
            ),
            h(
              "label",
              { class: "volume-control" },
              h("span", { "aria-hidden": "true" }, "◖"),
              h("input", {
                class: "range",
                "data-testid": "volume",
                type: "range",
                min: 0,
                max: 100,
                value: volume,
                disabled: !canVolume,
                "aria-label": "Volume",
                onInput: (event) => previewVolume(event.currentTarget.value, false),
                onPointerUp: (event) => previewVolume(event.currentTarget.value, true),
                onKeyUp: (event) => {
                  if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                    previewVolume(event.currentTarget.value, true);
                  }
                },
              }),
            ),
          ),
          noAirPlayTransport &&
            h(
              "p",
              { class: "notice" },
              "Control playback from the originating phone or app.",
            ),
        ),
      ),
    view === "home" &&
      h(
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
            () => loadCollection("/api/spotify/recent", setRecent),
            performAction,
          ),
          collectionSection(
            "Playlists",
            homePlaylists,
            "playlists",
            () => loadCollection("/api/spotify/playlists", setHomePlaylists),
            performAction,
          ),
        ),
        actionMessage &&
          h("p", { class: "action-message", role: "alert" }, actionMessage),
      ),
    view === "library" &&
      h(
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
          () =>
            loadCollection(
              `/api/spotify/${libraryTab}`,
              libraryTab === "playlists" ? setLibraryPlaylists : setAlbums,
            ),
          performAction,
        ),
        actionMessage &&
          h("p", { class: "action-message", role: "alert" }, actionMessage),
      ),
    view === "search" &&
      h(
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
          searchResults(searchState.groups, performAction),
        actionMessage &&
          h("p", { class: "action-message", role: "alert" }, actionMessage),
        queueNotice &&
          h(
            "p",
            { class: "queue-notice", role: "status", "aria-live": "polite" },
            queueNotice,
          ),
      ),
    connection === "disconnected" &&
      h(
        "div",
        { class: "reconnect-overlay", role: "status" },
        h("p", null, "Reconnecting to playback..."),
      ),
    idleMode === "dimmed" &&
      h(
        "div",
        {
          ref: dimViewRef,
          class: "dim-view",
          "data-testid": "dim-view",
          role: "button",
          tabIndex: 0,
          "aria-label": "Wake Now Playing display",
          onPointerDown: wake,
          onKeyDown: wake,
        },
        h(
          "p",
          { class: "clock" },
          clock.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        ),
        h("p", { class: "wake-prompt" }, "Touch or press a key to wake"),
      ),
  );
}

function pageHeader(title, description) {
  return h(
    "header",
    { class: "page-header" },
    h("p", { class: "eyebrow" }, "Countertop collection"),
    h("h1", null, title),
    h("p", null, description),
  );
}

function statePanel(message, actionLabel, action) {
  return h(
    "div",
    { class: "state-panel" },
    h("p", null, message),
    actionLabel &&
      h(
        "button",
        {
          class: "retry-button",
          type: "button",
          "aria-label": actionLabel,
          onClick: action,
        },
        "Retry",
      ),
  );
}

function collectionSection(title, collection, stateName, retry, action) {
  let content = null;
  if (collection.status === "loading") {
    content = statePanel(`Loading ${stateName}...`);
  } else if (collection.status === "unavailable") {
    content = statePanel(`${title} are unavailable.`, `Retry ${stateName}`, retry);
  } else if (collection.status === "success" && collection.items.length === 0) {
    content = statePanel(`No ${stateName} found.`);
  } else if (collection.status === "success") {
    content = h(
      "div",
      { class: "card-grid" },
      collection.items.map((item) => browseCard(item, action)),
    );
  }

  return h(
    "section",
    { class: "collection-section", "aria-labelledby": `collection-${stateName}` },
    h("h2", { id: `collection-${stateName}` }, title),
    content,
  );
}

function browseCard(item, action, queue = false) {
  return h(
    "article",
    { class: "browse-card", key: item.uri },
    h(
      "button",
      {
        class: "card-play",
        type: "button",
        "aria-label": `Play ${item.name}`,
        onClick: () => action("play", item),
      },
      item.image
        ? h("img", { src: item.image, alt: "", loading: "lazy" })
        : h(
            "span",
            {
              class: "browse-art-placeholder",
              "data-testid": "browse-art-placeholder",
              "aria-hidden": "true",
            },
            "No art",
          ),
      h(
        "span",
        { class: "card-copy" },
        h("strong", null, item.name),
        h("span", null, item.subtitle || item.kind),
      ),
    ),
    queue &&
      h(
        "button",
        {
          class: "queue-button",
          type: "button",
          "aria-label": `Queue ${item.name}`,
          onClick: () => action("queue", item),
        },
        "Queue",
      ),
  );
}

function searchResults(groups, action) {
  const total = Object.values(groups).reduce((sum, items) => sum + items.length, 0);
  if (total === 0) return statePanel("No matches found.");
  return h(
    "div",
    { class: "search-results" },
    [
      ["tracks", "Tracks"],
      ["albums", "Albums"],
      ["playlists", "Playlists"],
    ].map(([key, title]) =>
      h(
        "section",
        { class: "collection-section", key },
        h("h2", null, title),
        groups[key].length === 0
          ? h("p", { class: "empty-group" }, `No ${key} found.`)
          : h(
              "div",
              { class: "card-grid" },
              groups[key].map((item) => browseCard(item, action, key === "tracks")),
            ),
      ),
    ),
  );
}

function controlButton(label, glyph, enabled, action, primary = false) {
  return h(
    "button",
    {
      class: `control-button${primary ? " primary" : ""}`,
      type: "button",
      disabled: !enabled,
      "aria-label": label,
      onClick: action,
    },
    h("span", { "aria-hidden": "true" }, glyph),
  );
}

render(h(App), document.getElementById("app"));
