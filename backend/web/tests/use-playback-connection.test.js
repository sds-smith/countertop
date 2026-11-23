import assert from "node:assert/strict";
import test from "node:test";

globalThis.document = { querySelector: () => null };

const { playbackMessageUpdate } = await import("../hooks/use-playback-connection.js");

test("connection state messages update elapsed anchors only when required", () => {
  const initial = playbackMessageUpdate(
    null,
    null,
    {
      state: "playing",
      position_ms: 1_000,
      duration_ms: 10_000,
      position_revision: 1,
      track_revision: 1,
      track_id: "track:one",
    },
    10_000,
  );
  assert.equal(initial.receivedAt, 10_000);

  const volume = playbackMessageUpdate(
    initial.state,
    initial.receivedAt,
    { ...initial.state, volume: 70 },
    12_000,
  );
  assert.equal(volume.receivedAt, 10_000);

  const corrected = playbackMessageUpdate(
    volume.state,
    volume.receivedAt,
    { ...volume.state, position_ms: 250, position_revision: 2 },
    13_000,
  );
  assert.equal(corrected.receivedAt, 13_000);
  assert.equal(corrected.state.position_ms, 250);
});
