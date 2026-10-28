export const EMPTY_COLLECTION = Object.freeze({
  status: "idle",
  items: Object.freeze([]),
  request: null,
});

export function normalizeBrowseImage(value) {
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/art/spotify?") && !path.startsWith("//") ? path : null;
}

export function normalizeSearchQuery(value) {
  return typeof value === "string" ? value.trim() : "";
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
