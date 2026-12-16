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

const { useLocalBrowse } = await import("../hooks/use-local-browse.js");

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function mountHook(initialView = "local") {
  let latest;
  const container = fakeNode("div");
  function Harness({ view }) {
    latest = useLocalBrowse({ view, setView: () => {} });
    return h("div");
  }
  render(h(Harness, { view: initialView }), container);
  return {
    get: () => latest,
    rerender: (view) => render(h(Harness, { view }), container),
    unmount: () => render(null, container),
  };
}

test("TT-04: Local search trims, prompts on whitespace, handles loading/empty/unavailable/retry/clear, and ignores stale responses", async (t) => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  const pending = [];
  globalThis.fetch = (url) => {
    const urlStr = String(url);
    calls.push(urlStr);
    return new Promise((resolve, reject) => {
      pending.push({ url: urlStr, resolve, reject });
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const hook = mountHook("local");
  t.after(() => hook.unmount());
  await flush();
  calls.length = 0;

  // Whitespace-only submit: no fetch, sets prompt
  hook.get().submitSearch("   ");
  await flush();
  assert.equal(calls.filter((u) => u.startsWith("/api/local/search")).length, 0);
  assert.ok(hook.get().search.prompt.length > 0);
  assert.equal(hook.get().search.status, "idle");

  // Valid submit: trims and fetches
  hook.get().submitSearch("  joni  ");
  await flush();
  const searchCalls = calls.filter((u) => u.startsWith("/api/local/search"));
  assert.equal(searchCalls.length, 1);
  assert.equal(searchCalls[0], "/api/local/search?q=joni");
  assert.equal(hook.get().search.status, "loading");
  assert.equal(hook.get().search.query, "joni");

  // Stale response test: submit a second query before first resolves
  hook.get().submitSearch("blue");
  await flush();
  const nextSearchCalls = calls.filter((u) => u.startsWith("/api/local/search"));
  assert.equal(nextSearchCalls.length, 2);
  assert.equal(nextSearchCalls[1], "/api/local/search?q=blue");

  const searchPending = () =>
    pending.filter((p) => p.url.startsWith("/api/local/search"));

  // Resolve first (stale) request -> must not overwrite "blue"
  searchPending()[0].resolve({
    ok: true,
    json: async () => ({
      artists: [{ id: "art-old", kind: "artist", name: "Old", image: null }],
      albums: [],
      songs: [],
    }),
  });
  await flush();
  assert.equal(hook.get().search.query, "blue");
  assert.equal(hook.get().search.status, "loading");

  // Resolve second request with empty groups -> success with empty groups
  searchPending()[1].resolve({
    ok: true,
    json: async () => ({ artists: [], albums: [], songs: [], playlists: [] }),
  });
  await flush();
  assert.equal(hook.get().search.status, "success");
  assert.deepEqual(hook.get().search.groups, { artists: [], albums: [], songs: [] });

  // Unavailable + Retry
  hook.get().submitSearch("river");
  await flush();
  searchPending()[2].resolve({
    ok: false,
    status: 503,
    json: async () => ({ detail: "internal" }),
  });
  await flush();
  assert.equal(hook.get().search.status, "unavailable");

  hook.get().retrySearch();
  await flush();
  assert.equal(searchPending()[3].url, "/api/local/search?q=river");
  searchPending()[3].resolve({
    ok: true,
    json: async () => ({
      artists: [],
      albums: [],
      songs: [
        { id: "sng-1", kind: "song", name: "River", subtitle: "Joni", image: null },
      ],
    }),
  });
  await flush();
  assert.equal(hook.get().search.status, "success");
  assert.equal(hook.get().search.groups.songs.length, 1);

  // Retention across view change
  hook.rerender("home");
  await flush();
  hook.rerender("local");
  await flush();
  assert.equal(hook.get().search.query, "river");
  assert.equal(hook.get().search.groups.songs.length, 1);

  // Clear resets state
  hook.get().clearSearch();
  await flush();
  assert.equal(hook.get().search.status, "idle");
  assert.equal(hook.get().search.query, "");
  assert.deepEqual(hook.get().search.groups, { artists: [], albums: [], songs: [] });
});
