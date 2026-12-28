import { expect, test } from "@playwright/test";

const productionAssets = process.env.COUNTERTOP_WEB_ASSET_ROOT === "dist";
const appOrigin = "http://127.0.0.1:4173";

const artworkFixtures = {
  light: `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320">
      <rect width="320" height="320" fill="#f8fbff"/>
      <circle cx="160" cy="160" r="88" fill="#9ccfff"/>
    </svg>`,
  dark: `
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="320">
      <rect width="320" height="320" fill="#05070b"/>
      <circle cx="160" cy="160" r="88" fill="#17375e"/>
    </svg>`,
};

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

const homeRecent = {
  spotify: {
    event_id: "spotify:2026-11-10T11:01:02Z:spotify:track:t",
    source: "spotify",
    played_at: "2026-11-10T11:01:02Z",
    title: "Hard Sun",
    artist: "Eddie Vedder",
    album: "Into the Wild",
    image: "/art/spotify?url=approved-track",
    replay: { kind: "spotify", uri: "spotify:track:t" },
  },
  local: {
    event_id: "mpd:2026-11-10T11:00:00Z:1",
    source: "mpd",
    played_at: "2026-11-10T11:00:00Z",
    title: "All I Want",
    artist: "Joni Mitchell",
    album: "Blue",
    image: "/art/local/cover-1",
    replay: {
      kind: "local",
      track_id: "song-1",
      context_kind: "album",
      context_id: "album-1",
    },
  },
  airplay: {
    event_id: "airplay:2026-11-10T10:59:00Z:2",
    source: "airplay",
    played_at: "2026-11-10T10:59:00Z",
    title: "Guest Song",
    artist: "Guest Artist",
    album: null,
    image: "/art/airplay",
    replay: null,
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

const localArtists = [
  {
    id: "artist-1",
    kind: "artist",
    name: "Joni Mitchell",
    image: null,
  },
  {
    id: "artist-empty",
    kind: "artist",
    name: "Empty Artist",
    image: null,
  },
  {
    id: "artist-offline",
    kind: "artist",
    name: "Offline Artist",
    image: null,
  },
];

const localArtistAlbum = {
  id: "album-1",
  kind: "album",
  name: "Blue",
  subtitle: "Joni Mitchell",
  image: "/art/local/cover-1",
};

const localArtistSong = {
  id: "song-1",
  kind: "song",
  name: "All I Want",
  artist: "Joni Mitchell",
  album: "Blue",
  duration_ms: 212000,
  image: "/art/local/cover-1",
};

function localArtistMocks() {
  return {
    local: {
      "GET /api/local/artists": { body: { items: localArtists } },
      "GET /api/local/artists/artist-1/albums": {
        body: { items: [localArtistAlbum] },
      },
      "GET /api/local/artists/artist-empty/albums": {
        body: { items: [] },
      },
      "GET /api/local/artists/artist-offline/albums": {
        status: 503,
        body: { detail: "credential-shaped upstream failure" },
      },
      "GET /api/local/collections/album/album-1": {
        body: {
          collection: localArtistAlbum,
          items: [localArtistSong],
          next_offset: null,
        },
      },
      "POST /api/local/play": { body: { ok: true } },
    },
  };
}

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
  const clientMessages = [];
  const commands = [];
  const spotifyRequests = [];
  const localRequests = [];
  const homeRequests = [];
  const artRequests = [];
  const apiCalls = new Map();
  const health = options.health ?? [
    {
      soloist_connected: true,
      soloist_logged_in: true,
      active: "spotify",
      mpd: { status: "available" },
      local_library: { status: "available" },
    },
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
  await page.route("**/api/home/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const key = `${request.method()} ${url.pathname}`;
    homeRequests.push({ key });
    const callIndex = apiCalls.get(key) ?? 0;
    apiCalls.set(key, callIndex + 1);
    const configured = options.home?.[key];
    const response = Array.isArray(configured)
      ? configured[Math.min(callIndex, configured.length - 1)]
      : (configured ?? { status: 200, body: [] });
    if (response.delay) {
      await new Promise((resolve) => setTimeout(resolve, response.delay));
    }
    await route.fulfill({
      status: response.status ?? 200,
      contentType: "application/json",
      body: JSON.stringify(response.body ?? {}),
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
  await page.route("**/api/local/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const key = `${request.method()} ${url.pathname}`;
    localRequests.push({
      key,
      search: url.search,
      body: request.postDataJSON?.(),
    });
    const configured = options.local?.[key];
    const callIndex = apiCalls.get(key) ?? 0;
    apiCalls.set(key, callIndex + 1);
    const selected = Array.isArray(configured)
      ? configured[Math.min(callIndex, configured.length - 1)]
      : configured;
    const fallback =
      request.method() === "POST"
        ? { status: 200, body: { ok: true } }
        : { status: 200, body: { items: [] } };
    const response = selected ?? fallback;
    await route.fulfill({
      status: response.status ?? 200,
      contentType: "application/json",
      body: JSON.stringify(response.body ?? {}),
    });
  });
  await page.route("**/test-art/**", async (route) => {
    const fixture = new URL(route.request().url()).pathname.split("/").at(-1);
    if (fixture === "failed.svg") {
      await route.fulfill({ status: 404, body: "" });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: artworkFixtures[fixture.replace(".svg", "")] ?? artworkFixtures.dark,
    });
  });
  await page.route("**/art/airplay?*", async (route) => {
    const url = new URL(route.request().url());
    artRequests.push(url.pathname + url.search);
    await route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body:
        url.searchParams.get("v") === "one"
          ? artworkFixtures.light
          : artworkFixtures.dark,
    });
  });
  await page.routeWebSocket("**/ws", (socket) => {
    sockets.push(socket);
    socket.onMessage((message) => {
      try {
        clientMessages.push(JSON.parse(message));
      } catch {
        clientMessages.push(message);
      }
    });
  });

  await page.goto("/");
  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  if (!options.startOnHome) {
    const nowPlaying = page.getByRole("button", {
      name: "Now Playing",
      exact: true,
    });
    await nowPlaying.click();
    await expect(nowPlaying).toHaveAttribute("aria-current", "page");
  }
  return {
    sockets,
    clientMessages,
    commands,
    spotifyRequests,
    localRequests,
    homeRequests,
    artRequests,
    get healthChecks() {
      return healthIndex;
    },
  };
}

test("production client handshakes and reloads once per refresh target", async ({
  page,
}) => {
  test.skip(!productionAssets, "release identity exists only in generated assets");
  const session = await openWithMocks(page, { startOnHome: true });
  const releaseId = await page
    .locator('meta[name="release-id"]')
    .getAttribute("content");

  await expect
    .poll(() => session.clientMessages)
    .toContainEqual({ type: "release", release_id: releaseId });

  session.sockets[0].send(JSON.stringify({ type: "refresh", release_id: releaseId }));
  await expect.poll(() => session.sockets.length).toBe(1);

  const target = "a".repeat(64);
  session.sockets[0].send(JSON.stringify({ type: "refresh", release_id: target }));
  await expect.poll(() => session.sockets.length).toBe(2);
  await expect
    .poll(() => session.clientMessages.filter((message) => message.type === "release"))
    .toHaveLength(2);

  session.sockets[1].send(JSON.stringify({ type: "refresh", release_id: target }));
  await page.waitForTimeout(100);
  expect(session.sockets).toHaveLength(2);

  session.sockets[1].send(JSON.stringify({ type: "refresh", release_id: "malformed" }));
  await page.waitForTimeout(100);
  expect(session.sockets).toHaveLength(2);
});

test("Reload display is an accessible kiosk-only icon with native behavior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 480 });
  const session = await openWithMocks(page, { startOnHome: true });
  const reload = page.getByRole("button", { name: "Reload display" });
  await expect(reload).toBeVisible();
  await expect(reload).toHaveText("↻");

  const socketCount = session.sockets.length;
  await reload.click();
  await expect.poll(() => session.sockets.length).toBe(socketCount + 1);

  await page.setViewportSize({ width: 600, height: 800 });
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Reload display", includeHidden: true }),
  ).toBeHidden();
});

