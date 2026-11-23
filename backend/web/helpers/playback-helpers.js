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
      id: "local",
      label: SOURCE_LABELS.mpd,
      availability: localAvailability === "available" ? "available" : "unavailable",
      destination: "local",
      enabled: localAvailability === "available",
    },
    {
      id: "airplay",
      label: SOURCE_LABELS.airplay,
      availability: "playback-only",
      destination: null,
      enabled: false,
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

export function rangeFillPercent(value, minimum, maximum) {
  const numericValue = Number(value);
  const numericMinimum = Number(minimum);
  const numericMaximum = Number(maximum);
  if (
    !Number.isFinite(numericValue) ||
    !Number.isFinite(numericMinimum) ||
    !Number.isFinite(numericMaximum) ||
    numericMaximum <= numericMinimum
  ) {
    return 0;
  }
  return (
    ((clamp(numericValue, numericMinimum, numericMaximum) - numericMinimum) /
      (numericMaximum - numericMinimum)) *
    100
  );
}

function normalizeArtUrl(value) {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/") && !path.startsWith("//") ? path : null;
}

function normalizeRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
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
    position_revision: normalizeRevision(value.position_revision),
    track_revision: normalizeRevision(value.track_revision),
    track_id:
      typeof value.track_id === "string" && value.track_id.trim()
        ? value.track_id.trim()
        : null,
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

export function nextPlaybackUpdate(previous, receivedAt, incoming, now) {
  if (previous === null || receivedAt === null) {
    return { state: incoming, receivedAt: now };
  }

  if (incoming.position_revision > previous.position_revision) {
    return { state: incoming, receivedAt: now };
  }

  if (incoming.track_revision !== previous.track_revision) {
    return {
      state: { ...incoming, position_ms: 0 },
      receivedAt: now,
    };
  }

  if (incoming.state !== previous.state) {
    return {
      state: {
        ...incoming,
        position_ms: Math.round(currentProgress(previous, receivedAt, now, true)),
      },
      receivedAt: now,
    };
  }

  return {
    state: { ...incoming, position_ms: previous.position_ms },
    receivedAt,
  };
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
