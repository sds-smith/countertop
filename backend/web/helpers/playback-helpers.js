import { clamp, safeText } from "./shared-helpers.js";

export const HEALTH_INTERVAL_MS = 15_000;
export const VOLUME_INTERVAL_MS = 200;
export const CAPABILITIES = ["play", "pause", "next", "prev", "seek", "volume"];
export const SOURCE_LABELS = Object.freeze({
  spotify: "Spotify",
  mpd: "Local",
  airplay: "AirPlay",
});

export function deriveHomeSources(spotifyAvailable, localAvailability) {
  return [
    {
      id: "spotify",
      label: SOURCE_LABELS.spotify,
      availability: spotifyAvailable === true ? "available" : "unavailable",
      destination: "library",
      enabled: spotifyAvailable === true,
    },
    {
      id: "airplay",
      label: SOURCE_LABELS.airplay,
      availability: "playback-only",
      destination: null,
      enabled: false,
    },
    {
      id: "local",
      label: SOURCE_LABELS.mpd,
      availability: localAvailability === "available" ? "available" : "unavailable",
      destination: "local",
      enabled: localAvailability === "available",
    },
  ];
}

export function normalizeCapabilities(value = {}) {
  return Object.fromEntries(
    CAPABILITIES.map((capability) => [capability, value?.[capability] === true]),
  );
}

export function clampProgress(position, duration) {
  const safePosition = Math.max(
    0,
    Number.isFinite(Number(position)) ? Number(position) : 0,
  );
  if (duration === null || duration === undefined) return safePosition;
  const safeDuration = Math.max(
    0,
    Number.isFinite(Number(duration)) ? Number(duration) : 0,
  );
  return Math.min(safePosition, safeDuration);
}

function normalizeArtUrl(value) {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/") && !path.startsWith("//") ? path : null;
}

export function normalizePlayback(value = {}) {
  const duration =
    value.duration_ms === null || value.duration_ms === undefined
      ? null
      : Math.max(0, Math.round(Number(value.duration_ms) || 0));
  const playbackState = ["playing", "paused", "stopped"].includes(value.state)
    ? value.state
    : "stopped";
  const volume =
    value.volume === null || value.volume === undefined
      ? null
      : Math.round(clamp(value.volume, 0, 100));

  return {
    source: safeText(value.source),
    state: playbackState,
    title: safeText(value.title),
    artist: safeText(value.artist),
    album: safeText(value.album),
    art_url: normalizeArtUrl(value.art_url),
    position_ms: Math.round(clampProgress(value.position_ms, duration)),
    duration_ms: duration,
    volume,
    can: normalizeCapabilities(value.can),
  };
}

export function currentProgress(state, receivedAt, now, connected) {
  const elapsed =
    connected && state.state === "playing" && receivedAt !== null
      ? Math.max(0, now - receivedAt)
      : 0;
  return clampProgress(state.position_ms + elapsed, state.duration_ms);
}

export function reconnectDelay(attempt) {
  if (attempt <= 0) return 0;
  return Math.min(5_000, 250 * 2 ** (attempt - 1));
}

export function maySend(state, capability, connected) {
  return connected && state.can[capability] === true;
}

export function releaseSeek(value, duration) {
  if (!Number.isFinite(duration) || duration <= 0) return null;
  return Math.round(clamp(value, 0, duration));
}

export function updateVolumeThrottle(state, value, now, final) {
  const nextValue = Math.round(clamp(value, 0, 100));
  const mayEmit =
    final || state === null || now - state.lastSentAt >= VOLUME_INTERVAL_MS;
  return {
    state: mayEmit ? { lastSentAt: now, lastSentValue: nextValue } : state,
    value: mayEmit ? nextValue : null,
  };
}

export const EMPTY_PLAYBACK = normalizePlayback({});
