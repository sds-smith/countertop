import assert from "node:assert/strict";
import test from "node:test";
import { h, render } from "preact";

function fakeNode(tag) {
  return {
    nodeName: tag,
    childNodes: [],
    children: [],
    style: {},
    appendChild(child) {
      this.childNodes.push(child);
      child.parentNode = this;
      return child;
    },
    insertBefore(child) {
      this.childNodes.push(child);
      child.parentNode = this;
      return child;
    },
    removeChild(child) {
      const index = this.childNodes.indexOf(child);
      if (index >= 0) this.childNodes.splice(index, 1);
      return child;
    },
    setAttribute(name, value) {
      this[name] = value;
    },
    removeAttribute(name) {
      delete this[name];
    },
    addEventListener() {},
    removeEventListener() {},
    get firstChild() {
      return this.childNodes[0] ?? null;
    },
    data: "",
    localName: tag,
  };
}

globalThis.document = {
  createElement: fakeNode,
  createElementNS: (_ns, tag) => fakeNode(tag),
  createTextNode(text) {
    return { nodeType: 3, data: String(text) };
  },
};

const { useBrowseCollections } = await import("../hooks/use-browse-collections.js");

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function mountHook(initialView = "spotify") {
  let latest;
  const container = fakeNode("div");
  function Harness({ view }) {
    latest = useBrowseCollections({ view, setView: () => {} });
    return h("div");
  }
  render(h(Harness, { view: initialView }), container);
  return {
    get: () => latest,
    rerender: (view) => render(h(Harness, { view }), container),
    unmount: () => render(null, container),
  };
}

test("TT-03: Spotify search trims, prompts on whitespace, handles loading/empty/unavailable/retry/clear, and ignores stale responses", async (t) => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const pending = [];
  globalThis.fetch = (url) => {
    calls.push(String(url));
    return new Promise((resolve, reject) => {
      pending.push({ resolve, reject });
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const hook = mountHook("spotify");
  t.after(() => hook.unmount());
  await flush();
  calls.length = 0;

  // Whitespace-only submit: no fetch, sets prompt
  hook.get().submitSearch("   ");
  await flush();
  assert.equal(calls.length, 0);
  assert.ok(hook.get().search.prompt.length > 0);
  assert.equal(hook.get().search.status, "idle");

  // Valid submit: trims and fetches
  hook.get().submitSearch("  blue  ");
  await flush();
  assert.equal(calls.length, 1);
  assert.equal(calls[0], "/api/spotify/search?q=blue");
  assert.equal(hook.get().search.status, "loading");
  assert.equal(hook.get().search.query, "blue");

  // Stale response test: submit a second query before first resolves
  hook.get().submitSearch("kind");
  await flush();
  assert.equal(calls.length, 2);
  assert.equal(calls[1], "/api/spotify/search?q=kind");

  // Resolve first (stale) request -> must not overwrite "kind"
  pending[0].resolve({
    ok: true,
    json: async () => ({
      tracks: [
        {
          kind: "track",
          uri: "spotify:track:old",
          name: "Old",
          subtitle: "A",
          image: null,
        },
      ],
      albums: [],
      playlists: [],
    }),
  });
  await flush();
  assert.equal(hook.get().search.query, "kind");
  assert.equal(hook.get().search.status, "loading");

  // Resolve second request with empty groups -> success with empty groups
  pending[1].resolve({
    ok: true,
    json: async () => ({ tracks: [], albums: [], playlists: [] }),
  });
  await flush();
  assert.equal(hook.get().search.status, "success");
  assert.deepEqual(hook.get().search.groups, { tracks: [], albums: [], playlists: [] });

  // Unavailable + Retry
  hook.get().submitSearch("miles");
  await flush();
  pending[2].resolve({
    ok: false,
    status: 502,
    json: async () => ({ detail: "secret" }),
  });
  await flush();
  assert.equal(hook.get().search.status, "unavailable");

  hook.get().retrySearch();
  await flush();
  assert.equal(calls[3], "/api/spotify/search?q=miles");
  pending[3].resolve({
    ok: true,
    json: async () => ({
      tracks: [
        {
          kind: "track",
          uri: "spotify:track:1",
          name: "So What",
          subtitle: "Miles",
          image: null,
        },
      ],
      albums: [],
      playlists: [],
    }),
  });
  await flush();
  assert.equal(hook.get().search.status, "success");
  assert.equal(hook.get().search.groups.tracks.length, 1);

  // Retention across view change
  hook.rerender("now-playing");
  await flush();
  hook.rerender("spotify");
  await flush();
  assert.equal(hook.get().search.query, "miles");
  assert.equal(hook.get().search.groups.tracks.length, 1);

  // Clear resets state
  hook.get().clearSearch();
  await flush();
  assert.equal(hook.get().search.status, "idle");
  assert.equal(hook.get().search.query, "");
  assert.deepEqual(hook.get().search.groups, { tracks: [], albums: [], playlists: [] });
});