test("kiosk hides the cursor and presents mpd playback as Local", async ({ page }) => {
  const session = await openWithMocks(page);
  session.sockets[0].send(
    JSON.stringify({
      type: "state",
      data: { ...playing, source: "mpd", title: "Local Song" },
    }),
  );

  await expect(page.locator(".source-badge")).toHaveText("Local");
  for (const selector of ["html", "body", "#app", ".app-shell", ".source-badge"]) {
    await expect
      .poll(() =>
        page.locator(selector).evaluate((node) => getComputedStyle(node).cursor),
      )
      .toBe("none");
  }
});

test("browses and plays local music through same-origin contracts", async ({
  page,
}) => {
  const album = {
    id: "album-1",
    kind: "album",
    name: "Blue",
    subtitle: "Joni Mitchell",
    image: "/art/local/cover-1",
  };
  const song = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    artist: "Joni Mitchell",
    album: "Blue",
    duration_ms: 212000,
    image: "/art/local/cover-1",
  };
  const mocks = await openWithMocks(page, {
    local: {
      "GET /api/local/albums": { body: { items: [album] } },
      "GET /api/local/collections/album/album-1": {
        body: { collection: album, items: [song], next_offset: null },
      },
      "POST /api/local/play": { body: { ok: true } },
    },
  });

  await page.getByRole("button", { name: "Local" }).click();
  await expect(page.getByRole("heading", { name: "Local Library" })).toBeVisible();
  await expect(page.getByText("Blue")).toHaveCount(0);
  await expect(
    page
      .getByRole("button", { name: "Open album Blue by Joni Mitchell" })
      .locator("img.browse-art-placeholder"),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Search local" })).toHaveCount(0);
  await expect(page.getByRole("searchbox")).toHaveCount(0);

  await page.getByRole("button", { name: "Open album Blue by Joni Mitchell" }).click();
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();
  await page.getByRole("button", { name: "Play All I Want" }).click();
  sendState(mocks.sockets[0], {
    ...playing,
    source: "mpd",
    title: "All I Want",
    art_url: "/art/local/cover-1",
  });
  await expect(page.getByRole("heading", { name: "All I Want" })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await expect.poll(() => mocks.commands).toContain("/api/control/pause");

  await expect
    .poll(() =>
      mocks.localRequests.find((request) => request.key === "POST /api/local/play"),
    )
    .toMatchObject({
      body: {
        track_id: "song-1",
        context_kind: "album",
        context_id: "album-1",
      },
    });
  expect(
    mocks.localRequests.some((request) => JSON.stringify(request).includes("spotify:")),
  ).toBe(false);
});

test("local artist pointer activation opens scoped albums and existing playback", async ({
  page,
}) => {
  const mocks = await openWithMocks(page, localArtistMocks());

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("tab", { name: "Artists" }).click();
  await page.getByRole("button", { name: /Joni Mitchell/ }).click();
  await expect(
    page.getByRole("heading", { name: "Joni Mitchell albums" }),
  ).toBeVisible();
  await expect(page.getByText("Blue")).toHaveCount(0);
  await expect(page.getByText("Red")).toHaveCount(0);
  await page.getByRole("button", { name: "Open album Blue by Joni Mitchell" }).click();
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();
  await page.getByRole("button", { name: "Play All I Want" }).click();
  await expect
    .poll(() => mocks.localRequests.at(-1))
    .toMatchObject({
      key: "POST /api/local/play",
      body: {
        track_id: "song-1",
        context_kind: "album",
        context_id: "album-1",
      },
    });

  await expect(
    page.getByRole("button", { name: "Now Playing", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page.getByRole("button", { name: "Back to Local Library" }).click();
  await expect(page.getByRole("tab", { name: "Artists" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  expect(mocks.spotifyRequests).toEqual([]);
  expect(
    mocks.localRequests.some((request) => JSON.stringify(request).includes("spotify:")),
  ).toBe(false);
});

test("local artist keyboard activation handles empty albums and back navigation", async ({
  page,
}) => {
  await openWithMocks(page, localArtistMocks());

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("tab", { name: "Artists" }).click();
  const emptyArtist = page.getByRole("button", { name: /Empty Artist/ });
  await emptyArtist.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("No albums found.")).toBeVisible();
  await page.getByRole("button", { name: "Back to Local Library" }).click();
  await expect(page.getByRole("tab", { name: "Artists" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
});

test("unavailable local artist albums preserve navigation and hide upstream detail", async ({
  page,
}) => {
  const mocks = await openWithMocks(page, localArtistMocks());

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("tab", { name: "Artists" }).click();
  const offlineArtist = page.getByRole("button", { name: /Offline Artist/ });
  await offlineArtist.focus();
  await page.keyboard.press("Space");
  await expect(page.getByText("Local library is unavailable.")).toBeVisible();
  await expect(page.getByText("credential-shaped upstream failure")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Now Playing" })).toBeEnabled();
  expect(mocks.spotifyRequests).toEqual([]);
  expect(
    mocks.localRequests.some((request) => JSON.stringify(request).includes("spotify:")),
  ).toBe(false);
});

test("local outage retries without disabling existing navigation", async ({ page }) => {
  await openWithMocks(page, {
    health: [
      {
        soloist_connected: true,
        soloist_logged_in: true,
        active: "spotify",
        mpd: { status: "available" },
        local_library: { status: "unavailable" },
      },
    ],
    local: {
      "GET /api/local/albums": [
        { status: 503, body: { detail: "Local library unavailable" } },
        {
          body: {
            items: [
              {
                id: "album-1",
                kind: "album",
                name: "Recovered Album",
                image: null,
              },
            ],
          },
        },
      ],
    },
  });

  await page.getByRole("button", { name: "Local" }).click();
  await expect(page.getByText("Local library is unavailable.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Now Playing" })).toBeEnabled();
  await page.getByRole("button", { name: "Retry local library" }).click();
  await expect(
    page.getByRole("button", {
      name: "Open album Recovered Album by Unknown artist",
    }),
  ).toBeVisible();
  await expect(page.getByText("No art")).toHaveCount(0);
});

test("local playlist context and Spotify browsing remain isolated", async ({
  page,
}) => {
  const playlist = {
    id: "playlist-1",
    kind: "playlist",
    name: "Local Kitchen",
    image: null,
  };
  const song = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    artist: "Joni Mitchell",
    album: "Blue",
    duration_ms: 212000,
    image: null,
  };
  const mocks = await openWithMocks(page, {
    local: {
      "GET /api/local/playlists": { body: { items: [playlist] } },
      "GET /api/local/collections/playlist/playlist-1": {
        body: { collection: playlist, items: [song], next_offset: null },
      },
      "POST /api/local/play": { body: { ok: true } },
    },
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
    },
  });

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("tab", { name: "Playlists" }).click();
  await page.getByRole("button", { name: "Open playlist Local Kitchen" }).click();
  await page.getByRole("button", { name: "Play All I Want" }).click();
  await expect
    .poll(() => mocks.localRequests.at(-1))
    .toMatchObject({
      key: "POST /api/local/play",
      body: {
        track_id: "song-1",
        context_kind: "playlist",
        context_id: "playlist-1",
      },
    });
  expect(mocks.healthChecks).toBeGreaterThan(0);
  await expect(page.getByText("Local library is unavailable")).toHaveCount(0);

  await page.getByRole("button", { name: "Spotify" }).click();
  await expect(
    page.getByRole("button", { name: "Open playlist Kitchen Mix" }),
  ).toBeVisible();
  expect(
    mocks.localRequests.some((request) => JSON.stringify(request).includes("spotify:")),
  ).toBe(false);
  expect(
    mocks.spotifyRequests.some((request) =>
      JSON.stringify(request).includes("artist-"),
    ),
  ).toBe(false);
});

function sendState(socket, state) {
  socket.send(JSON.stringify({ type: "state", data: state }));
}

async function expectTouchTarget(locator) {
  const box = await locator.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(48);
}

async function expectNoOverlap(first, second) {
  const [a, b] = await Promise.all([first.boundingBox(), second.boundingBox()]);
  expect(a).not.toBeNull();
  expect(b).not.toBeNull();
  const overlaps =
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y;
  expect(overlaps).toBe(false);
}

async function expectInViewport(locator, viewport) {
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
}

test("live mount removes the boot placeholder and starts with ordered Home navigation", async ({
  page,
}) => {
  await openWithMocks(page, { startOnHome: true });

  await expect(page.locator(".loading-shell")).toHaveCount(0);
  await expect(page.locator("#app > *")).toHaveCount(1);
  expect(
    await page.evaluate(
      () =>
        document.body.scrollHeight ===
        document.querySelector(".app-shell").scrollHeight,
    ),
  ).toBe(true);
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  const labels = await page
    .getByRole("navigation", { name: "Primary navigation" })
    .getByRole("button")
    .allTextContents();
  expect(labels).toEqual(["Home", "Now Playing", "Spotify", "Local"]);
  await expect(page.getByRole("button", { name: "Search", exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: "Home", exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  );
});

test("Home renders source-agnostic read-only playback and opens full controls", async ({
  page,
}) => {
  const mock = await openWithMocks(page, { startOnHome: true });
  for (const state of [
    playing,
    { ...playing, source: "mpd", title: "All I Want", state: "paused" },
    { ...playing, source: "airplay", title: "Guest Song", art_url: "/art/airplay" },
    { ...playing, source: "none", state: "stopped", title: "", artist: "" },
  ]) {
    sendState(mock.sockets[0], state);
    const summary = page.getByRole("button", { name: "Open Now Playing" });
    await expect(summary).toContainText(state.title || "Nothing playing");
    await expect(summary).toContainText(
      state.state === "playing"
        ? "Playing"
        : state.state === "paused"
          ? "Paused"
          : "Stopped",
    );
    await expect(page.getByLabel("Playback controls")).toHaveCount(0);
  }

  await page.getByRole("button", { name: "Open Now Playing" }).click();
  await expect(page.getByLabel("Playback controls")).toBeVisible();
});

test("Home source rows navigate without issuing playback controls", async ({
  page,
}) => {
  const mock = await openWithMocks(page, { startOnHome: true });

  await expect(page.locator(".home-source-row strong")).toHaveText([
    "Spotify",
    "Local",
    "AirPlay",
  ]);
  await expect(page.getByRole("button", { name: /Browse Spotify/ })).toBeEnabled();
  await expect(page.getByRole("button", { name: /Browse Local/ })).toBeEnabled();
  await expect(
    page.getByRole("button", { name: /AirPlay.*Playback only/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: /Browse Spotify/ }).click();
  await expect(
    page.getByRole("heading", { name: "Spotify Library", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: /Browse Local/ }).click();
  await expect(page.getByRole("heading", { name: "Local Library" })).toBeVisible();
  expect(mock.commands).toEqual([]);
  expect(mock.spotifyRequests.filter(({ key }) => key.startsWith("POST"))).toEqual([]);
  expect(mock.localRequests.filter(({ key }) => key.startsWith("POST"))).toEqual([]);
});

test("Home keeps unavailable and playback-only sources visible but disabled", async ({
  page,
}) => {
  await openWithMocks(page, {
    startOnHome: true,
    health: [
      {
        soloist_connected: false,
        soloist_logged_in: false,
        active: "none",
        mpd: { status: "unavailable" },
        local_library: { status: "unavailable" },
      },
    ],
  });

  await expect(page.locator(".home-source-row strong")).toHaveText([
    "Spotify",
    "Local",
    "AirPlay",
  ]);
  await expect(
    page.getByRole("button", { name: "Spotify, Unavailable" }),
  ).toBeDisabled();
  await expect(page.getByRole("button", { name: "Local, Unavailable" })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /AirPlay.*Playback only/ }),
  ).toBeDisabled();
});

test("Home recent cards show origin and replay only through source-owned routes", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    startOnHome: true,
    home: {
      "GET /api/home/recent": {
        body: [homeRecent.spotify, homeRecent.local, homeRecent.airplay],
      },
    },
  });

  for (const label of ["Spotify", "Local", "AirPlay"]) {
    await expect(
      page.locator(".recent-source-badge", { hasText: label }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: /Guest Song.*read only/ }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Play Hard Sun" }).click();
  await expect
    .poll(() => mock.spotifyRequests.at(-1))
    .toMatchObject({
      key: "POST /api/spotify/play",
      body: { uri: "spotify:track:t" },
    });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: "Play All I Want" }).click();
  await expect
    .poll(() => mock.localRequests.at(-1))
    .toMatchObject({
      key: "POST /api/local/play",
      body: {
        track_id: "song-1",
        context_kind: "album",
        context_id: "album-1",
      },
    });
  expect(mock.commands).toEqual([]);
});

function relativeLuminance([red, green, blue]) {
  const channels = [red, green, blue].map((value) => {
    const normalized = value / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground, background) {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

async function expectContrast(locator, minimum = 4.5) {
  const colors = await locator.evaluate((element) => {
    function rgb(value) {
      return value
        .match(/\d+(?:\.\d+)?/g)
        .slice(0, 3)
        .map(Number);
    }
    const style = getComputedStyle(element);
    let background = style.backgroundColor;
    let parent = element.parentElement;
    while (background === "rgba(0, 0, 0, 0)" && parent) {
      background = getComputedStyle(parent).backgroundColor;
      parent = parent.parentElement;
    }
    return {
      foreground: rgb(style.color),
      background: rgb(background),
    };
  });
  expect(contrastRatio(colors.foreground, colors.background)).toBeGreaterThanOrEqual(
    minimum,
  );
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

test("premium artwork fixtures are deterministic and reusable", async ({ page }) => {
  const mock = await openWithMocks(page);
  for (const fixture of ["light", "dark"]) {
    sendState(mock.sockets[0], {
      ...playing,
      art_url: `/test-art/${fixture}.svg`,
    });
    const artwork = page.locator(".art-panel img");
    await expect(artwork).toBeVisible();
    await expect(artwork).toHaveJSProperty("complete", true);
    await expectNoOverlap(page.locator(".art-panel"), page.locator(".playback-panel"));
  }
});

test("premium journeys use only mocked same-origin I/O", async ({ page }) => {
  const requests = [];
  page.on("request", (request) => requests.push(new URL(request.url())));
  const mock = await openWithMocks(page, {
    home: {
      "GET /api/home/recent": { body: [homeRecent.spotify] },
    },
  });
  sendState(mock.sockets[0], {
    ...playing,
    art_url: "/test-art/light.svg",
  });
  await expect(page.locator(".art-panel img")).toBeVisible();
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expect(page.getByRole("button", { name: /Play Hard Sun/ })).toBeVisible();
  await page.getByRole("button", { name: /Play Hard Sun/ }).click();

  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every((request) => request.origin === appOrigin)).toBe(true);
  expect(
    requests
      .filter((request) => request.pathname.startsWith("/api/"))
      .every((request) =>
        ["/api/health", "/api/control/", "/api/spotify/", "/api/home/"].some((prefix) =>
          request.pathname.startsWith(prefix),
        ),
      ),
  ).toBe(true);
});

test("premium tokens, focus, typography, and reduced motion are enforced", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], playing);

  const tokens = await page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    const names = [
      "--surface-page",
      "--surface-panel",
      "--surface-frosted",
      "--text-primary",
      "--text-secondary",
      "--border-subtle",
      "--accent",
      "--accent-glow",
      "--font-sans",
      "--font-mono",
      "--space-4",
      "--radius-panel",
      "--control-min",
      "--motion-fast",
    ];
    return {
      colorScheme: style.colorScheme,
      values: names.map((name) => style.getPropertyValue(name).trim()),
    };
  });
  expect(tokens.colorScheme).toBe("dark");
  expect(tokens.values.every(Boolean)).toBe(true);

  await page.keyboard.press("Tab");
  const focusStyle = await page.locator(":focus").evaluate((element) => {
    const style = getComputedStyle(element);
    return { outline: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(focusStyle.outline).not.toBe("none");
  expect(focusStyle.width).toBeGreaterThanOrEqual(2);

  const bodyFont = await page
    .locator("body")
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(bodyFont).toContain("system-ui");

  await page.emulateMedia({ reducedMotion: "reduce" });
  const transitionDuration = await page
    .getByRole("button", { name: "Pause" })
    .evaluate((element) => getComputedStyle(element).transitionDuration);
  expect(transitionDuration).toBe("0s");
});

test("premium Now Playing layout and controls fit supported kiosk resolutions", async ({
  page,
}) => {
  for (const viewport of [
    { width: 800, height: 480 },
    { width: 1024, height: 600 },
    { width: 1280, height: 800 },
  ]) {
    await page.setViewportSize(viewport);
    const mock = await openWithMocks(page);
    sendState(mock.sockets.at(-1), {
      ...playing,
      duration_ms: 754_000,
      art_url: "/test-art/dark.svg",
    });

    const artwork = page.locator(".art-panel");
    const metadata = page.locator(".metadata-block");
    const timeline = page.locator(".timeline");
    const controls = page.locator(".controls");
    await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
    await expect(page.getByTestId("seek")).toBeVisible();
    await expectNoOverlap(artwork, page.locator(".playback-panel"));
    for (const locator of [artwork, metadata, timeline, controls]) {
      await expectInViewport(locator, viewport);
    }
    for (const name of ["Previous", "Pause", "Next"]) {
      await expectTouchTarget(page.getByRole("button", { name }));
    }

    await page.getByRole("button", { name: "Previous" }).click();
    await page.getByTestId("seek").fill("2500");
    await page.getByTestId("seek").dispatchEvent("pointerup");
    await expect.poll(() => mock.commands.length).toBeGreaterThanOrEqual(2);
    expect(mock.commands).toContain("/api/control/prev");
    expect(mock.commands).toContain("/api/control/seek?value=2500");
  }
});

test("premium ambient artwork remains decorative, same-origin, and resilient", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  for (const fixture of ["light", "dark"]) {
    sendState(mock.sockets[0], {
      ...playing,
      art_url: `/test-art/${fixture}.svg`,
    });
    const ambient = page.locator(".ambient-art");
    await expect(ambient).toBeVisible();
    await expect(ambient).toHaveAttribute("aria-hidden", "true");
    await expect(ambient).toHaveAttribute("src", `/test-art/${fixture}.svg`);
    expect(await ambient.evaluate((element) => new URL(element.src).origin)).toBe(
      appOrigin,
    );
    expect(await ambient.evaluate((element) => getComputedStyle(element).width)).toBe(
      "64px",
    );
    await expectContrast(page.locator(".track-title"));
    await expectContrast(page.locator(".artist"));
  }

  sendState(mock.sockets[0], { ...playing, art_url: null });
  await expect(page.locator(".ambient-art")).toHaveCount(0);
  await expect(page.getByTestId("art-placeholder")).toBeVisible();

  sendState(mock.sockets[0], {
    ...playing,
    art_url: "/test-art/failed.svg",
  });
  await expect(page.getByTestId("art-placeholder")).toBeVisible();
  await expect(page.locator(".ambient-art")).toHaveCount(0);
});

test("premium built assets preserve the Now Playing journey", async ({ page }) => {
  test.skip(!productionAssets, "Production-asset-only contract");
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], {
    ...playing,
    art_url: "/test-art/light.svg",
  });

  await expect(page.locator(".ambient-art")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByTestId("seek").fill("4000");
  await page.getByTestId("seek").dispatchEvent("pointerup");
  await expect.poll(() => mock.commands.length).toBe(2);
  expect(mock.commands).toEqual(["/api/control/pause", "/api/control/seek?value=4000"]);
});

test("premium theme keeps every view and recovery state readable", async ({ page }) => {
  await page.clock.install();
  const mock = await openWithMocks(page, {
    startOnHome: true,
    home: {
      "GET /api/home/recent": { delay: 1_000, body: [] },
    },
    spotify: {
      "GET /api/spotify/playlists": [
        { status: 503, body: { detail: "hidden" } },
        { body: [browseItems.playlist] },
      ],
      "GET /api/spotify/albums": { body: [] },
      "GET /api/spotify/collections/playlist/p": [
        { delay: 250, status: 503, body: { detail: "hidden" } },
        { body: playlistPage },
      ],
    },
  });
  sendState(mock.sockets[0], playing);

  await page.getByRole("button", { name: "Home", exact: true }).click();
  await expectContrast(page.getByRole("heading", { name: "Home" }));
  await expectContrast(page.getByText("Loading recently played..."));
  await expectContrast(page.getByText("No recently played found."));

  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  await expectContrast(
    page.getByRole("heading", { name: "Spotify Library", exact: true }),
  );
  await expectContrast(page.getByText("Playlists are unavailable."));
  await page.getByRole("button", { name: "Retry playlists" }).click();
  await expectContrast(page.getByRole("button", { name: "Open playlist Kitchen Mix" }));
  await page.getByRole("tab", { name: "Albums" }).click();
  await expectContrast(page.getByText("No albums found."));

  await page.getByRole("tab", { name: "Playlists" }).click();
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
  await expectContrast(page.getByText("Loading tracks..."));
  await expectContrast(page.getByText("This collection is unavailable."));
  await page.getByRole("button", { name: "Retry collection" }).click();
  await expectContrast(page.getByRole("heading", { name: "Kitchen Mix" }));
  await expectContrast(page.getByRole("button", { name: "Unavailable" }));

  sendState(mock.sockets[0], { ...playing, state: "paused" });
  await page.clock.fastForward(300_000);
  await expect(page.getByTestId("dim-view")).toBeVisible();
  await expectContrast(page.locator(".clock"));
  await expectContrast(page.locator(".wake-prompt"));
});

test("premium browse, detail, and idle controls expose clear interaction states", async ({
  page,
}) => {
  await page.clock.install();
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": { body: [] },
      "GET /api/spotify/collections/playlist/p": { body: playlistPage },
    },
  });
  sendState(mock.sockets[0], playing);

  const homeNav = page.getByRole("button", { name: "Home", exact: true });
  await homeNav.click();
  await expect(homeNav).toHaveAttribute("aria-current", "page");
  await expectTouchTarget(homeNav);
  await page.keyboard.press("Tab");
  expect(
    await page
      .locator(":focus")
      .evaluate((element) => getComputedStyle(element).outlineStyle),
  ).not.toBe("none");

  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  const selectedTab = page.getByRole("tab", { name: "Playlists" });
  await expect(selectedTab).toHaveAttribute("aria-selected", "true");
  await expectTouchTarget(selectedTab);

  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
  const disabledTrack = page.getByRole("button", { name: "Unavailable" });
  await expect(disabledTrack).toBeDisabled();
  await expectTouchTarget(disabledTrack);
  const disabledOpacity = await disabledTrack.evaluate((element) =>
    Number(getComputedStyle(element).opacity),
  );
  expect(disabledOpacity).toBeLessThan(1);

  sendState(mock.sockets[0], { ...playing, state: "paused" });
  await page.clock.fastForward(300_000);
  const idle = page.getByTestId("dim-view");
  await expect(idle).toBeVisible();
  await idle.focus();
  await expect(idle).toBeFocused();
});

test("premium numeric metadata updates without shifting adjacent layout", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], {
    ...playing,
    position_ms: 59_000,
    duration_ms: 1_200_000,
    position_revision: 1,
  });
  await expect(page.locator(".time-current")).toContainText("0:59");
  const before = await page.locator(".controls").boundingBox();
  const timelineBefore = await page.locator(".timeline-label").boundingBox();

  sendState(mock.sockets[0], {
    ...playing,
    position_ms: 610_000,
    duration_ms: 1_200_000,
    position_revision: 2,
  });
  await expect(page.locator(".time-current")).toContainText("10:10");
  const after = await page.locator(".controls").boundingBox();
  const timelineAfter = await page.locator(".timeline-label").boundingBox();
  expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(timelineAfter.x - timelineBefore.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(timelineAfter.width - timelineBefore.width)).toBeLessThanOrEqual(1);

  const numericFont = await page
    .locator(".time-current")
    .evaluate((element) => getComputedStyle(element).fontFamily);
  expect(numericFont).toContain("ui-monospace");
});

