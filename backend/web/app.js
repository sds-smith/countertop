import { h, render } from "./vendor/preact.module.js";
import { useEffect, useRef, useState } from "./vendor/hooks.module.js";

import {
  HEALTH_INTERVAL_MS,
  consumeWake,
  currentProgress,
  formatTime,
  idleModeAt,
  maySend,
  normalizePlayback,
  reconnectDelay,
  releaseSeek,
  updateVolumeThrottle,
} from "./client-core.js";

const EMPTY_PLAYBACK = normalizePlayback({});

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

function App() {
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
  const playbackRef = useRef(playback);
  const connectedRef = useRef(false);
  const volumeThrottleRef = useRef(null);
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

  return h(
    "div",
    {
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
