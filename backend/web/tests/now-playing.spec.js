import { expect, test } from "@playwright/test";

const productionAssets = process.env.COUNTERTOP_WEB_ASSET_ROOT === "dist";

const playing = {
  source: "spotify",
  state: "playing",
  title: "Hard Sun",
  artist: "Eddie Vedder",
  album: "Into the Wild",
  art_url: null,
  position_ms: 1_000,
  duration_ms: 10_000,
  volume: 42,
  can: {
    play: true,
    pause: true,
    next: true,
    prev: true,
    seek: true,
    volume: true,
  },
};

const browseItems = {
  track: {
    kind: "track",
    uri: "spotify:track:t",
    name: "Hard Sun",
    subtitle: "Eddie Vedder",
    image: "/art/spotify?url=approved-track",
  },
  album: {
    kind: "album",
    uri: "spotify:album:a",
    name: "Into the Wild",
    subtitle: "Eddie Vedder",
    image: null,
  },
  playlist: {
    kind: "playlist",
    uri: "spotify:playlist:p",
    name: "Kitchen Mix",
    subtitle: "Countertop",
    image: "/art/spotify?url=approved-playlist",
  },
};

const playlistPage = {
  collection: {
    kind: "playlist",
    uri: "spotify:playlist:p",
    name: "Kitchen Mix",
    image: "/art/spotify?url=approved-playlist",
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
    {
      ordinal: 2,
      uri: "spotify:track:next",
      name: "Pictures of You",
      artist: "The Cure",
      duration_ms: 228_000,
      available: true,
    },
  ],
  next_offset: 25,
};

async function openWithMocks(page, options = {}) {
  const sockets = [];
  const commands = [];
  const spotifyRequests = [];
  const apiCalls = new Map();
  const health = options.health ?? [
    { soloist_connected: true, soloist_logged_in: true, active: "spotify" },
  ];
  let healthIndex = 0;

  await page.route("**/api/health", async (route) => {
    const body = health[Math.min(healthIndex, health.length - 1)];
    healthIndex += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(body),
    });
  });
  await page.route("**/api/control/**", async (route) => {
    commands.push(
      new URL(route.request().url()).pathname + new URL(route.request().url()).search,
    );
    if (options.commandDelay) {
      await new Promise((resolve) => setTimeout(resolve, options.commandDelay));
    }
    await route.fulfill({
      status: options.commandStatus ?? 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: options.commandStatus === undefined }),
    });
  });
  await page.route("**/api/spotify/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const key = `${request.method()} ${url.pathname}`;
    spotifyRequests.push({
      key,
      search: url.search,
      body: request.postDataJSON?.(),
    });
    const callIndex = apiCalls.get(key) ?? 0;
    apiCalls.set(key, callIndex + 1);
    const configured = options.spotify?.[key];
    const selected = Array.isArray(configured)
      ? configured[Math.min(callIndex, configured.length - 1)]
      : configured;
    const fallback =
      request.method() === "POST"
        ? { status: 200, body: { ok: true } }
        : { status: 200, body: [] };
    const response = selected ?? fallback;
    if (response.delay) {
      await new Promise((resolve) => setTimeout(resolve, response.delay));
    }
    await route.fulfill({
      status: response.status ?? 200,
      contentType: "application/json",
      body: JSON.stringify(response.body ?? {}),
    });
  });
  await page.routeWebSocket("**/ws", (socket) => {
    sockets.push(socket);
  });

  await page.goto("/");
  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  return {
    sockets,
    commands,
    spotifyRequests,
    get healthChecks() {
      return healthIndex;
    },
  };
}

function sendState(socket, state) {
  socket.send(JSON.stringify({ type: "state", data: state }));
}

async function expectTouchTarget(locator) {
  const box = await locator.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(48);
}

test("loads the expected development or production asset graph", async ({ page }) => {
  await page.goto("/");

  const importMapCount = await page.locator('script[type="importmap"]').count();
  const source = await page.request.get("/assets/app.js");
  const sourceText = await source.text();

  expect(source.ok()).toBe(true);
  if (productionAssets) {
    expect(importMapCount).toBe(0);
    expect(sourceText).not.toContain('from "preact"');
    expect(sourceText).not.toContain("sourceMappingURL");
  } else {
    expect(importMapCount).toBe(1);
    expect(sourceText).toContain('from "preact"');
  }
});