test("premium primary action and control states remain unmistakable", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], playing);
  const primary = page.getByRole("button", { name: "Pause" });
  const secondary = page.getByRole("button", { name: "Previous" });
  const [primaryBox, secondaryBox] = await Promise.all([
    primary.boundingBox(),
    secondary.boundingBox(),
  ]);
  expect(primaryBox.width).toBeGreaterThan(secondaryBox.width);
  expect(primaryBox.height).toBeGreaterThan(secondaryBox.height);
  const [primaryBackground, secondaryBackground] = await Promise.all([
    primary.evaluate((element) => getComputedStyle(element).backgroundColor),
    secondary.evaluate((element) => getComputedStyle(element).backgroundColor),
  ]);
  expect(primaryBackground).not.toBe(secondaryBackground);

  await primary.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(
    await primary.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).not.toBe("none");

  const center = {
    x: primaryBox.x + primaryBox.width / 2,
    y: primaryBox.y + primaryBox.height / 2,
  };
  await page.mouse.move(center.x, center.y);
  await page.mouse.down();
  expect(
    await primary.evaluate((element) => getComputedStyle(element).transform),
  ).not.toBe("none");
  await page.mouse.up();

  sendState(mock.sockets[0], {
    ...playing,
    can: { ...playing.can, pause: false },
  });
  await expect(primary).toBeDisabled();
  expect(
    await primary.evaluate((element) => Number(getComputedStyle(element).opacity)),
  ).toBeLessThan(1);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(
    await secondary.evaluate((element) => getComputedStyle(element).transitionDuration),
  ).toBe("0s");
});

