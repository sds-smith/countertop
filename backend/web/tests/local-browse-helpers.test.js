import assert from "node:assert/strict";
import test from "node:test";

import {
  localPlayPayload,
  normalizeLocalItems,
  normalizeLocalSearch,
} from "../helpers/local-browse-helpers.js";

test("normalizes local catalog items without Spotify identifiers", () => {
  const items = normalizeLocalItems({
    items: [
      {
        id: "album-1",
        kind: "album",
        name: "Blue",
        subtitle: "Joni Mitchell",
        image: "/art/local/cover-1",
      },
    ],
  });

  assert.deepEqual(items, [
    {
      id: "album-1",
      kind: "album",
      name: "Blue",
      subtitle: "Joni Mitchell",
      image: "/art/local/cover-1",
      source: "local",
    },
  ]);
  assert.equal("uri" in items[0], false);
});

test("rejects malformed and non-same-origin local artwork", () => {
  assert.equal(
    normalizeLocalItems({
      items: [{ id: "a", kind: "album", name: "A", image: "https://server/art" }],
    })[0].image,
    null,
  );
  assert.equal(normalizeLocalItems({ items: [{ id: "../a", kind: "album" }] }), null);
});

test("normalizes all standard local search groups", () => {
  const groups = normalizeLocalSearch({
    artists: [],
    albums: [],
    songs: [{ id: "song-1", kind: "song", name: "All I Want" }],
    playlists: [],
  });
  assert.deepEqual(Object.keys(groups), ["artists", "albums", "songs", "playlists"]);
  assert.equal(groups.songs[0].source, "local");
});

test("builds standalone and collection playback payloads from opaque ids", () => {
  assert.deepEqual(localPlayPayload({ id: "song-1" }), { track_id: "song-1" });
  assert.deepEqual(
    localPlayPayload(
      { id: "song-1" },
      { id: "album-1", kind: "album" },
    ),
    {
      track_id: "song-1",
      context_kind: "album",
      context_id: "album-1",
    },
  );
});