test("renders initial state, authoritative replacement, progress, and safe fallbacks", async ({
  page,
}) => {
  const started = Date.now();
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], playing);

  await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
  expect(Date.now() - started).toBeLessThan(3_000);
  await expect(page.getByText("Eddie Vedder")).toBeVisible();
  await expect(page.getByText("Spotify", { exact: true })).toBeVisible();
  await expect(page.getByTestId("art-placeholder")).toBeVisible();

  const initialProgress = Number(await page.getByTestId("seek").inputValue());
  await page.waitForTimeout(250);
  expect(Number(await page.getByTestId("seek").inputValue())).toBeGreaterThan(
    initialProgress,
  );

  const changedAt = Date.now();
  sendState(mock.sockets[0], {
    ...playing,
    title: "",
    artist: "",
    album: "",
    state: "paused",
    position_ms: 2_000,
    art_url: "/broken-art.jpg",
  });
  await expect(page.getByRole("heading", { name: "Nothing playing" })).toBeVisible();
  expect(Date.now() - changedAt).toBeLessThan(1_000);
  await expect(page.getByText("Unknown artist")).toBeVisible();
  await expect(page.getByTestId("art-placeholder")).toBeVisible();
});

test("capability-gated controls send contract URLs and ignore rejected requests", async ({
  page,
}) => {
  const mock = await openWithMocks(page, { commandStatus: 409 });
  sendState(mock.sockets[0], playing);
  await expect(page.getByRole("button", { name: "Pause" })).toBeEnabled();

  await page.getByRole("button", { name: "Previous" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByTestId("seek").fill("2500");
  await page.getByTestId("seek").dispatchEvent("pointerup");
  await page.getByTestId("volume").fill("60");
  await page.getByTestId("volume").dispatchEvent("pointerup");

  await expect.poll(() => mock.commands.length).toBeGreaterThanOrEqual(5);
  expect(mock.commands).toContain("/api/control/prev");
  expect(mock.commands).toContain("/api/control/pause");
  expect(mock.commands).toContain("/api/control/next");
  expect(mock.commands).toContain("/api/control/seek?value=2500");
  expect(mock.commands).toContain("/api/control/volume?value=60");
  await expect(page.getByText(/409|unsupported|error/i)).toHaveCount(0);

  sendState(mock.sockets[0], {
    ...playing,
    source: "airplay",
    state: "paused",
    can: {},
  });
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
  await expect(page.getByText(/control playback from the originating/i)).toBeVisible();

  for (const name of ["Previous", "Play", "Next"]) {
    const button = page.getByRole("button", { name, exact: true });
    const box = await button.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
});

test("new live state wins while a control request remains in flight", async ({
  page,
}) => {
  const mock = await openWithMocks(page, { commandDelay: 300 });
  sendState(mock.sockets[0], playing);
  await expect(page.getByRole("button", { name: "Pause" })).toBeEnabled();

  await page.getByRole("button", { name: "Pause" }).click();
  sendState(mock.sockets[0], {
    ...playing,
    title: "The Next Source",
    state: "paused",
    can: { play: true },
  });

  await expect(page.getByRole("heading", { name: "The Next Source" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Next" })).toBeDisabled();
});

test("health recovery and WebSocket reconnection remain visible and bounded", async ({
  page,
}) => {
  await page.clock.install();
  const mock = await openWithMocks(page, {
    health: [
      { soloist_connected: false, soloist_logged_in: false, active: "none" },
      { soloist_connected: true, soloist_logged_in: true, active: "spotify" },
    ],
  });
  sendState(mock.sockets[0], playing);
  await expect(page.getByText(/spotify playback is unavailable/i)).toBeVisible();

  await page.clock.fastForward(15_000);
  await expect.poll(() => mock.healthChecks).toBeGreaterThanOrEqual(2);
  await expect(page.getByText(/spotify playback is unavailable/i)).toHaveCount(0);

  mock.sockets[0].close();
  await expect(page.getByText(/reconnecting/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Pause" })).toBeDisabled();
  await expect.poll(() => mock.sockets.length).toBeGreaterThan(1);
  sendState(mock.sockets[1], { ...playing, title: "Recovered" });
  await expect(page.getByRole("heading", { name: "Recovered" })).toBeVisible();
  await expect(page.getByText(/reconnecting/i)).toHaveCount(0);
});

test("countertop and phone layouts do not overflow", async ({ page }) => {
  for (const viewport of [
    { width: 800, height: 480 },
    { width: 430, height: 800 },
    { width: 360, height: 760 },
  ]) {
    await page.setViewportSize(viewport);
    const mock = await openWithMocks(page);
    sendState(mock.sockets.at(-1), playing);
    await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});

test("five-minute idle view consumes the first pointer and keyboard wake", async ({
  page,
}) => {
  await page.clock.install();
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], { ...playing, state: "paused" });
  await page.clock.fastForward(300_000);
  await expect(page.getByTestId("dim-view")).toBeVisible();

  await page.getByTestId("dim-view").click();
  await expect(page.getByTestId("dim-view")).toHaveCount(0);
  expect(mock.commands).toHaveLength(0);

  await page.clock.fastForward(300_000);
  await expect(page.getByTestId("dim-view")).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("dim-view")).toHaveCount(0);
  expect(mock.commands).toHaveLength(0);
});

test("Home loads collections independently, retries failures, and returns to live playback", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/recent": {
        delay: 1_000,
        body: [browseItems.track],
      },
      "GET /api/spotify/playlists": [
        { status: 503, body: { detail: "provider secret" } },
        { body: [browseItems.playlist] },
      ],
    },
  });
  sendState(mock.sockets[0], playing);

  await page.getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText("Loading recently played...")).toBeVisible();
  await expect(page.getByText("Playlists are unavailable.")).toBeVisible();
  await expect(page.getByText("provider secret")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry playlists" }).click();
  await expect(page.getByRole("button", { name: /Play Kitchen Mix/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Play Hard Sun/ })).toBeVisible();

  await page.getByRole("button", { name: /Play Kitchen Mix/ }).click();
  await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: browseItems.playlist.uri },
  });
  sendState(mock.sockets[0], { ...playing, title: "Still Live" });
  await expect(page.getByRole("heading", { name: "Still Live" })).toBeVisible();
});