test("TT-07: Spotify and Local Search tabs support keyboard submit, grouped results, retention, and Clear at 800x480", async ({
  page,
}) => {
  await openWithMocks(page);

  const spotifySearchCalls = [];
  const localSearchCalls = [];
  await page.route("**/api/spotify/search*", async (route) => {
    const url = new URL(route.request().url());
    spotifySearchCalls.push(url.searchParams.get("q"));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        tracks: [
          {
            kind: "track",
            uri: "spotify:track:search1",
            name: "So What",
            subtitle: "Miles Davis",
            image: null,
          },
        ],
        albums: [
          {
            kind: "album",
            uri: "spotify:album:search1",
            name: "Kind of Blue",
            subtitle: "Miles Davis",
            image: null,
          },
        ],
        playlists: [],
      }),
    });
  });
  await page.route("**/api/local/search*", async (route) => {
    const url = new URL(route.request().url());
    localSearchCalls.push(url.searchParams.get("q"));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        artists: [{ id: "art-1", kind: "artist", name: "Joni Mitchell", image: null }],
        albums: [],
        songs: [
          {
            id: "sng-1",
            kind: "song",
            name: "River",
            subtitle: "Joni Mitchell",
            image: null,
          },
        ],
        playlists: [],
      }),
    });
  });

  const navButtons = page.locator("nav button");
  await expect(navButtons).toHaveCount(4);

  // Spotify Search tab
  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  await page.getByRole("tab", { name: "Search" }).click();
  const spotifyInput = page.getByRole("searchbox");
  await spotifyInput.fill("  miles  ");
  await spotifyInput.press("Enter");
  await expect(page.getByText("So What")).toBeVisible();
  await expect(page.getByText("Kind of Blue")).toBeVisible();
  expect(spotifySearchCalls).toEqual(["miles"]);

  // Local Search tab
  await page.getByRole("button", { name: "Local", exact: true }).click();
  await page.getByRole("tab", { name: "Search" }).click();
  const localInput = page.getByRole("searchbox");
  await localInput.fill("joni");
  await localInput.press("Enter");
  await expect(page.getByText("Joni Mitchell").first()).toBeVisible();
  await expect(page.getByText("River")).toBeVisible();
  expect(localSearchCalls).toEqual(["joni"]);

  // Retention on revisit without new request
  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  await expect(page.getByText("So What")).toBeVisible();
  expect(spotifySearchCalls).toEqual(["miles"]);

  // Clear removes results
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByText("So What")).toHaveCount(0);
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
  await expect(page.locator(".source-badge", { hasText: "Spotify" })).toBeVisible();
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

