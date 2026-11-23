import { useEffect, useRef, useState } from "preact/hooks";
import {
  EMPTY_PLAYBACK,
  HEALTH_INTERVAL_MS,
  nextPlaybackUpdate,
  normalizePlayback,
  reconnectDelay,
} from "../helpers/playback-helpers.js";

const RELEASE_ID_PATTERN = /^[a-f\d]{64}$/;
const releaseId = document.querySelector("[name=release-id]")?.content;

function websocketUrl() {
  const protocol = location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${location.host}/ws`;
}

export function playbackMessageUpdate(previous, receivedAt, data, now) {
  return nextPlaybackUpdate(previous, receivedAt, normalizePlayback(data), now);
}

export function usePlaybackConnection() {
  const [playback, setPlayback] = useState(EMPTY_PLAYBACK);
  const [receivedAt, setReceivedAt] = useState(null);
  const [connection, setConnection] = useState("connecting");
  const [spotifyAvailable, setSpotifyAvailable] = useState(null);
  const [localAvailability, setLocalAvailability] = useState(null);
  const playbackRef = useRef(playback);
  const receivedAtRef = useRef(receivedAt);
  const connectedRef = useRef(false);

  useEffect(() => {
    playbackRef.current = playback;
  }, [playback]);

  useEffect(() => {
    let stopped = false;
    let socket = null;
    let retryTimer = null;
    let attempt = 0;

    const connect = () => {
      if (stopped) return;
      socket = new WebSocket(websocketUrl());
      socket.onopen = () => {
        if (releaseId) {
          socket.send(JSON.stringify({ type: "release", release_id: releaseId }));
        }
      };
      socket.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (
            message?.type === "refresh" &&
            RELEASE_ID_PATTERN.test(message.release_id ?? "")
          ) {
            if (message.release_id === releaseId) return;
            if (window.sessionStorage[message.release_id]) return;
            window.sessionStorage[message.release_id] = "1";
            location.reload();
            return;
          }
          if (message?.type !== "state" || typeof message.data !== "object") return;
          const update = playbackMessageUpdate(
            playbackRef.current,
            receivedAtRef.current,
            message.data,
            performance.now(),
          );
          const state = update.state;
          playbackRef.current = state;
          receivedAtRef.current = update.receivedAt;
          connectedRef.current = true;
          setPlayback(state);
          setReceivedAt(update.receivedAt);
          setConnection("connected");
          attempt = 0;
        } catch {}
      };
      socket.onclose = () => {
        if (stopped) return;
        connectedRef.current = false;
        setConnection("disconnected");
        const delay = reconnectDelay(attempt);
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      };
      socket.onerror = () => socket.close();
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
          setLocalAvailability(health.local_library?.status ?? "unavailable");
        }
      } catch {
        if (active) {
          setSpotifyAvailable(false);
          setLocalAvailability("unavailable");
        }
      }
    };
    checkHealth();
    const timer = setInterval(checkHealth, HEALTH_INTERVAL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return {
    playback,
    playbackRef,
    receivedAt,
    connection,
    connectedRef,
    spotifyAvailable,
    localAvailability,
  };
}
