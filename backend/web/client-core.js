export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
export const HEALTH_INTERVAL_MS = 15_000;
export const VOLUME_INTERVAL_MS = 200;

export const CAPABILITIES = ["play", "pause", "next", "prev", "seek", "volume"];

export function clamp(value, minimum, maximum) {
  const number = Number(value);
  if (!Number.isFinite(number)) return minimum;
  return Math.min(maximum, Math.max(minimum, number));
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

function safeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeArtUrl(value) {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/") && !path.startsWith("//") ? path : null;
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

export function idleModeAt(mode, playbackState, lastInteractionAt, now) {
  if (playbackState === "playing") return "active";
  if (mode === "dimmed") return "dimmed";
  return now - lastInteractionAt >= IDLE_TIMEOUT_MS ? "dimmed" : "active";
}

export function consumeWake(mode) {
  return { mode: "active", consumed: mode === "dimmed" };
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

export function formatTime(milliseconds) {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) return "--:--";
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
}