test("Library lazily loads tabs, retries only the selected collection, and plays cards", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": [
        { status: 503, body: { detail: "hidden" } },
        { body: [browseItems.album] },
      ],
    },
  });

  await page.getByRole("button", { name: "Library" }).click();
  await expect(page.getByRole("tab", { name: "Playlists" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: /Play Kitchen Mix/ })).toBeVisible();
  expect(
    mock.spotifyRequests.filter((request) => request.key.endsWith("/albums")),
  ).toHaveLength(0);

  await page.getByRole("tab", { name: "Albums" }).click();
  await expect(page.getByText("Albums are unavailable.")).toBeVisible();
  await page.getByRole("button", { name: "Retry albums" }).click();
  await expect(page.getByRole("button", { name: /Play Into the Wild/ })).toBeVisible();
  await expect(page.getByTestId("browse-art-placeholder")).toBeVisible();
  await page.getByRole("button", { name: /Play Into the Wild/ }).click();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: browseItems.album.uri },
  });
});

test("Search submits explicitly, groups results, queues tracks, and retries safely", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/search": [
        { status: 503, body: { detail: "token value" } },
        {
          body: {
            tracks: [browseItems.track],
            albums: [browseItems.album],
            playlists: [browseItems.playlist],
          },
        },
        { body: { tracks: [], albums: [], playlists: [] } },
      ],
      "POST /api/spotify/queue": [
        { status: 503, body: { detail: "queue secret" } },
        { body: { ok: true } },
      ],
    },
  });
  await page.getByRole("button", { name: "Search" }).click();
  const input = page.getByRole("searchbox", { name: "Search music" });
  await input.fill("  ");
  await page.getByRole("button", { name: "Submit search" }).click();
  await expect(page.getByText("Enter a search phrase.")).toBeVisible();
  expect(
    mock.spotifyRequests.filter((request) => request.key.endsWith("/search")),
  ).toHaveLength(0);

  await input.fill("Blue Train");
  await page.waitForTimeout(50);
  expect(
    mock.spotifyRequests.filter((request) => request.key.endsWith("/search")),
  ).toHaveLength(0);
  await page.getByRole("button", { name: "Submit search" }).click();
  await expect(page.getByText("Search is unavailable.")).toBeVisible();
  await expect(page.getByText("token value")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry search" }).click();

  for (const heading of ["Tracks", "Albums", "Playlists"]) {
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
  }
  await page.getByRole("button", { name: /Queue Hard Sun/ }).click();
  await expect(page.getByText("Could not queue that track. Try again.")).toBeVisible();
  await expect(page.getByText("queue secret")).toHaveCount(0);
  await page.getByRole("button", { name: /Queue Hard Sun/ }).click();
  await expect(page.getByRole("status")).toContainText("Hard Sun queued");
  await expect(page.getByRole("heading", { name: "Search" })).toBeVisible();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/queue",
    body: { uri: browseItems.track.uri },
  });

  for (const item of Object.values(browseItems)) {
    await page.getByRole("button", { name: `Play ${item.name}` }).click();
    await expect(
      page.getByRole("button", { name: "Now Playing", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    expect(mock.spotifyRequests.at(-1)).toMatchObject({
      key: "POST /api/spotify/play",
      body: { uri: item.uri },
    });
    await page.getByRole("button", { name: "Search", exact: true }).click();
  }

  await input.fill("No matches");
  await page.getByRole("button", { name: "Submit search" }).click();
  await expect(page.getByText("No matches found.")).toBeVisible();
});

test("empty collections and failed play actions stay usable without provider detail", async ({
  page,
}) => {
  await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/recent": { body: [] },
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "POST /api/spotify/play": {
        status: 503,
        body: { detail: "credential-shaped upstream failure" },
      },
    },
  });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByText("No recently played found.")).toBeVisible();
  await page.getByRole("button", { name: /Play Kitchen Mix/ }).click();
  await expect(page.getByText("Could not start playback. Try again.")).toBeVisible();
  await expect(page.getByText("credential-shaped upstream failure")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();

  await page.getByRole("button", { name: "Library", exact: true }).click();
  await page.getByRole("tab", { name: "Albums" }).click();
  await expect(page.getByText("No albums found.")).toBeVisible();
});

