import assert from "node:assert/strict";
import test from "node:test";

import {
  EMPTY_DRILL_DOWN,
  beginDetailRequest,
  clearDetailState,
  completeDetailRequest,
  contextPlaybackOffset,
  failDetailRequest,
  normalizeCollectionPage,
  withPlaybackError,
} from "../helpers/detail-helpers.js";

const collectionPage = {
  collection: {
    kind: "playlist",
    uri: "spotify:playlist:p",
    name: "Kitchen Mix",
    image: "/art/spotify?url=approved",
  },
  items: [
    {
      ordinal: 0,
      uri: "spotify:track:t",
      name: "Hard Sun",
      artist: "Eddie Vedder",
      duration_ms: 311_000,
      available: true,
    },
    {
      ordinal: 1,
      uri: null,
      name: "Unavailable",
      artist: "Unknown artist",
      duration_ms: null,
      available: false,
    },
  ],
  next_offset: 25,
};

test("detail pages accept bounded safe records and same-origin artwork", () => {
  assert.deepEqual(normalizeCollectionPage(collectionPage), collectionPage);
  assert.deepEqual(
    normalizeCollectionPage({
      ...collectionPage,
      collection: {
        ...collectionPage.collection,
        image: "https://i.scdn.co/image/external",
      },
    }),
    {
      ...collectionPage,
      collection: { ...collectionPage.collection, image: null },
    },
  );
  assert.equal(
    normalizeCollectionPage({
      ...collectionPage,
      items: [
        ...collectionPage.items,
        { ...collectionPage.items[0], ordinal: 2, duration_ms: -1 },
      ],
    }),
    null,
  );
  assert.equal(
    normalizeCollectionPage({ ...collectionPage, items: new Array(26).fill(null) }),
    null,
  );
  assert.equal(
    normalizeCollectionPage({
      ...collectionPage,
      collection: { ...collectionPage.collection, uri: "spotify:track:t" },
    }),
    null,
  );
});

test("detail first-page transitions distinguish empty and unavailable entries", () => {
  const origin = { view: "home", scrollY: 120 };
  const loading = beginDetailRequest(EMPTY_DRILL_DOWN, {
    kind: "playlist",
    id: "p",
    offset: 0,
    origin,
  });
  assert.equal(loading.status, "loading");
  assert.deepEqual(loading.origin, origin);

  const success = completeDetailRequest(loading, collectionPage);
  assert.equal(success.status, "success");
  assert.equal(success.items.length, 2);
  assert.equal(success.nextOffset, 25);

  const unavailableOnly = completeDetailRequest(loading, {
    ...collectionPage,
    items: [{ ...collectionPage.items[1], ordinal: 0 }],
    next_offset: null,
  });
  assert.equal(unavailableOnly.status, "success");

  const empty = completeDetailRequest(loading, {
    ...collectionPage,
    items: [],
    next_offset: null,
  });
  assert.equal(empty.status, "empty");
  assert.equal(failDetailRequest(loading).status, "unavailable");
});

test("detail append is immutable, guarded while pending, and retryable", () => {
  const firstLoading = beginDetailRequest(EMPTY_DRILL_DOWN, {
    kind: "playlist",
    id: "p",
    offset: 0,
    origin: { view: "search", scrollY: 40 },
  });
  const first = completeDetailRequest(firstLoading, collectionPage);
  const pageLoading = beginDetailRequest(first, {
    kind: "playlist",
    id: "p",
    offset: 25,
  });
  assert.equal(pageLoading.pageStatus, "loading");
  assert.strictEqual(
    beginDetailRequest(pageLoading, {
      kind: "playlist",
      id: "p",
      offset: 25,
    }),
    pageLoading,
  );

  const failed = failDetailRequest(pageLoading);
  assert.equal(failed.pageStatus, "error");
  assert.deepEqual(failed.items, collectionPage.items);
  const retrying = beginDetailRequest(failed, failed.request);
  const appended = completeDetailRequest(retrying, {
    ...collectionPage,
    items: [{ ...collectionPage.items[0], ordinal: 25, name: "Society" }],
    next_offset: null,
  });
  assert.deepEqual(
    appended.items.map((item) => item.ordinal),
    [0, 1, 25],
  );
  assert.equal(appended.nextOffset, null);
  assert.equal(appended.pageStatus, "idle");
  assert.deepEqual(first.items, collectionPage.items);
});

test("detail playback errors preserve rows and Back clears one visit", () => {
  const loading = beginDetailRequest(EMPTY_DRILL_DOWN, {
    kind: "album",
    id: "a",
    offset: 0,
    origin: { view: "library", scrollY: 88 },
  });
  const detail = completeDetailRequest(loading, {
    ...collectionPage,
    collection: {
      ...collectionPage.collection,
      kind: "album",
      uri: "spotify:album:a",
    },
  });
  const failed = withPlaybackError(detail, "Could not start playback. Try again.");

  assert.deepEqual(failed.items, detail.items);
  assert.equal(failed.playbackError, "Could not start playback. Try again.");
  assert.deepEqual(clearDetailState(), {
    ...EMPTY_DRILL_DOWN,
    items: [],
  });
});

test("context playback offset counts only playable preceding entries", () => {
  const items = [
    collectionPage.items[0],
    collectionPage.items[1],
    {
      ...collectionPage.items[0],
      ordinal: 2,
      uri: "spotify:track:next",
      name: "Next",
    },
  ];

  assert.equal(contextPlaybackOffset(items, items[0]), 0);
  assert.equal(contextPlaybackOffset(items, items[2]), 1);
});
