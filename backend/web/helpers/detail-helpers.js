import { safeText } from "./shared-helpers.js";
import { normalizeBrowseImage } from "./browse-helpers.js";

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

const COLLECTION_URI_PATTERN = /^spotify:(playlist|album):([A-Za-z0-9]+)$/;

export function parseCollectionUri(uri) {
  const match = typeof uri === "string" ? uri.match(COLLECTION_URI_PATTERN) : null;
  return match ? { kind: match[1], id: match[2] } : null;
}

function normalizeCollection(value) {
  if (!value || typeof value !== "object") return null;
  const parsed = parseCollectionUri(value.uri);
  if (!parsed || value.kind !== parsed.kind) return null;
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

export function firstPlayableEntry(items) {
  return items?.find?.((item) => item?.available) ?? null;
}

export function collectionPlayState(detail) {
  if (
    !detail?.collection ||
    (detail.status !== "success" && detail.status !== "empty")
  ) {
    return "hidden";
  }
  return firstPlayableEntry(detail.items) ? "ready" : "disabled";
}

export function collectionPlaybackOffset(items) {
  return contextPlaybackOffset(items, firstPlayableEntry(items));
}

export function clearDetailState() {
  return { ...EMPTY_DRILL_DOWN, items: [] };
}
