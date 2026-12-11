import assert from "node:assert/strict";
import test from "node:test";

import {
  collectionDetailView,
  localCollectionDetailView,
} from "../views/collection-detail-view.js";

const collection = {
  kind: "playlist",
  uri: "spotify:playlist:p",
  name: "Kitchen Mix",
  image: null,
};

const playable = {
  ordinal: 0,
  uri: "spotify:track:t",
  name: "Hard Sun",
  artist: "Eddie Vedder",
  duration_ms: 311_000,
  available: true,
};

const unavailable = {
  ordinal: 0,
  uri: null,
  name: "Unavailable",
  artist: "Unknown artist",
  duration_ms: null,
  available: false,
};

function findNodes(node, predicate, found = []) {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    node.forEach((child) => findNodes(child, predicate, found));
    return found;
  }
  if (predicate(node)) found.push(node);
  findNodes(node.props?.children, predicate, found);
  return found;
}

const findCollectionPlay = (node) =>
  findNodes(node, (v) => v.props?.class === "collection-play");

function renderSpotify(detail, overrides = {}) {
  return collectionDetailView(
    detail,
    false,
    () => {},
    () => {},
    () => {},
    () => {},
    () => {},
    overrides.onPlay ?? (() => {}),
    overrides.state ?? "ready",
    overrides.pending ?? false,
  );
}

test("spotify detail header renders an accessible collection Play button", () => {
  const detail = {
    status: "success",
    collection,
    items: [playable],
    origin: { view: "home", scrollY: 0 },
    pageStatus: "idle",
    nextOffset: null,
  };
  let played = false;
  const tree = renderSpotify(detail, { onPlay: () => (played = true) });
  const [button] = findCollectionPlay(tree);

  assert.ok(button, "collection Play button must render once the header is on screen");
  assert.equal(button.type, "button");
  assert.equal(button.props.type, "button");
  assert.equal(button.props["aria-label"], "Play Kitchen Mix");
  assert.equal(button.props.disabled, false);
  button.props.onClick();
  assert.equal(played, true);
});

test("spotify button is disabled until a playable track is confirmed", () => {
  const base = {
    status: "success",
    collection,
    items: [unavailable],
    origin: { view: "home", scrollY: 0 },
    pageStatus: "idle",
    nextOffset: 25,
  };
  let calls = 0;
  const tree = renderSpotify(base, {
    state: "disabled",
    onPlay: () => (calls += 1),
  });
  const [button] = findCollectionPlay(tree);
  assert.ok(button, "unconfirmed collections still show the button");
  assert.equal(button.props.disabled, true);

  const empty = renderSpotify(
    { ...base, status: "empty", items: [] },
    { state: "disabled" },
  );
  const [emptyButton] = findCollectionPlay(empty);
  assert.ok(emptyButton, "empty collections show the button, not hidden");
  assert.equal(emptyButton.props.disabled, true);
  assert.equal(calls, 0);
});

test("spotify button is disabled while a play request is pending", () => {
  const detail = {
    status: "success",
    collection,
    items: [playable],
    origin: { view: "home", scrollY: 0 },
    pageStatus: "idle",
    nextOffset: null,
  };
  const tree = renderSpotify(detail, { state: "ready", pending: true });
  const [button] = findCollectionPlay(tree);
  assert.ok(button);
  assert.equal(button.props.disabled, true);
});

test("spotify button is hidden only in loading and unavailable states", () => {
  const loading = renderSpotify({ status: "loading", origin: null });
  assert.equal(findCollectionPlay(loading).length, 0);

  const unavailableView = renderSpotify({ status: "unavailable", origin: null });
  assert.equal(findCollectionPlay(unavailableView).length, 0);
});

const localAlbum = {
  id: "album-1",
  kind: "album",
  name: "Blue",
  subtitle: "Joni Mitchell",
  image: "/art/local/cover-1",
};

const localSong = {
  id: "song-1",
  kind: "song",
  name: "All I Want",
  artist: "Joni Mitchell",
  album: "Blue",
  duration_ms: 212_000,
  available: true,
};

function renderLocal(detail, overrides = {}) {
  return localCollectionDetailView({
    detail,
    message: "",
    playPending: false,
    setScreen() {},
    play: overrides.play ?? (() => {}),
    ...overrides.hook,
  });
}

test("local detail header renders the same accessible collection Play button", () => {
  let played;
  const tree = renderLocal(
    { status: "success", collection: localAlbum, items: [localSong] },
    { play: (track, context) => (played = { track, context }) },
  );
  const [button] = findCollectionPlay(tree);

  assert.ok(button, "Local detail header must expose the collection Play button");
  assert.equal(button.props["aria-label"], "Play Blue");
  assert.equal(button.props.disabled, false);
  button.props.onClick();
  // The button plays the first track with the collection context.
  assert.deepEqual(played, { track: localSong, context: localAlbum });
});

test("local button is disabled for empty collections and while pending", () => {
  const empty = renderLocal({
    status: "success",
    collection: localAlbum,
    items: [],
  });
  const [emptyButton] = findCollectionPlay(empty);
  assert.ok(emptyButton, "empty local collection shows the button disabled");
  assert.equal(emptyButton.props.disabled, true);

  const pending = renderLocal(
    { status: "success", collection: localAlbum, items: [localSong] },
    { hook: { playPending: true } },
  );
  const [pendingButton] = findCollectionPlay(pending);
  assert.equal(pendingButton.props.disabled, true);
});

test("local button is hidden only in loading and unavailable states", () => {
  const loading = renderLocal({ status: "loading", items: [] });
  assert.equal(findCollectionPlay(loading).length, 0);

  const unavailableView = renderLocal({ status: "unavailable", items: [] });
  assert.equal(findCollectionPlay(unavailableView).length, 0);
});
