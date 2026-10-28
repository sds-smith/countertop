import assert from "node:assert/strict";
import test from "node:test";

import { IDLE_TIMEOUT_MS, consumeWake, idleModeAt } from "../helpers/idle-helpers.js";

test("idle mode applies only after non-playing inactivity and wake is consumed", () => {
  assert.equal(idleModeAt("active", "paused", 0, IDLE_TIMEOUT_MS), "dimmed");
  assert.equal(idleModeAt("active", "stopped", 0, IDLE_TIMEOUT_MS - 1), "active");
  assert.equal(idleModeAt("active", "playing", 0, IDLE_TIMEOUT_MS + 1), "active");
  assert.deepEqual(consumeWake("dimmed"), { mode: "active", consumed: true });
  assert.deepEqual(consumeWake("active"), { mode: "active", consumed: false });
});
