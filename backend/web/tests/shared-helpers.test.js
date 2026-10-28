import assert from "node:assert/strict";
import test from "node:test";

import { clamp, formatTime, safeText } from "../helpers/shared-helpers.js";

test("clamp bounds numeric and non-numeric values to the safe range", () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp("not a number", 2, 8), 2);
});

test("formatTime renders minutes:seconds and falls back for invalid values", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(65_000), "1:05");
  assert.equal(formatTime(-1), "--:--");
  assert.equal(formatTime(NaN), "--:--");
});

test("safeText trims strings and rejects non-string values", () => {
  assert.equal(safeText("  Hard Sun  "), "Hard Sun");
  assert.equal(safeText(null), "");
  assert.equal(safeText(42), "");
});
