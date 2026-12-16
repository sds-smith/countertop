import { safeText } from "./shared-helpers.js";

const IDENTITY = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;
const KINDS = new Set(["artist", "album", "song", "playlist"]);

function artwork(value) {
  return typeof value === "string" &&
    value.startsWith("/art/local/") &&
    !value.startsWith("//")
    ? value
    : null;
}

function normalizeItem(value) {
  if (
    !value ||
    typeof value !== "object" ||
    !IDENTITY.test(value.id) ||
    !KINDS.has(value.kind)
  ) {
    return null;
  }
  const name = safeText(value.name).trim();
  if (!name) return null;
  const item = {
    id: value.id,
    kind: value.kind,
    name,
    subtitle: safeText(value.subtitle) || null,
    image: artwork(value.image),
    source: "local",
  };
  if (value.kind === "song") {
    item.artist = safeText(value.artist) || "Unknown artist";
    item.album = safeText(value.album);
    item.duration_ms =
      Number.isInteger(value.duration_ms) && value.duration_ms >= 0
        ? value.duration_ms
        : null;
    item.available = true;
  }
  return item;
}

export function normalizeLocalItems(value) {
  if (!value || !Array.isArray(value.items)) return null;
  const items = value.items.map(normalizeItem);
  return items.every(Boolean) ? items : null;
}

export function normalizeLocalSearch(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const groups = {};
  for (const key of ["artists", "albums", "songs"]) {
    if (value[key] !== undefined && !Array.isArray(value[key])) return null;
    const items = normalizeLocalItems({
      items: Array.isArray(value[key]) ? value[key] : [],
    });
    if (items === null) return null;
    groups[key] = items.map((item) => ({ ...item, subtitle: item.subtitle ?? "" }));
  }
  return groups;
}

export function normalizeLocalCollection(value) {
  if (!value || typeof value !== "object") return null;
  const collection = normalizeItem(value.collection);
  const items = Array.isArray(value.items) ? value.items.map(normalizeItem) : null;
  const nextOffset =
    value.next_offset === null ||
    (Number.isInteger(value.next_offset) && value.next_offset >= 0)
      ? value.next_offset
      : undefined;
  if (!collection || !items?.every((item) => item?.kind === "song")) return null;
  if (nextOffset === undefined) return null;
  return { collection, items, nextOffset };
}

export function localCollectionPlayable(detail) {
  return detail?.status === "success" && !!detail.items?.length;
}

export function localPlayPayload(track, context = null) {
  if (!IDENTITY.test(track?.id)) return null;
  const payload = { track_id: track.id };
  if (context) {
    if (!["album", "playlist"].includes(context.kind) || !IDENTITY.test(context.id)) {
      return null;
    }
    payload.context_kind = context.kind;
    payload.context_id = context.id;
  }
  return payload;
}
