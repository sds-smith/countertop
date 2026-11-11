import assert from "node:assert/strict";
import test from "node:test";

import {
  clampProgress,
  currentProgress,
  deriveHomeSources,
  maySend,
  normalizeCapabilities,
  normalizePlayback,
  reconnectDelay,
  releaseSeek,
  updateVolumeThrottle,
} from "../helpers/playback-helpers.js";

test("capabilities normalize missing and non-boolean values to false", () => {
  assert.deepEqual(normalizeCapabilities({ play: true, pause: 1, next: false }), {
    play: true,
    pause: false,
    next: false,
    prev: false,
    seek: false,
    volume: false,
  });
});

test("playback values and progress are clamped to safe bounds", () => {
  const state = normalizePlayback({
    state: "playing",
    position_ms: 9_000,
    duration_ms: 5_000,
    volume: 150,
  });
  assert.equal(state.position_ms, 5_000);
  assert.equal(state.volume, 100);
  assert.equal(clampProgress(-1, 5_000), 0);
  assert.equal(clampProgress(6_000, 5_000), 5_000);
});

test("artwork accepts same-origin paths and rejects external URLs", () => {
  assert.equal(normalizePlayback({ art_url: "/art/airplay" }).art_url, "/art/airplay");
  assert.equal(normalizePlayback({ art_url: "//example.test/art" }).art_url, null);
  assert.equal(
    normalizePlayback({ art_url: "https://example.test/art" }).art_url,
    null,
  );
});

test("playing progress advances while connected and freezes while disconnected", () => {
  const state = normalizePlayback({
    state: "playing",
    position_ms: 1_000,
    duration_ms: 5_000,
  });
  assert.equal(currentProgress(state, 10_000, 11_500, true), 2_500);
  assert.equal(currentProgress(state, 10_000, 11_500, false), 1_000);
  assert.equal(
    currentProgress(
      normalizePlayback({ state: "paused", position_ms: 800 }),
      0,
      5_000,
      true,
    ),
    800,
  );
});

test("unknown and zero duration never produce an invalid progress value", () => {
  assert.equal(clampProgress(300, null), 300);
  assert.equal(clampProgress(300, 0), 0);
  assert.equal(releaseSeek(300, null), null);
  assert.equal(releaseSeek(300, 0), null);
});

test("reconnect retries immediately and exponentially backs off to five seconds", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7].map(reconnectDelay),
    [0, 250, 500, 1_000, 2_000, 4_000, 5_000, 5_000],
  );
});

test("commands require both connection and capability", () => {
  const state = normalizePlayback({ can: { next: true } });
  assert.equal(maySend(state, "next", true), true);
  assert.equal(maySend(state, "next", false), false);
  assert.equal(maySend(state, "play", true), false);
});

test("seek releases once at a clamped whole-millisecond value", () => {
  assert.equal(releaseSeek(2_500.8, 2_000), 2_000);
  assert.equal(releaseSeek(-10, 2_000), 0);
});

test("volume throttle sends at most every 200ms and always sends release", () => {
  let result = updateVolumeThrottle(null, 20, 0, false);
  assert.equal(result.value, 20);
  result = updateVolumeThrottle(result.state, 30, 100, false);
  assert.equal(result.value, null);
  result = updateVolumeThrottle(result.state, 40, 200, false);
  assert.equal(result.value, 40);
  result = updateVolumeThrottle(result.state, 45, 220, true);
  assert.equal(result.value, 45);
});

test("home sources stay ordered and preserve available browse behavior", () => {
  assert.deepEqual(deriveHomeSources(true, "available"), [
    {
      id: "spotify",
      label: "Spotify",
      availability: "available",
      destination: "library",
      enabled: true,
    },
    {
      id: "local",
      label: "Local",
      availability: "available",
      destination: "local",
      enabled: true,
    },
    {
      id: "airplay",
      label: "AirPlay",
      availability: "playback-only",
      destination: null,
      enabled: false,
    },
  ]);
});

test("home source order and disabled behavior survive unavailable browse sources", () => {
  assert.deepEqual(deriveHomeSources(false, "unavailable"), [
    {
      id: "spotify",
      label: "Spotify",
      availability: "unavailable",
      destination: "library",
      enabled: false,
    },
    {
      id: "local",
      label: "Local",
      availability: "unavailable",
      destination: "local",
      enabled: false,
    },
    {
      id: "airplay",
      label: "AirPlay",
      availability: "playback-only",
      destination: null,
      enabled: false,
    },
  ]);
});