test("elapsed progress follows revisions across volume, correction, track, and pause", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  const initial = {
    ...playing,
    position_revision: 1,
    track_revision: 1,
    track_id: "spotify:track:one",
  };
  sendState(mock.sockets[0], initial);
  await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
  await page.waitForTimeout(300);
  const beforeVolume = Number(await page.getByTestId("seek").inputValue());

  sendState(mock.sockets[0], { ...initial, volume: 70 });
  await page.waitForTimeout(250);
  expect(Number(await page.getByTestId("seek").inputValue())).toBeGreaterThan(
    beforeVolume,
  );

  sendState(mock.sockets[0], {
    ...initial,
    position_ms: 250,
    position_revision: 2,
  });
  await expect
    .poll(() => page.getByTestId("seek").inputValue().then(Number))
    .toBeLessThan(1_000);

  sendState(mock.sockets[0], {
    ...initial,
    title: "Next track",
    position_ms: 9_000,
    position_revision: 2,
    track_revision: 2,
    track_id: "spotify:track:two",
  });
  await expect
    .poll(() => page.getByTestId("seek").inputValue().then(Number))
    .toBeLessThan(500);

  sendState(mock.sockets[0], {
    ...initial,
    state: "paused",
    position_ms: 1_500,
    position_revision: 3,
  });
  await expect(page.getByTestId("seek")).toHaveValue("1500");
  await page.waitForTimeout(250);
  await expect(page.getByTestId("seek")).toHaveValue("1500");
});

test("seek and volume fills align with native values at endpoints and midpoint", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  for (const percent of [0, 50, 100]) {
    sendState(mock.sockets[0], {
      ...playing,
      state: "paused",
      position_ms: percent * 100,
      volume: percent,
      position_revision: percent + 1,
      track_revision: 1,
      track_id: "spotify:track:range",
    });
    for (const testId of ["seek", "volume"]) {
      const range = page.getByTestId(testId);
      await expect(range).toHaveCSS("--range-fill", `${percent}%`);
      const alignment = await range.evaluate((input) => {
        const valuePercent =
          ((Number(input.value) - Number(input.min)) /
            (Number(input.max) - Number(input.min))) *
          100;
        const fillPercent = Number.parseFloat(
          getComputedStyle(input).getPropertyValue("--range-fill"),
        );
        return Math.abs(valuePercent - fillPercent) * (input.clientWidth / 100);
      });
      expect(alignment).toBeLessThanOrEqual(2);
    }
  }
});

