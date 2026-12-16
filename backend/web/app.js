import { h, render } from "preact";
import { useEffect, useState } from "preact/hooks";

import { usePlaybackConnection } from "./hooks/use-playback-connection.js";
import { useTransportControls } from "./hooks/use-transport-controls.js";
import { useIdleMode } from "./hooks/use-idle-mode.js";
import { useBrowseCollections } from "./hooks/use-browse-collections.js";
import { useCollectionDetail } from "./hooks/use-collection-detail.js";
import { useLocalBrowse } from "./hooks/use-local-browse.js";
import { deriveHomeSources } from "./helpers/playback-helpers.js";
import { nowPlayingView } from "./views/now-playing-view.js";
import { idleOverlayView } from "./views/idle-overlay-view.js";
import { navigationView } from "./views/navigation-view.js";
import { homeView } from "./views/home-view.js";
import { libraryView, localLibraryView } from "./views/library-view.js";
import {
  collectionDetailView,
  localCollectionDetailView,
} from "./views/collection-detail-view.js";

const VIEWS = [
  ["home", "Home"],
  ["now-playing", "Now Playing"],
  ["library", "Spotify"],
  ["local", "Local"],
];

function App() {
  const [view, setView] = useState("home");
  const conn = usePlaybackConnection();
  const idle = useIdleMode(conn.playback.state);
  const connected = conn.connection === "connected";
  const transport = useTransportControls({ ...conn, connected, now: idle.now });
  const [artFailed, setArtFailed] = useState(false);

  useEffect(() => setArtFailed(false), [conn.playback.art_url]);

  const browse = useBrowseCollections({ view, setView });
  const detailHook = useCollectionDetail({
    view,
    setView,
    setActionMessage: browse.setActionMessage,
  });
  const browseProps = { ...browse, openDetail: detailHook.openDetail };
  const local = useLocalBrowse({ view, setView });

  return h(
    "div",
    {
      class: "app-shell",
      onPointerDownCapture: idle.recordInteraction,
      onKeyDownCapture: idle.recordInteraction,
    },
    conn.spotifyAvailable === false &&
      h(
        "div",
        { class: "health-banner", role: "status" },
        "Spotify playback is unavailable",
      ),
    view === "local" &&
      conn.localAvailability === "unavailable" &&
      h(
        "div",
        { class: "health-banner local-health", role: "status" },
        "Local library is unavailable",
      ),
    view !== "detail" &&
      navigationView({
        views: VIEWS,
        view,
        onSelect: (key) => {
          browse.setActionMessage("");
          setView(key);
        },
      }),
    view === "now-playing" &&
      nowPlayingView({
        ...transport,
        playback: conn.playback,
        connected,
        artFailed,
        onArtError: () => setArtFailed(true),
      }),
    view === "home" &&
      homeView({
        ...browseProps,
        playback: conn.playback,
        sources: deriveHomeSources(conn.spotifyAvailable, conn.localAvailability),
        onOpenNowPlaying: () => setView("now-playing"),
        onSelectSource: setView,
        localAvailable: conn.localAvailability === "available",
      }),
    view === "library" &&
      libraryView({ ...browseProps, queueNotice: browse.queueNotice }),
    view === "local" && local.screen !== "detail" && localLibraryView(local),
    view === "local" && local.screen === "detail" && localCollectionDetailView(local),
    view === "detail" &&
      collectionDetailView(
        detailHook.detail,
        detailHook.detailArtFailed,
        detailHook.onDetailArtError,
        detailHook.backFromDetail,
        detailHook.loadMoreDetail,
        detailHook.retryDetail,
        detailHook.playDetailEntry,
        detailHook.playDetailCollection,
        detailHook.collectionPlayState,
        detailHook.collectionPlayPending,
      ),
    h(
      "button",
      {
        class: "retry-button reload-display-control",
        type: "button",
        "aria-label": "Reload display",
        onClick: () => location.reload(),
      },
      "↻",
    ),
    conn.connection === "disconnected" &&
      h(
        "div",
        { class: "reconnect-overlay", role: "status" },
        h("p", null, "Reconnecting to playback..."),
      ),
    idle.idleMode === "dimmed" && idleOverlayView({ ...idle, onWake: idle.wake }),
  );
}

const mountNode = document.getElementById("app");
mountNode.replaceChildren();
render(h(App), mountNode);
