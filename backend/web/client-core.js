export const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
export const HEALTH_INTERVAL_MS = 15_000;
export const VOLUME_INTERVAL_MS = 200;

export const CAPABILITIES = ["play", "pause", "next", "prev", "seek", "volume"];
export const EMPTY_COLLECTION = Object.freeze({
  status: "idle",
  items: Object.freeze([]),
  request: null,
});
export const EMPTY_DRILL_DOWN = Object.freeze({
  origin: null,
  collection: null,
  items: Object.freeze([]),
  nextOffset: null,
  status: "idle",
  pageStatus: "idle",
  playbackError: null,
  request: null,
});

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

export function normalizeSearchQuery(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeBrowseImage(value) {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/art/spotify?") && !path.startsWith("//") ? path : null;
}

function normalizeCollection(value) {
  if (!value || typeof value !== "object") return null;
  const match =
    typeof value.uri === "string"
      ? value.uri.match(/^spotify:(playlist|album):([A-Za-z0-9]+)$/)
      : null;
  if (!match || value.kind !== match[1]) return null;
  return {
    kind: value.kind,
    uri: value.uri,
    name: safeText(value.name) || "Unknown collection",
    image: normalizeBrowseImage(value.image),
  };
}

function normalizeCollectionEntry(value) {
  if (
    !value ||
    typeof value !== "object" ||
    !Number.isInteger(value.ordinal) ||
    value.ordinal < 0 ||
    typeof value.available !== "boolean" ||
    typeof value.name !== "string" ||
    typeof value.artist !== "string" ||
    (value.duration_ms !== null &&
      (!Number.isInteger(value.duration_ms) || value.duration_ms < 0))
  ) {
    return null;
  }
  const uri =
    typeof value.uri === "string" && /^spotify:track:[A-Za-z0-9]+$/.test(value.uri)
      ? value.uri
      : null;
  if ((value.available && uri === null) || (!value.available && value.uri !== null)) {
    return null;
  }
  return {
    ordinal: value.ordinal,
    uri,
    name: safeText(value.name) || (value.available ? "Unknown track" : "Unavailable"),
    artist: safeText(value.artist) || "Unknown artist",
    duration_ms: value.duration_ms,
    available: value.available,
  };
}

export function normalizeCollectionPage(value) {
  if (
    !value ||
    typeof value !== "object" ||
    !Array.isArray(value.items) ||
    value.items.length > 25 ||
    (value.next_offset !== null &&
      (!Number.isInteger(value.next_offset) || value.next_offset < 0))
  ) {
    return null;
  }
  const collection = normalizeCollection(value.collection);
  if (collection === null) return null;
  const items = value.items.map(normalizeCollectionEntry);
  if (items.some((item) => item === null)) return null;
  return {
    collection,
    items,
    next_offset: value.next_offset,
  };
}

export function beginDetailRequest(detail, request) {
  if (detail.pageStatus === "loading" || detail.status === "loading") return detail;
  if (request.offset === 0) {
    return {
      ...EMPTY_DRILL_DOWN,
      items: [],
      origin: request.origin ?? detail.origin,
      status: "loading",
      request,
    };
  }
  return {
    ...detail,
    pageStatus: "loading",
    playbackError: null,
    request,
  };
}

export function completeDetailRequest(detail, page) {
  const firstPage = detail.request?.offset === 0;
  if (firstPage) {
    return {
      ...detail,
      collection: page.collection,
      items: page.items,
      nextOffset: page.next_offset,
      status: page.items.length === 0 ? "empty" : "success",
      pageStatus: "idle",
      request: null,
    };
  }
  const ordinals = new Set(detail.items.map((item) => item.ordinal));
  return {
    ...detail,
    items: [
      ...detail.items,
      ...page.items.filter((item) => !ordinals.has(item.ordinal)),
    ],
    nextOffset: page.next_offset,
    pageStatus: "idle",
    request: null,
  };
}

export function failDetailRequest(detail) {
  if (detail.request?.offset === 0) {
    return {
      ...detail,
      status: "unavailable",
      pageStatus: "idle",
    };
  }
  return {
    ...detail,
    pageStatus: "error",
  };
}

export function withPlaybackError(detail, message = null) {
  return { ...detail, playbackError: message };
}

export function contextPlaybackOffset(items, entry) {
  if (!Array.isArray(items) || !entry?.available) return 0;
  return items.filter((item) => item.available && item.ordinal < entry.ordinal).length;
}

export function clearDetailState() {
  return { ...EMPTY_DRILL_DOWN, items: [] };
}

export function normalizeBrowseItems(value) {
  if (!Array.isArray(value)) return null;
  return value
    .slice(0, 50)
    .filter(
      (item) =>
        item &&
        ["track", "album", "playlist"].includes(item.kind) &&
        typeof item.uri === "string" &&
        item.uri.length > 0 &&
        typeof item.name === "string" &&
        item.name.length > 0,
    )
    .map((item) => ({
      kind: item.kind,
      uri: item.uri,
      name: item.name,
      subtitle: typeof item.subtitle === "string" ? item.subtitle : null,
      image: normalizeBrowseImage(item.image),
    }));
}

export function normalizeSearchResponse(value) {
  if (!value || typeof value !== "object") return null;
  const groups = {};
  for (const key of ["tracks", "albums", "playlists"]) {
    const items = normalizeBrowseItems(value[key]);
    if (items === null) return null;
    groups[key] = items.slice(0, 10);
  }
  return groups;
}

export function beginCollectionRequest(collection, request) {
  return {
    status: "loading",
    items: collection?.items ?? [],
    request,
  };
}

export function completeCollectionRequest(collection, items) {
  return {
    status: "success",
    items,
    request: collection.request,
  };
}

export function failCollectionRequest(collection) {
  return {
    status: "unavailable",
    items: [],
    request: collection.request,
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
