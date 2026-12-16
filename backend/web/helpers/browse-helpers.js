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

function normalizeRecentImage(value) {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string") return null;
  const path = value.trim();
  return path.startsWith("/art/") && !path.startsWith("//") ? path : null;
}

function normalizeRecentReplay(source, value) {
  if (source === "airplay") return value === null ? null : undefined;
  if (source === "mpd" && value === null) return null;
  if (!value || typeof value !== "object") return undefined;
  if (
    source === "spotify" &&
    value.kind === "spotify" &&
    /^spotify:track:[A-Za-z0-9]+$/.test(value.uri)
  ) {
    return { kind: "spotify", uri: value.uri };
  }
  const contextPaired =
    (value.context_kind === null && value.context_id === null) ||
    (["album", "playlist"].includes(value.context_kind) &&
      typeof value.context_id === "string" &&
      /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value.context_id));
  if (
    source === "mpd" &&
    value.kind === "local" &&
    typeof value.track_id === "string" &&
    /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(value.track_id) &&
    contextPaired
  ) {
    return {
      kind: "local",
      track_id: value.track_id,
      context_kind: value.context_kind,
      context_id: value.context_id,
    };
  }
  return undefined;
}

export function normalizeHomeRecent(value) {
  if (!Array.isArray(value) || value.length > 30) return null;
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const source = item.source;
    const image = normalizeRecentImage(item.image);
    const replay = normalizeRecentReplay(source, item.replay);
    if (
      !["spotify", "mpd", "airplay"].includes(source) ||
      typeof item.event_id !== "string" ||
      !item.event_id.trim() ||
      typeof item.played_at !== "string" ||
      !Number.isFinite(Date.parse(item.played_at)) ||
      (item.image !== null && item.image !== undefined && image === null) ||
      replay === undefined
    ) {
      return [];
    }
    const title =
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : "Unknown track";
    const artist =
      typeof item.artist === "string" && item.artist.trim()
        ? item.artist.trim()
        : "Unknown artist";
    return [
      {
        event_id: item.event_id,
        source,
        played_at: item.played_at,
        title,
        artist,
        album:
          typeof item.album === "string" && item.album.trim()
            ? item.album.trim()
            : null,
        image,
        replay,
        kind: "recent",
        uri: item.event_id,
        name: title,
        subtitle: artist,
      },
    ];
  });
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

export function normalizeSpotifySearch(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const groups = {};
  for (const [key, kind] of [
    ["tracks", "track"],
    ["albums", "album"],
    ["playlists", "playlist"],
  ]) {
    if (value[key] !== undefined && !Array.isArray(value[key])) return null;
    const items = normalizeBrowseItems(Array.isArray(value[key]) ? value[key] : []);
    if (items === null) return null;
    groups[key] = items.filter((item) => item.kind === kind);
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