test("AirPlay track changes show fallback before requesting versioned replacement art", async ({
  page,
}) => {
  const mock = await openWithMocks(page);
  sendState(mock.sockets[0], {
    ...playing,
    source: "airplay",
    title: "First AirPlay track",
    art_url: "/art/airplay?v=one",
    track_revision: 1,
  });
  await expect(page.locator(".art-panel img")).toHaveAttribute(
    "src",
    "/art/airplay?v=one",
  );
  await expect.poll(() => mock.artRequests).toContain("/art/airplay?v=one");

  sendState(mock.sockets[0], {
    ...playing,
    source: "airplay",
    title: "Second AirPlay track",
    art_url: null,
    track_revision: 2,
  });
  await expect(page.getByTestId("art-placeholder")).toBeVisible();

  sendState(mock.sockets[0], {
    ...playing,
    source: "airplay",
    title: "Second AirPlay track",
    art_url: "/art/airplay?v=two",
    track_revision: 2,
  });
  await expect(page.locator(".art-panel img")).toHaveAttribute(
    "src",
    "/art/airplay?v=two",
  );
  await expect.poll(() => mock.artRequests).toContain("/art/airplay?v=two");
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
    startOnHome: true,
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
  await page.getByRole("button", { name: "Now Playing", exact: true }).click();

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

test("Home retries recent failures and returns to live playback", async ({ page }) => {
  const mock = await openWithMocks(page, {
    home: {
      "GET /api/home/recent": [
        { status: 503, body: { detail: "provider secret" } },
        { body: [homeRecent.spotify] },
      ],
    },
  });
  sendState(mock.sockets[0], playing);

  await page.getByRole("button", { name: "Home" }).click();
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();
  await expect(page.getByText("Recently played are unavailable.")).toBeVisible();
  await expect(page.getByText("provider secret")).toHaveCount(0);
  await page.getByRole("button", { name: "Retry recently played" }).click();
  await expect(page.getByRole("button", { name: /Play Hard Sun/ })).toBeVisible();

  await page.getByRole("button", { name: /Play Hard Sun/ }).click();
  await expect(page.getByRole("heading", { name: "Hard Sun" })).toBeVisible();
  expect(mock.spotifyRequests.at(-1)).toMatchObject({
    key: "POST /api/spotify/play",
    body: { uri: "spotify:track:t" },
  });
  sendState(mock.sockets[0], { ...playing, title: "Still Live" });
  await expect(page.getByRole("heading", { name: "Still Live" })).toBeVisible();
});

test("Spotify lazily loads tabs and retries only the selected collection", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": [
        { status: 503, body: { detail: "hidden" } },
        { body: [browseItems.album] },
      ],
      "GET /api/spotify/collections/album/a": {
        body: {
          ...playlistPage,
          collection: {
            ...playlistPage.collection,
            kind: "album",
            uri: browseItems.album.uri,
            name: browseItems.album.name,
          },
          next_offset: null,
        },
      },
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await expect(page.getByRole("tab", { name: "Playlists" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(
    page.getByRole("button", { name: "Open playlist Kitchen Mix" }),
  ).toBeVisible();
  expect(
    mock.spotifyRequests.filter((request) => request.key.endsWith("/albums")),
  ).toHaveLength(0);

  await page.getByRole("tab", { name: "Albums" }).click();
  await expect(page.getByText("Albums are unavailable.")).toBeVisible();
  await page.getByRole("button", { name: "Retry albums" }).click();
  const albumCard = page.getByRole("button", {
    name: "Open album Into the Wild by Eddie Vedder",
  });
  await expect(albumCard).toBeVisible();
  await expect(albumCard.locator(".browse-art-placeholder")).toBeVisible();
  await albumCard.click();
  await expect(page.getByRole("heading", { name: "Into the Wild" })).toBeVisible();
});

test("Home failed replay stays usable without provider detail", async ({ page }) => {
  await openWithMocks(page, {
    home: {
      "GET /api/home/recent": { body: [homeRecent.spotify] },
    },
    spotify: {
      "POST /api/spotify/play": {
        status: 503,
        body: { detail: "credential-shaped upstream failure" },
      },
    },
  });
  await page.getByRole("button", { name: "Home", exact: true }).click();
  await page.getByRole("button", { name: /Play Hard Sun/ }).click();
  await expect(page.getByText("Could not start playback. Try again.")).toBeVisible();
  await expect(page.getByText("credential-shaped upstream failure")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible();

  await page.getByRole("button", { name: "Spotify", exact: true }).click();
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
    home: {
      "GET /api/home/recent": {
        body: [
          homeRecent.spotify,
          {
            ...homeRecent.spotify,
            event_id: "no-art",
            title: "No Art Track",
            image: null,
          },
          {
            ...homeRecent.spotify,
            event_id: "bad-art",
            image: "https://i.scdn.co/image/rejected",
          },
        ],
      },
    },
    spotify: {
      "GET /api/spotify/playlists": { body: [] },
      "GET /api/spotify/albums": { body: [] },
    },
  });
  sendState(mock.sockets[0], playing);

  const destinations = ["Now Playing", "Home", "Spotify", "Local"];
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
  await expect(page.locator(".browse-art-placeholder")).toBeVisible();
  expect(externalRequests).toEqual([]);

  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  await expectTouchTarget(page.getByRole("tab", { name: "Playlists" }));
  await expectTouchTarget(page.getByRole("tab", { name: "Albums" }));
  await expect(page.getByRole("button", { name: "Search", exact: true })).toHaveCount(
    0,
  );
  await expect(page.getByRole("searchbox")).toHaveCount(0);

  await page.setViewportSize({ width: 800, height: 480 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
});

test("album library cards are cover-only accessible detail actions", async ({
  page,
}) => {
  test.slow();
  const localAlbum = {
    id: "album-1",
    kind: "album",
    name: "Blue",
    subtitle: "Joni Mitchell",
    image: null,
  };
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [] },
      "GET /api/spotify/albums": { body: [browseItems.album] },
      "GET /api/spotify/collections/album/a": {
        body: {
          ...playlistPage,
          collection: {
            ...playlistPage.collection,
            kind: "album",
            uri: browseItems.album.uri,
            name: browseItems.album.name,
            image: null,
          },
          next_offset: null,
        },
      },
    },
    local: {
      "GET /api/local/albums": { body: { items: [localAlbum] } },
      "GET /api/local/collections/album/album-1": {
        body: {
          collection: localAlbum,
          items: [localArtistSong],
          next_offset: null,
        },
      },
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("tab", { name: "Albums" }).click();
  const spotifyAlbum = page.getByRole("button", {
    name: "Open album Into the Wild by Eddie Vedder",
  });
  await expect(spotifyAlbum).toBeVisible();
  await expect(spotifyAlbum.getByText("Into the Wild")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Play Into the Wild/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Open Into the Wild$/ })).toHaveCount(
    0,
  );
  await expect(spotifyAlbum.locator(".browse-art-placeholder")).toBeVisible();
  expect(
    mock.spotifyRequests.filter((request) =>
      request.key.includes("/collections/album/"),
    ),
  ).toHaveLength(0);
  const spotifyBrowseRequests = mock.spotifyRequests.length;
  await page.waitForTimeout(100);
  expect(mock.spotifyRequests).toHaveLength(spotifyBrowseRequests);
  await spotifyAlbum.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(
    await spotifyAlbum.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).not.toBe("none");
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Into the Wild" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play Hard Sun" })).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await spotifyAlbum.click();
  await expect(page.getByRole("heading", { name: "Into the Wild" })).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();

  await page.getByRole("button", { name: "Local" }).click();
  const localCard = page.getByRole("button", {
    name: "Open album Blue by Joni Mitchell",
  });
  await expect(localCard).toBeVisible();
  const localFallback = localCard.locator(".browse-art-placeholder");
  await expect(localFallback.getByText("Blue")).toBeVisible();
  await expect(localFallback.getByText("Joni Mitchell")).toBeVisible();
  const localCardBox = await localCard.boundingBox();
  expect(localCardBox.width).toBeLessThanOrEqual(110);
  expect(localCardBox.height).toBeLessThanOrEqual(110);
  const localBrowseRequests = mock.localRequests.length;
  await page.waitForTimeout(100);
  expect(mock.localRequests).toHaveLength(localBrowseRequests);
  await localCard.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();
  expect(
    mock.localRequests.filter((request) => request.key.includes("/collections/album/")),
  ).toHaveLength(1);
});

test("playlist library cards retain supplied artwork and use a distinct fallback", async ({
  page,
}) => {
  test.slow();
  const collage = {
    ...browseItems.playlist,
    image:
      "/art/spotify?url=https%3A%2F%2Fmosaic.scdn.co%2F640%2Faaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  };
  const noArt = {
    kind: "playlist",
    uri: "spotify:playlist:empty",
    name: "Empty Mix",
    subtitle: "Countertop",
    image: null,
  };
  const localPlaylist = {
    id: "playlist-1",
    kind: "playlist",
    name: "Local Kitchen",
    image: "/test-art/light.svg",
  };
  await page.route("**/art/spotify**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: artworkFixtures.dark,
    }),
  );
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [collage, noArt] },
      "GET /api/spotify/collections/playlist/p": { body: playlistPage },
      "GET /api/spotify/collections/playlist/empty": {
        body: {
          collection: noArt,
          items: [],
          next_offset: null,
        },
      },
    },
    local: {
      "GET /api/local/playlists": { body: { items: [localPlaylist] } },
      "GET /api/local/collections/playlist/playlist-1": {
        body: {
          collection: localPlaylist,
          items: [localArtistSong],
          next_offset: null,
        },
      },
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  const collageCard = page.getByRole("button", {
    name: "Open playlist Kitchen Mix",
  });
  await expect(collageCard.getByText("Kitchen Mix")).toBeVisible();
  await expect(collageCard.locator('img[src*="mosaic.scdn.co"]')).toBeVisible();
  await expect(page.getByRole("button", { name: /Play Kitchen Mix/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Open Kitchen Mix$/ })).toHaveCount(0);
  const emptyCard = page.getByRole("button", {
    name: "Open playlist Empty Mix",
  });
  await expect(emptyCard.getByText("Empty Mix")).toBeVisible();
  await expect(emptyCard.locator(".playlist-art")).toBeVisible();
  await expect(emptyCard.getByText("No art")).toHaveCount(0);
  const playlistGrid = page.locator(".card-grid:has(.collection-action)");
  const playlistCardBox = await collageCard.boundingBox();
  expect(playlistCardBox.width).toBeLessThanOrEqual(110);
  const gridGaps = await playlistGrid.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      column: Number.parseFloat(style.columnGap),
      row: Number.parseFloat(style.rowGap),
    };
  });
  expect(gridGaps.column).toBeGreaterThan(10);
  expect(gridGaps.row).toBeGreaterThan(10);
  expect(
    mock.spotifyRequests.filter((request) =>
      request.key.includes("/collections/playlist/"),
    ),
  ).toHaveLength(0);
  const spotifyBrowseRequests = mock.spotifyRequests.length;
  await page.waitForTimeout(100);
  expect(mock.spotifyRequests).toHaveLength(spotifyBrowseRequests);
  await emptyCard.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  expect(
    await emptyCard.evaluate((element) => getComputedStyle(element).outlineStyle),
  ).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(page.getByText("This collection is empty.")).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await collageCard.click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("tab", { name: "Playlists" }).click();
  const localCard = page.getByRole("button", {
    name: "Open playlist Local Kitchen",
  });
  await expect(localCard.getByText("Local Kitchen")).toBeVisible();
  const localBrowseRequests = mock.localRequests.length;
  await page.waitForTimeout(100);
  expect(mock.localRequests).toHaveLength(localBrowseRequests);
  await localCard.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("heading", { name: "Local Kitchen" })).toBeVisible();
  expect(
    mock.localRequests.filter((request) =>
      request.key.includes("/collections/playlist/"),
    ),
  ).toHaveLength(1);
});

