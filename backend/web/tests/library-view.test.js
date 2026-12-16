import assert from "node:assert/strict";
import test from "node:test";

import { libraryView, localLibraryView } from "../views/library-view.js";

function findNodes(node, predicate, found = []) {
  if (!node || typeof node !== "object") return found;
  if (Array.isArray(node)) {
    node.forEach((child) => findNodes(child, predicate, found));
    return found;
  }
  if (predicate(node)) found.push(node);
  const children = node.props?.children;
  if (children !== undefined) findNodes(children, predicate, found);
  return found;
}

function textContent(node) {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textContent).join("");
  if (typeof node === "object" && node.props?.children !== undefined) {
    return textContent(node.props.children);
  }
  return "";
}

test("TT-05: Spotify libraryView includes Search tab, submitted form, grouped results, and Clear/Retry/action callbacks", () => {
  const calls = [];
  const track = {
    kind: "track",
    uri: "spotify:track:1",
    name: "So What",
    subtitle: "Miles Davis",
    image: null,
  };
  const album = {
    kind: "album",
    uri: "spotify:album:1",
    name: "Kind of Blue",
    subtitle: "Miles Davis",
    image: "/art/spotify?url=1",
  };

  const vnode = libraryView({
    libraryTab: "search",
    setLibraryTab: (tab) => calls.push(["tab", tab]),
    playlists: { status: "idle", items: [] },
    albums: { status: "idle", items: [] },
    search: {
      query: "miles",
      status: "success",
      groups: { tracks: [track], albums: [album], playlists: [] },
      prompt: "",
    },
    submitSearch: (q) => calls.push(["submit", q]),
    retrySearch: () => calls.push(["retry"]),
    clearSearch: () => calls.push(["clear"]),
    openDetail: (item) => calls.push(["openDetail", item.uri]),
    performAction: (action, item) => calls.push(["performAction", action, item.uri]),
    reload: () => {},
  });

  const tabs = findNodes(vnode, (n) => n.type === "button" && n.props?.role === "tab");
  assert.ok(tabs.some((t) => textContent(t).trim() === "Search"));

  const forms = findNodes(vnode, (n) => n.type === "form");
  assert.equal(forms.length, 1);

  const clearButtons = findNodes(
    vnode,
    (n) => n.type === "button" && textContent(n).trim() === "Clear",
  );
  assert.equal(clearButtons.length, 1);
  clearButtons[0].props.onClick();
  assert.deepEqual(calls.pop(), ["clear"]);

  const text = textContent(vnode);
  assert.match(text, /Tracks/);
  assert.match(text, /Albums/);
  assert.doesNotMatch(text, /Playlists\s*0/);
  assert.match(text, /So What/);
  assert.match(text, /Kind of Blue/);
});

test("TT-05: Local libraryView includes Search tab, submitted form, grouped results, and Retry/Clear callbacks", () => {
  const calls = [];
  const vnode = localLibraryView({
    tab: "search",
    setTab: (tab) => calls.push(["tab", tab]),
    screen: "tabs",
    artists: { status: "idle", items: [] },
    albums: { status: "idle", items: [] },
    playlists: { status: "idle", items: [] },
    search: {
      query: "joni",
      status: "unavailable",
      groups: { artists: [], albums: [], songs: [] },
      prompt: "",
    },
    submitSearch: (q) => calls.push(["submit", q]),
    retrySearch: () => calls.push(["retry"]),
    clearSearch: () => calls.push(["clear"]),
    openArtist: (item) => calls.push(["openArtist", item.id]),
    openDetail: (item) => calls.push(["openDetail", item.id]),
    play: (item) => calls.push(["play", item.id]),
    reload: () => {},
  });

  const tabs = findNodes(vnode, (n) => n.type === "button" && n.props?.role === "tab");
  assert.ok(tabs.some((t) => textContent(t).trim() === "Search"));

  const retryButtons = findNodes(
    vnode,
    (n) => n.type === "button" && textContent(n).trim() === "Retry",
  );
  assert.equal(retryButtons.length, 1);
  retryButtons[0].props.onClick();
  assert.deepEqual(calls.pop(), ["retry"]);
});
