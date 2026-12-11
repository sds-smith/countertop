import assert from "node:assert/strict";
import test from "node:test";

// Minimal DOM shim so preact render()/hooks work under node --test.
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

const documentShim = {
  createElement: (tag) => fakeNode(tag),
  createTextNode: (text) => {
    const node = fakeNode("#text");
    node.data = text;
    return node;
  },
};

globalThis.document = documentShim;
globalThis.window = { scrollY: 0, scrollTo() {} };
globalThis.requestAnimationFrame = (callback) => setTimeout(callback, 0);
globalThis.location = { reload() {} };

const { h, render } = await import("preact");
const { useCollectionDetail } = await import("../hooks/use-collection-detail.js");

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

const playlistCollection = {
  kind: "playlist",
  uri: "spotify:playlist:p",
  name: "Kitchen Mix",
  image: null,
};

function collectionPage(items, nextOffset = null) {
  return { collection: playlistCollection, items, next_offset: nextOffset };
}

function okResponse(body) {
  return { ok: true, status: 200, json: async () => body };
}

function installFetch(handler) {
  const calls = [];
  globalThis.fetch = (url, init = {}) => {
    const request = { url, method: init.method ?? "GET", body: init.body };
    calls.push(request);
    return handler(request);
  };
  return calls;
}

function mountHook() {
  let api;
  const viewLog = [];
  function Probe() {
    api = useCollectionDetail({
      view: "home",
      setView: (next) => viewLog.push(next),
      setActionMessage() {},
    });
    return null;
  }
  const parent = fakeNode("div");
  parent.ownerDocument = documentShim;
  render(h(Probe), parent);
  return {
    get api() {
      return api;
    },
    viewLog,
  };
}

const settle = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

test("collection play issues one offset-0 POST for a playable first page", async () => {
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([playable, unavailable])));
    }
    if (request.url === "/api/spotify/play") {
      return Promise.resolve(okResponse({ ok: true }));
    }
    return Promise.resolve(okResponse(collectionPage([])));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle();
  assert.equal(api.detail.status, "success");
  assert.equal(api.collectionPlayState, "ready");

  await api.playDetailCollection();
  const posts = calls.filter((call) => call.url === "/api/spotify/play");
  assert.equal(posts.length, 1);
  assert.deepEqual(JSON.parse(posts[0].body), {
    uri: "spotify:playlist:p",
    offset: 0,
  });
  assert.equal(api.detail.playbackError, null);
});

test("unavailable first page scans later pages until a playable track appears", async () => {
  const secondPage = collectionPage(
    [
      { ...unavailable, ordinal: 25 },
      { ...playable, ordinal: 26 },
    ],
    null,
  );
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([unavailable], 25)));
    }
    if (request.url === "/api/spotify/collections/playlist/p?offset=25") {
      return Promise.resolve(okResponse(secondPage));
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle(120);

  // The hook proactively scanned the next page without any press.
  assert.ok(
    calls.some((call) => call.url.includes("offset=25")),
    "expected a background scan of the next track page",
  );
  assert.equal(api.collectionPlayState, "ready");
});

test("fully scanned all-unavailable collection stays disabled and never posts", async () => {
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([unavailable], 25)));
    }
    if (request.url === "/api/spotify/collections/playlist/p?offset=25") {
      return Promise.resolve(
        okResponse(collectionPage([{ ...unavailable, ordinal: 25 }], null)),
      );
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle(120);

  assert.equal(api.collectionPlayState, "disabled");
  await api.playDetailCollection?.();
  assert.equal(calls.filter((call) => call.url === "/api/spotify/play").length, 0);
});

test("empty collection shows the button disabled, not hidden", async () => {
  installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([], null)));
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle();
  assert.equal(api.detail.status, "empty");
  assert.equal(api.collectionPlayState, "disabled");
});

test("a failed collection play preserves the view and allows retry", async () => {
  let fail = true;
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([playable])));
    }
    if (request.url === "/api/spotify/play") {
      return Promise.resolve(
        fail
          ? { ok: false, status: 503, json: async () => ({}) }
          : okResponse({ ok: true }),
      );
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle();
  await api.playDetailCollection();

  assert.equal(api.detail.status, "success");
  assert.equal(api.detail.playbackError, "Could not start playback. Try again.");

  fail = false;
  await api.playDetailCollection();
  assert.equal(calls.filter((call) => call.url === "/api/spotify/play").length, 2);
  assert.equal(api.detail.playbackError, null);
});

test("a second press while a play request is in flight is a no-op", async () => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([playable])));
    }
    if (request.url === "/api/spotify/play") {
      return gate.then(() => okResponse({ ok: true }));
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle();

  const first = api.playDetailCollection();
  const second = api.playDetailCollection();
  release();
  await Promise.all([first, second]);
  await settle();

  assert.equal(calls.filter((call) => call.url === "/api/spotify/play").length, 1);
});

test("leaving the detail view aborts the playable-track scan", async () => {
  const calls = installFetch((request) => {
    if (request.url === "/api/spotify/collections/playlist/p") {
      return Promise.resolve(okResponse(collectionPage([unavailable], 25)));
    }
    if (request.url.includes("offset=25")) {
      return Promise.resolve(
        okResponse(collectionPage([{ ...playable, ordinal: 25 }], null)),
      );
    }
    return Promise.resolve(okResponse({ ok: true }));
  });
  const { api, viewLog } = mountHook();

  api.openDetail({ kind: "playlist", uri: "spotify:playlist:p" });
  await settle(30);
  api.backFromDetail();
  await settle(120);

  assert.ok(viewLog.includes("home"));
  const scanGets = calls.filter((call) => call.url.includes("offset=25"));
  // Either the in-flight scan was never issued or its result was discarded:
  // the cleared detail must not turn playable after the visit ended.
  if (scanGets.length > 0) {
    assert.notEqual(api.collectionPlayState, "ready");
    assert.equal(api.detail.status, "idle");
  }
});