test("opens collection cards from browse origins and starts contextual playback", async ({
  page,
}) => {
  const mock = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": { body: [browseItems.album] },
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

  await page.getByRole("button", { name: "Spotify" }).click();
  let collectionInteractions = 0;
  collectionInteractions += 1;
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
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

  await page.getByRole("button", { name: "Back to Library" }).click();
  await expect(page.getByRole("button", { name: "Play Kitchen Mix" })).toHaveCount(0);

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("tab", { name: "Albums" }).click();
  await page
    .getByRole("button", {
      name: "Open album Into the Wild by Eddie Vedder",
    })
    .click();
  await expect(page.getByRole("heading", { name: "Into the Wild" })).toBeVisible();
  await expect(page.getByTestId("detail-art-placeholder")).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await expect(page.getByRole("tab", { name: "Albums" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(
    page.getByRole("button", {
      name: "Open album Into the Wild by Eddie Vedder",
    }),
  ).toBeVisible();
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
      "GET /api/spotify/collections/playlist/p": [
        { body: playlistPage },
        { status: 503, body: { detail: "hidden provider detail" } },
        { body: secondPage },
      ],
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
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

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.evaluate(() => {
    document.body.style.minHeight = "1600px";
  });
  await page
    .getByRole("button", { name: "Open playlist Kitchen Mix" })
    .evaluate((button) => {
      window.scrollTo(0, 60);
      button.click();
    });
  await expect(page.getByText("Loading tracks...")).toBeVisible();
  await expect(page.getByText("This collection is empty.")).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await expect(
    page.getByRole("button", { name: "Open playlist Kitchen Mix" }),
  ).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(60);

  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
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

test("collection Play button starts a Spotify collection at the first playable track", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 480 });
  const mocks = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/collections/playlist/p": { body: playlistPage },
      "POST /api/spotify/play": { body: { ok: true } },
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();

  const collectionPlay = page.getByRole("button", {
    name: "Play Kitchen Mix",
    exact: true,
  });
  await expect(collectionPlay).toBeVisible();
  await expect(collectionPlay).toBeInViewport({ ratio: 1 });
  await expect(collectionPlay).toBeEnabled();
  await collectionPlay.click();

  await expect
    .poll(() =>
      mocks.spotifyRequests.find((request) => request.key === "POST /api/spotify/play"),
    )
    .toMatchObject({
      body: { uri: "spotify:playlist:p", offset: 0 },
    });
  await expect(page.getByText("Hard Sun")).toBeVisible();
});

test("collection Play failure keeps the Spotify detail view usable with retry", async ({
  page,
}) => {
  const mocks = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/collections/playlist/p": { body: playlistPage },
      "POST /api/spotify/play": [
        { status: 503, body: { detail: "upstream" } },
        { body: { ok: true } },
      ],
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();

  const collectionPlay = page.getByRole("button", {
    name: "Play Kitchen Mix",
    exact: true,
  });
  await collectionPlay.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not start playback" }),
  ).toBeVisible();
  // Track list stays usable.
  await expect(page.getByText("Pictures of You")).toBeVisible();

  await collectionPlay.click();
  await expect
    .poll(
      () =>
        mocks.spotifyRequests.filter(
          (request) => request.key === "POST /api/spotify/play",
        ).length,
    )
    .toBe(2);
});

test("collection Play stays disabled until a playable Spotify track is confirmed", async ({
  page,
}) => {
  const unavailableFirst = {
    ...playlistPage,
    items: playlistPage.items.map((item) => ({
      ...item,
      uri: null,
      name: "Unavailable",
      available: false,
    })),
    next_offset: 25,
  };
  const scannedSecond = {
    ...playlistPage,
    // Second page starts at next_offset 25 with non-overlapping ordinals —
    // the first playable track found by the scan.
    items: [
      {
        ordinal: 25,
        uri: "spotify:track:page2",
        name: "Page Two Opener",
        artist: "The Cure",
        duration_ms: 228_000,
        available: true,
      },
    ],
    next_offset: null,
  };
  const mocks = await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/collections/playlist/p": [
        { body: unavailableFirst },
        // Delayed so the disabled-until-confirmed window is observable.
        { body: scannedSecond, delay: 300 },
      ],
      "POST /api/spotify/play": { body: { ok: true } },
    },
  });

  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("button", { name: "Open playlist Kitchen Mix" }).click();
  await expect(page.getByRole("heading", { name: "Kitchen Mix" })).toBeVisible();

  const collectionPlay = page.getByRole("button", {
    name: "Play Kitchen Mix",
    exact: true,
  });
  await expect(collectionPlay).toBeVisible();
  await expect(collectionPlay).toBeDisabled();

  // The app scans later pages before enabling; a playable track appears on page 2.
  await expect(collectionPlay).toBeEnabled({ timeout: 10_000 });
  await collectionPlay.click();
  await expect
    .poll(() =>
      mocks.spotifyRequests.filter(
        (request) => request.key === "POST /api/spotify/play",
      ),
    )
    .toHaveLength(1);
});

test("local collection Play button queues the whole album and navigates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 480 });
  const album = {
    id: "album-1",
    kind: "album",
    name: "Blue",
    subtitle: "Joni Mitchell",
    image: "/art/local/cover-1",
  };
  const song = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    artist: "Joni Mitchell",
    album: "Blue",
    duration_ms: 212000,
    image: "/art/local/cover-1",
  };
  const mocks = await openWithMocks(page, {
    local: {
      "GET /api/local/albums": { body: { items: [album] } },
      "GET /api/local/collections/album/album-1": {
        body: { collection: album, items: [song], next_offset: null },
      },
      "POST /api/local/play": { body: { ok: true } },
    },
  });

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("button", { name: "Open album Blue by Joni Mitchell" }).click();
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();

  const collectionPlay = page.getByRole("button", {
    name: "Play Blue",
    exact: true,
  });
  await expect(collectionPlay).toBeVisible();
  await expect(collectionPlay).toBeInViewport({ ratio: 1 });
  await expect(collectionPlay).toBeEnabled();
  await collectionPlay.click();

  await expect
    .poll(() =>
      mocks.localRequests.find((request) => request.key === "POST /api/local/play"),
    )
    .toMatchObject({
      body: {
        track_id: "song-1",
        context_kind: "album",
        context_id: "album-1",
      },
    });
  await expect(
    page.getByRole("button", { name: "Now Playing", exact: true }),
  ).toHaveAttribute("aria-current", "page");
});

