import assert from "node:assert/strict";
import test from "node:test";

import {
  localCollectionPlayable,
  localPlayPayload,
  normalizeLocalItems,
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

test("builds standalone and collection playback payloads from opaque ids", () => {
  assert.deepEqual(localPlayPayload({ id: "song-1" }), { track_id: "song-1" });
  assert.deepEqual(
    localPlayPayload({ id: "song-1" }, { id: "album-1", kind: "album" }),
    {
      track_id: "song-1",
      context_kind: "album",
      context_id: "album-1",
    },
  );
});

test("localCollectionPlayable confirms a playable track only on success", () => {
  const song = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    available: true,
  };

  assert.equal(localCollectionPlayable({ status: "success", items: [song] }), true);
  // Empty collections are disabled, never playable.
  assert.equal(localCollectionPlayable({ status: "success", items: [] }), false);
  assert.equal(localCollectionPlayable({ status: "empty", items: [] }), false);
  assert.equal(localCollectionPlayable({ status: "loading", items: [] }), false);
  assert.equal(localCollectionPlayable({ status: "unavailable", items: [] }), false);
  assert.equal(localCollectionPlayable(null), false);
});
