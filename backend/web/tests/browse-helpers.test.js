import assert from "node:assert/strict";
import test from "node:test";

import {
  beginCollectionRequest,
  completeCollectionRequest,
  failCollectionRequest,
  normalizeBrowseItems,
  normalizeSearchQuery,
  normalizeSearchResponse,
} from "../helpers/browse-helpers.js";

const browseItem = {
  kind: "track",
  uri: "spotify:track:t",
  name: "Song",
  subtitle: "Artist",
  image: "/art/spotify?url=approved",
};

test("search queries trim whitespace without changing meaningful casing", () => {
  assert.equal(normalizeSearchQuery("  Blue Train  "), "Blue Train");
  assert.equal(normalizeSearchQuery(" \n\t "), "");
  assert.equal(normalizeSearchQuery(null), "");
});

test("browse items accept only complete records and same-origin artwork", () => {
  assert.deepEqual(normalizeBrowseItems([browseItem]), [browseItem]);
  assert.deepEqual(
    normalizeBrowseItems([
      { ...browseItem, image: "https://i.scdn.co/image/external" },
      { ...browseItem, uri: "" },
      null,
    ]),
    [{ ...browseItem, image: null }],
  );
  assert.equal(normalizeBrowseItems({ items: [] }), null);
});

test("search response validates all three bounded groups", () => {
  assert.deepEqual(
    normalizeSearchResponse({
      tracks: [browseItem],
      albums: [{ ...browseItem, kind: "album", uri: "spotify:album:a" }],
      playlists: [],
    }),
    {
      tracks: [browseItem],
      albums: [{ ...browseItem, kind: "album", uri: "spotify:album:a" }],
      playlists: [],
    },
  );
  assert.equal(normalizeSearchResponse({ tracks: [] }), null);
});

test("collection state transitions are immutable and bounded", () => {
  const idle = { status: "idle", items: [], request: null };
  const loading = beginCollectionRequest(idle, { path: "/api/spotify/recent" });
  assert.deepEqual(loading, {
    status: "loading",
    items: [],
    request: { path: "/api/spotify/recent" },
  });
  assert.deepEqual(idle, { status: "idle", items: [], request: null });
  assert.deepEqual(completeCollectionRequest(loading, [browseItem]), {
    status: "success",
    items: [browseItem],
    request: { path: "/api/spotify/recent" },
  });
  assert.deepEqual(failCollectionRequest(loading), {
    status: "unavailable",
    items: [],
    request: { path: "/api/spotify/recent" },
  });
});
