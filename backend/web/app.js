import { h, render } from "./vendor/preact.module.js";
import { useEffect, useState } from "./vendor/hooks.module.js";

import { usePlaybackConnection } from "./hooks/use-playback-connection.js";
import { useTransportControls } from "./hooks/use-transport-controls.js";
import { useIdleMode } from "./hooks/use-idle-mode.js";
import { useBrowseCollections } from "./hooks/use-browse-collections.js";
import { useCollectionDetail } from "./hooks/use-collection-detail.js";
import { nowPlayingView } from "./views/now-playing-view.js";
import { idleOverlayView } from "./views/idle-overlay-view.js";
import { navigationView } from "./views/navigation-view.js";
import { homeView } from "./views/home-view.js";
import { libraryView } from "./views/library-view.js";
import { searchView } from "./views/search-view.js";
import { collectionDetailView } from "./views/collection-detail-view.js";

const VIEWS = [
  ["now-playing", "Now Playing"],
  ["home", "Home"],
  ["library", "Library"],
  ["search", "Search"],
];

function App() {
  const [view, setView] = useState("now-playing");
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
    view === "home" && homeView(browseProps),
    view === "library" && libraryView(browseProps),
    view === "search" && searchView(browseProps),
    view === "detail" &&
      collectionDetailView(
        detailHook.detail,
        detailHook.detailArtFailed,
        detailHook.onDetailArtError,
        detailHook.backFromDetail,
        detailHook.loadMoreDetail,
        detailHook.retryDetail,
        detailHook.playDetailEntry,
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

render(h(App), document.getElementById("app"));
