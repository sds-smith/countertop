import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { buildProduction } from "../scripts/build-production.mjs";

const manifest = '{"files":["index.html","app.js","app.css"],"version":1}\n';

async function makeWebRoot() {
  const root = await mkdtemp(path.join(tmpdir(), "countertop-build-"));
  await Promise.all([
    writeFile(
      path.join(root, "app.js"),
      'const message = "Countertop"; document.body.dataset.app = message;\n',
    ),
    writeFile(path.join(root, "app.css"), "body { color: #123456; }\n"),
    writeFile(
      path.join(root, "index.html"),
      '<link rel="stylesheet" href="/assets/app.css"><script type="module" src="/assets/app.js"></script>\n',
    ),
  ]);
  return root;
}

async function snapshot(directory) {
  const files = await readdir(directory);
  return Object.fromEntries(
    await Promise.all(
      files
        .sort()
        .map(async (file) => [file, await readFile(path.join(directory, file))]),
    ),
  );
}

test("build emits only the canonical deterministic production asset set", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  await buildProduction({ webRoot: root });
  const first = await snapshot(path.join(root, "dist"));
  await buildProduction({ webRoot: root });
  const second = await snapshot(path.join(root, "dist"));

  assert.deepEqual(Object.keys(first), [
    "app.css",
    "app.js",
    "index.html",
    "manifest.json",
  ]);
  assert.deepEqual(second, first);
  assert.equal(first["manifest.json"].toString(), manifest);
  assert.doesNotMatch(first["app.js"].toString(), /sourceMappingURL/);
  assert.doesNotMatch(first["app.css"].toString(), /sourceMappingURL/);
  assert.doesNotMatch(first["index.html"].toString(), /type="importmap"/);
});

test("two builds from clean output produce byte-identical files", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  await buildProduction({ webRoot: root });
  const first = await snapshot(path.join(root, "dist"));
  await rm(path.join(root, "dist"), { recursive: true });
  await buildProduction({ webRoot: root });

  assert.deepEqual(await snapshot(path.join(root, "dist")), first);
});

test("successful rebuild removes stale output", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  await buildProduction({ webRoot: root });
  await writeFile(path.join(root, "dist", "stale.js"), "obsolete");
  await buildProduction({ webRoot: root });

  assert.deepEqual(await readdir(path.join(root, "dist")), [
    "app.css",
    "app.js",
    "index.html",
    "manifest.json",
  ]);
});

test("failed rebuild preserves the previous valid output", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));

  await buildProduction({ webRoot: root });
  const previous = await snapshot(path.join(root, "dist"));
  await writeFile(path.join(root, "app.js"), "const broken = ;\n");

  await assert.rejects(buildProduction({ webRoot: root }));
  assert.deepEqual(await snapshot(path.join(root, "dist")), previous);
});

test("missing required source content fails without publishing partial output", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));
  await rm(path.join(root, "app.css"));

  await assert.rejects(buildProduction({ webRoot: root }));
  await assert.rejects(readdir(path.join(root, "dist")), { code: "ENOENT" });
});

test("production bundle includes boot replacement and Home workflows", async () => {
  const webRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  await buildProduction({ webRoot });
  const javascript = await readFile(path.join(webRoot, "dist", "app.js"), "utf8");

  assert.match(javascript, /replaceChildren/);
  assert.match(javascript, /Open Now Playing/);
  assert.match(javascript, /\/api\/home\/recent/);
  assert.match(javascript, /Playback only/);
  assert.match(
    javascript,
    /id:"spotify".*id:"local".*id:"airplay"/,
    "production Home sources must remain ordered Spotify, Local, AirPlay",
  );
  assert.doesNotMatch(javascript, /sourceMappingURL/);
});

test("production bundle exposes only the reduced browse navigation", async () => {
  const webRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
  await buildProduction({ webRoot });
  const javascript = await readFile(path.join(webRoot, "dist", "app.js"), "utf8");

  assert.match(
    javascript,
    /\[\["home","Home"\],\["now-playing","Now Playing"\],\["library","Spotify"\],\["local","Local"\]\]/,
  );
  assert.doesNotMatch(javascript, /\/api\/spotify\/search/);
  assert.doesNotMatch(javascript, /\/api\/local\/search/);
  assert.doesNotMatch(javascript, /Search local|Search music/);
});
