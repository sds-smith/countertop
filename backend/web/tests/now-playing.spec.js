import { expect, test } from "@playwright/test";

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

async function openWithMocks(page, options = {}) {
  const sockets = [];
  const commands = [];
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
  await page.routeWebSocket("**/ws", (socket) => {
    sockets.push(socket);
  });

  await page.goto("/");
  await expect.poll(() => sockets.length).toBeGreaterThan(0);
  return {
    sockets,
    commands,
    get healthChecks() {
      return healthIndex;
    },
  };
}

function sendState(socket, state) {
  socket.send(JSON.stringify({ type: "state", data: state }));
}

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
    const button = page.getByRole("button", { name });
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
  await expect(page.getByRole("button", { name: "Play" })).toBeEnabled();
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