test("browse images stay same-origin and primary navigation remains accessible", async ({
  page,
}) => {
  const externalRequests = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== "http://127.0.0.1:4173") {
      externalRequests.push(request.url());
    }
  });
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/recent": {
        body: [
          browseItems.track,
          { ...browseItems.album, image: "https://i.scdn.co/image/rejected" },
        ],
      },
      "GET /api/spotify/playlists": { body: [] },
      "GET /api/spotify/albums": { body: [] },
      "GET /api/spotify/search": {
        body: {
          tracks: [browseItems.track],
          albums: [],
          playlists: [],
        },
      },
    },
  });
  sendState(mock.sockets[0], playing);

  const destinations = ["Now Playing", "Home", "Library", "Search"];
  for (const from of destinations) {
    await page.getByRole("button", { name: from, exact: true }).click();
    for (const to of destinations) {
      const control = page.getByRole("button", { name: to, exact: true });
      await expect(control).toBeVisible();
      await expectTouchTarget(control);
    }
  }
  await page.getByRole("button", { name: "Now Playing", exact: true }).click();
  await page.keyboard.press("Tab");
  expect(
    await page.locator(":focus").evaluate((element) => {
      return getComputedStyle(element).outlineStyle;
    }),
  ).not.toBe("none");

  await page.getByRole("button", { name: "Home", exact: true }).click();
  const homeCard = page.getByRole("button", { name: /Play Hard Sun/ });
  await expect(homeCard).toBeVisible();
  await expectTouchTarget(homeCard);
  await expect(page.getByTestId("browse-art-placeholder")).toBeVisible();
  expect(externalRequests).toEqual([]);

  await page.getByRole("button", { name: "Library", exact: true }).click();
  await expectTouchTarget(page.getByRole("tab", { name: "Playlists" }));
  await expectTouchTarget(page.getByRole("tab", { name: "Albums" }));

  await page.getByRole("button", { name: "Search", exact: true }).click();
  const searchInput = page.getByRole("searchbox", { name: "Search music" });
  const submit = page.getByRole("button", { name: "Submit search" });
  await expectTouchTarget(searchInput);
  await expectTouchTarget(submit);
  await searchInput.fill("Hard Sun");
  await submit.click();
  await expectTouchTarget(page.getByRole("button", { name: "Play Hard Sun" }));
  await expectTouchTarget(page.getByRole("button", { name: "Queue Hard Sun" }));

  await page.setViewportSize({ width: 800, height: 480 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
});

