import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import {
  APPROVED_PRODUCTION_LIMITS,
  assertWithinApprovedLimits,
  formatSizeReport,
  measureReleaseSizes,
} from "../scripts/verify-release.mjs";
import { buildProduction } from "../scripts/build-production.mjs";

async function makeReleaseFixture() {
  const root = await mkdtemp(path.join(tmpdir(), "countertop-release-"));
  await mkdir(path.join(root, "dist"));
  await Promise.all([
    writeFile(path.join(root, "dist", "app.js"), "const a=1;\n"),
    writeFile(path.join(root, "dist", "app.css"), "body{color:#000}\n"),
  ]);
  return root;
}

test("reports per-kind raw and gzip output against the checked-in approved limits", async (t) => {
  const root = await makeReleaseFixture();
  t.after(() => rm(root, { recursive: true, force: true }));

  const measurements = await measureReleaseSizes({ webRoot: root });
  assert.deepEqual(Object.keys(measurements), ["javascript", "css"]);
  for (const kind of ["javascript", "css"]) {
    assert.deepEqual(measurements[kind].approved, APPROVED_PRODUCTION_LIMITS[kind]);
    assert.ok(measurements[kind].output.raw > 0);
    assert.ok(measurements[kind].output.gzip > 0);
  }
  assert.match(
    formatSizeReport(measurements),
    /javascript: output \d+ raw \/ \d+ gzip bytes; approved limit \d+ raw \/ \d+ gzip bytes/,
  );
  assert.match(
    formatSizeReport(measurements),
    /css: output \d+ raw \/ \d+ gzip bytes; approved limit \d+ raw \/ \d+ gzip bytes/,
  );
  assert.doesNotThrow(() => assertWithinApprovedLimits(measurements));
});

test("never recalculates the approved limit from the output or source under test", async (t) => {
  const root = await makeReleaseFixture();
  t.after(() => rm(root, { recursive: true, force: true }));

  const measurements = await measureReleaseSizes({ webRoot: root });
  assert.equal(measurements.javascript.approved.raw, 42046);
  assert.equal(measurements.javascript.approved.gzip, 14779);
  assert.equal(measurements.css.approved.raw, 18534);
  assert.equal(measurements.css.approved.gzip, 4703);
});

test("release measurements use explicit limits and deterministic gzip", async (t) => {
  const root = await makeReleaseFixture();
  t.after(() => rm(root, { recursive: true, force: true }));

  const first = await measureReleaseSizes({ webRoot: root });
  const second = await measureReleaseSizes({ webRoot: root });

  assert.deepEqual(second, first);
  assert.deepEqual(first.javascript.approved, { raw: 42046, gzip: 14779 });
  assert.deepEqual(first.css.approved, { raw: 18534, gzip: 4703 });
});

test("Home interface remains governed by the frozen production budgets", () => {
  assert.deepEqual(APPROVED_PRODUCTION_LIMITS, {
    javascript: { raw: 42046, gzip: 14779 },
    css: { raw: 18534, gzip: 4703 },
  });
});

test("release identity and manifest schema remain deterministic across builds", async (t) => {
  const root = await mkdtemp(path.join(tmpdir(), "countertop-identity-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await Promise.all([
    writeFile(path.join(root, "app.js"), 'document.body.dataset.app = "ready";\n'),
    writeFile(path.join(root, "app.css"), "body { color: #123456; }\n"),
    writeFile(
      path.join(root, "index.html"),
      '<html><head></head><body><script type="module" src="/assets/app.js"></script></body></html>\n',
    ),
  ]);

  await buildProduction({ webRoot: root });
  const first = JSON.parse(
    await readFile(path.join(root, "dist", "manifest.json"), "utf8"),
  );
  await buildProduction({ webRoot: root });
  const second = JSON.parse(
    await readFile(path.join(root, "dist", "manifest.json"), "utf8"),
  );

  assert.deepEqual(Object.keys(first).sort(), ["files", "release_id", "version"]);
  assert.deepEqual(first.files, ["index.html", "app.js", "app.css"]);
  assert.equal(first.version, 2);
  assert.match(first.release_id, /^[0-9a-f]{64}$/);
  assert.deepEqual(second, first);
});

test("fails when any raw or gzip output exceeds its matching approved limit", () => {
  const passing = {
    javascript: {
      approved: { raw: 100, gzip: 50 },
      output: { raw: 90, gzip: 45 },
    },
    css: {
      approved: { raw: 80, gzip: 40 },
      output: { raw: 70, gzip: 35 },
    },
  };

  for (const [kind, measurement] of [
    ["javascript raw", { javascript: { output: { raw: 101, gzip: 45 } } }],
    ["javascript gzip", { javascript: { output: { raw: 90, gzip: 51 } } }],
    ["css raw", { css: { output: { raw: 81, gzip: 35 } } }],
    ["css gzip", { css: { output: { raw: 70, gzip: 41 } } }],
  ]) {
    const candidate = structuredClone(passing);
    for (const [asset, override] of Object.entries(measurement)) {
      candidate[asset].output = override.output;
    }
    assert.throws(() => assertWithinApprovedLimits(candidate), new RegExp(kind));
  }
});

test("TT-06: approved production limits are explicit positive integers and reject overages", () => {
  for (const kind of ["javascript", "css"]) {
    assert.ok(Number.isInteger(APPROVED_PRODUCTION_LIMITS[kind].raw));
    assert.ok(Number.isInteger(APPROVED_PRODUCTION_LIMITS[kind].gzip));
    assert.ok(APPROVED_PRODUCTION_LIMITS[kind].raw > 0);
    assert.ok(APPROVED_PRODUCTION_LIMITS[kind].gzip > 0);
  }
});