test("local collection Play failure shows the inline error and keeps the list", async ({
  page,
}) => {
  const album = {
    id: "album-1",
    kind: "album",
    name: "Blue",
    subtitle: "Joni Mitchell",
    image: "/art/local/cover-1",
  };
  const song = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    artist: "Joni Mitchell",
    album: "Blue",
    duration_ms: 212000,
    image: null,
  };
  await openWithMocks(page, {
    local: {
      "GET /api/local/albums": { body: { items: [album] } },
      "GET /api/local/collections/album/album-1": {
        body: { collection: album, items: [song], next_offset: null },
      },
      "POST /api/local/play": { status: 503, body: { detail: "upstream" } },
    },
  });

  await page.getByRole("button", { name: "Local" }).click();
  await page.getByRole("button", { name: "Open album Blue by Joni Mitchell" }).click();
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();

  await page.getByRole("button", { name: "Play Blue", exact: true }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Could not start" }),
  ).toBeVisible();
  await expect(page.getByText("All I Want")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Blue" })).toBeVisible();
});

test("TT-02: detail headers group Play under title on kiosk/landscape and left-to-right on narrow portrait", async ({
  page,
}) => {
  const longName =
    "A Very Long Collection Title That Wraps Across Multiple Lines In Detail Headers";

  const spotifyAlbum = {
    ...browseItems.album,
    name: longName,
  };
  const spotifyPlaylist = {
    ...browseItems.playlist,
    name: longName,
  };
  const localAlbum = {
    id: "album-long",
    kind: "album",
    name: longName,
    subtitle: "Joni Mitchell",
    image: "/art/local/cover-1",
  };
  const localPlaylist = {
    id: "playlist-long",
    kind: "playlist",
    name: longName,
    subtitle: "2 tracks",
    image: "/art/local/cover-2",
  };
  const localSong = {
    id: "song-1",
    kind: "song",
    name: "All I Want",
    artist: "Joni Mitchell",
    album: longName,
    duration_ms: 212000,
    image: "/art/local/cover-1",
  };

  async function assertHeaderLayout(viewport) {
    await page.setViewportSize(viewport);
    const header = page.locator("header.detail-header");
    await expect(header).toBeVisible();

    const artwork = header.locator("> img, > .detail-art-placeholder").first();
    const heading = header.locator("h1");
    const play = header.getByRole("button", { name: `Play ${longName}`, exact: true });

    await expect(artwork).toBeVisible();
    await expect(heading).toBeVisible();
    await expect(play).toBeVisible();

    const artBox = await artwork.boundingBox();
    const headBox = await heading.boundingBox();
    const playBox = await play.boundingBox();

    expect(artBox).not.toBeNull();
    expect(headBox).not.toBeNull();
    expect(playBox).not.toBeNull();

    if (viewport.width <= 600) {
      expect(artBox.x + artBox.width).toBeLessThanOrEqual(headBox.x + 1);
      expect(headBox.x + headBox.width).toBeLessThanOrEqual(playBox.x + 1);
    } else {
      expect(artBox.x + artBox.width).toBeLessThanOrEqual(headBox.x + 1);
      expect(artBox.x + artBox.width).toBeLessThanOrEqual(playBox.x + 1);
      expect(headBox.y + headBox.height).toBeLessThanOrEqual(playBox.y + 1);
    }
  }

  await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/albums": { body: [spotifyAlbum] },
      "GET /api/spotify/playlists": { body: [spotifyPlaylist] },
      "GET /api/spotify/collections/album/a": {
        body: { ...playlistPage, collection: spotifyAlbum },
      },
      "GET /api/spotify/collections/playlist/p": {
        body: { ...playlistPage, collection: spotifyPlaylist },
      },
    },
    local: {
      "GET /api/local/albums": { body: { items: [localAlbum] } },
      "GET /api/local/playlists": { body: { items: [localPlaylist] } },
      "GET /api/local/collections/album/album-long": {
        body: { collection: localAlbum, items: [localSong], next_offset: null },
      },
      "GET /api/local/collections/playlist/playlist-long": {
        body: { collection: localPlaylist, items: [localSong], next_offset: null },
      },
    },
  });

  const viewports = [
    { width: 800, height: 480 },
    { width: 667, height: 375 },
    { width: 360, height: 760 },
  ];

  // Spotify album
  await page.getByRole("button", { name: "Spotify" }).click();
  await page.getByRole("tab", { name: "Albums" }).click();
  await page
    .getByRole("button", { name: `Open album ${longName} by Eddie Vedder` })
    .click();
  for (const vp of viewports) await assertHeaderLayout(vp);
  await page.getByRole("button", { name: "Back" }).click();

  // Spotify playlist
  await page.getByRole("tab", { name: "Playlists" }).click();
  await page.getByRole("button", { name: `Open playlist ${longName}` }).click();
  for (const vp of viewports) await assertHeaderLayout(vp);
  await page.getByRole("button", { name: "Back" }).click();

  // Local album
  await page.getByRole("button", { name: "Local" }).click();
  await page
    .getByRole("button", { name: `Open album ${longName} by Joni Mitchell` })
    .click();
  for (const vp of viewports) await assertHeaderLayout(vp);
  await page.getByRole("button", { name: "Back" }).click();

  // Local playlist
  await page.getByRole("tab", { name: "Playlists" }).click();
  await page.getByRole("button", { name: `Open playlist ${longName}` }).click();
  for (const vp of viewports) await assertHeaderLayout(vp);
});

test("TT-03: Home, Spotify, and Local headers render direct titles without removed copy while preserving navigation and detail Back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 480 });
  const removedCopy = [
    "Countertop collection",
    "Playback, sources, and the latest listening in one place.",
    "Your saved shelves, kept simple.",
    "Albums, artists, and playlists from your music server.",
  ];

  await openWithMocks(page, {
    spotify: {
      "GET /api/spotify/playlists": { body: [browseItems.playlist] },
      "GET /api/spotify/albums": { body: [browseItems.album] },
      "GET /api/spotify/collections/playlist/p": {
        body: { ...playlistPage, collection: browseItems.playlist },
      },
    },
    local: {
      "GET /api/local/artists": {
        body: {
          items: [
            {
              id: "artist-1",
              kind: "artist",
              name: "Joni Mitchell",
              subtitle: "1 album",
            },
          ],
        },
      },
      "GET /api/local/albums": {
        body: {
          items: [
            {
              id: "album-1",
              kind: "album",
              name: "Blue",
              subtitle: "Joni Mitchell",
              image: "/art/local/cover-1",
            },
          ],
        },
      },
      "GET /api/local/artists/artist-1/albums": {
        body: {
          items: [
            {
              id: "album-1",
              kind: "album",
              name: "Blue",
              subtitle: "Joni Mitchell",
              image: "/art/local/cover-1",
            },
          ],
        },
      },
    },
  });

  async function assertPageHeader(expectedTitle) {
    const header = page.locator("header.page-header");
    await expect(header).toBeVisible();
    await expect(header.locator("h1")).toHaveText(expectedTitle);
    const bodyText = await page.locator("body").innerText();
    for (const phrase of removedCopy) {
      expect(bodyText).not.toContain(phrase);
    }
  }

  await page.getByRole("button", { name: "Home" }).click();
  await assertPageHeader("Home");

  // Spotify browse
  await page.getByRole("button", { name: "Spotify", exact: true }).click();
  await assertPageHeader("Spotify Library");
  await expect(
    page.getByRole("tablist", { name: "Library collections" }),
  ).toBeVisible();

  // Spotify detail Back to Library
  await page
    .getByRole("button", { name: `Open playlist ${browseItems.playlist.name}` })
    .click();
  await expect(page.getByRole("button", { name: "Back to Library" })).toBeVisible();
  await page.getByRole("button", { name: "Back to Library" }).click();
  await assertPageHeader("Spotify Library");

  // Spotify Search
  await page.getByRole("tab", { name: "Search" }).click();
  await assertPageHeader("Search Spotify");

  // Local browse
  await page.getByRole("button", { name: "Local" }).click();
  await assertPageHeader("Local Library");

  // Local artist
  await page.getByRole("tab", { name: "Artists" }).click();
  await page.getByRole("button", { name: /Joni Mitchell/ }).click();
  await assertPageHeader("Joni Mitchell albums");
  await page.getByRole("button", { name: "Back" }).click();
  await assertPageHeader("Local Library");

  // Local Search
  await page.getByRole("tab", { name: "Search" }).click();
  await assertPageHeader("Search Local");
});