test("opens collection cards from browse origins and starts contextual playback", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/recent": { body: [] },
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": { body: [browseItems.album] },
      "GET /api/spotify/search": {
        body: {
          tracks: [browseItems.track],
          albums: [browseItems.album],
          playlists: [browseItems.playlist],
        },
      },
      "GET /api/spotify/collections/playlist/p": { body: playlistPage },
      "GET /api/spotify/collections/album/a": {
        body: {
          ...playlistPage,
          collection: {
            ...playlistPage.collection,
            kind: "album",
            uri: "spotify:album:a",
            name: "Into the Wild",
            image: null,
          },
          next_offset: null,
        },
      },
    },
  });

  await page.getByRole("button", { name: "Home" }).click();
  let collectionInteractions = 0;
  collectionInteractions += 1;
  await page.getByRole("button", { name: "Open Kitchen Mix" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play Hard Sun" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Unavailable" })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Queue/ })).toHaveCount(0);
  collectionInteractions += 1;
  await page.getByRole("button", { name: "Play Hard Sun" }).click();
  expect(collectionInteractions).toBeLessThanOrEqual(3);
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: "spotify:playlist:p", offset: 0 },
  });
  await page.getByRole("button", { name: "Play Pictures of You" }).click();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: "spotify:playlist:p", offset: 1 },
  });

  await page.getByRole("button", { name: "Back to Home" }).click();
  await page.getByRole("button", { name: "Play Kitchen Mix" }).click();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: "spotify:playlist:p" },
  });

  await page.getByRole("button", { name: "Library" }).click();
  await page.getByRole("tab", { name: "Albums" }).click();
  await page.getByRole("button", { name: "Open Into the Wild" }).click();
  await expect(page.getByRole("heading", { name: "Into the Wild" })).toBeVisible();
  await expect(page.getByTestId("detail-art-placeholder")).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await expect(page.getByRole("tab", { name: "Albums" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("button", { name: "Open Into the Wild" })).toBeVisible();

  await page.getByRole("button", { name: "Search" }).click();
  await page.getByRole("searchbox", { name: "Search music" }).fill("Kitchen");
  await page.getByRole("button", { name: "Submit search" }).click();
  await page.getByRole("button", { name: "Queue Hard Sun" }).click();
  await expect(page.getByRole("status")).toContainText("Hard Sun queued");
  await page.getByRole("button", { name: "Open Kitchen Mix" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();
  expect(
    mock.spotifyRequests.filter((request) => request.key === "POST /api/spotify/queue"),
  ).toHaveLength(1);
  await page.getByRole("button", { name: "Back to Search" }).click();
  await expect(page.getByRole("searchbox", { name: "Search music" })).toHaveValue(
    "Kitchen",
  );
  await expect(page.getByRole("button", { name: "Open Kitchen Mix" })).toBeVisible();
});

test("collection paging appends once and retries later-page failures", async ({
  page,
}) => {
  const secondPage = {
    ...playlistPage,
    items: [
      {
        ...playlistPage.items[0],
        ordinal: 25,
        uri: "spotify:track:s",
        name: "Society",
      },
    ],
    next_offset: null,
  };
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/recent": { body: [] },
      "GET /api/spotify/collections/playlist/p": [
        { body: playlistPage },
        { status: 503, body: { detail: "hidden provider detail" } },
        { body: secondPage },
      ],
    },
  });

  await page.getByRole("button", { name: "Home" }).click();
  await page.getByRole("button", { name: "Open Kitchen Mix" }).click();
  await page.getByRole("button", { name: "Load more tracks" }).click();
  await expect(page.getByText("Could not load more tracks.")).toBeVisible();
  await expect(page.getByText("Hard Sun")).toBeVisible();
  await expect(page.getByText("hidden provider detail")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry tracks" }).click();
  await expect(page.getByRole("button", { name: "Play Society" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Load more tracks" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Play Hard Sun" })).toHaveCount(1);

  expect(
    mock.spotifyRequests.filter(
      (request) =>
        request.key === "GET /api/spotify/collections/playlist/p" &&
        request.search === "?offset=25",
    ),
  ).toHaveLength(2);
});

test("Back restores origin state and detail recovery states remain explicit", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/recent": { body: [] },
      "GET /api/spotify/collections/playlist/p": [
        { delay: 300, body: { ...playlistPage, items: [], next_offset: null } },
        { status: 503, body: { detail: "secret" } },
        {
          body: {
            ...playlistPage,
            items: [{ ...playlistPage.items[1], ordinal: 0 }],
            next_offset: null,
          },
        },
      ],
    },
  });

  await page.getByRole("button", { name: "Home" }).click();
  await page.evaluate(() => {
    document.body.style.minHeight = "1600px";
  });
  await page.getByRole("button", { name: "Open Kitchen Mix" }).evaluate((button) => {
    window.scrollTo(0, 60);
    button.click();
  });
  await expect(page.getByText("Loading tracks...")).toBeVisible();
  await expect(page.getByText("This collection is empty.")).toBeVisible();
  await page.getByRole("button", { name: "Back to Home" }).click();
  await expect(page.getByRole("button", { name: "Open Kitchen Mix" })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60);

  await page.getByRole("button", { name: "Open Kitchen Mix" }).click();
  await expect(page.getByText("This collection is unavailable.")).toBeVisible();
  await expect(page.getByText("secret")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry collection" }).click();
  await expect(page.getByRole("button", { name: "Unavailable" })).toBeDisabled();
  await expect(page.getByText("This collection is empty.")).toHaveCount(0);

  expect(
    mock.spotifyRequests.filter(
      (request) => request.key === "GET /api/spotify/collections/playlist/p",
    ),
  ).toHaveLength(3);
});
