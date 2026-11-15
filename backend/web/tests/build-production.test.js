import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import * as productionBuilder from "../scripts/build-production.mjs";

const { buildProduction } = productionBuilder;
const releasePattern = /^[0-9a-f]{64}$/;

function canonicalReleaseId(files) {
  const hash = createHash("sha256");
  for (const filename of ["index.html", "app.js", "app.css"]) {
    const name = Buffer.from(filename);
    const content = files[filename];
    const length = Buffer.alloc(8);
    length.writeBigUInt64BE(BigInt(name.byteLength));
    hash.update(length);
    hash.update(name);
    length.writeBigUInt64BE(BigInt(content.byteLength));
    hash.update(length);
    hash.update(content);
  }
  return hash.digest("hex");
}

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
      '<html><head><link rel="stylesheet" href="/assets/app.css"></head><body><script type="module" src="/assets/app.js"></script></body></html>\n',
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
  const manifest = JSON.parse(first["manifest.json"]);
  assert.deepEqual(manifest.files, ["index.html", "app.js", "app.css"]);
  assert.equal(manifest.version, 2);
  assert.match(manifest.release_id, releasePattern);
  assert.match(
    first["index.html"].toString(),
    new RegExp(`<meta name="release-id" content="${manifest.release_id}">`),
  );
  const canonical = {
    ...first,
    "index.html": Buffer.from(
      first["index.html"]
        .toString()
        .replace(manifest.release_id, productionBuilder.RELEASE_ID_PLACEHOLDER),
    ),
  };
  assert.equal(canonicalReleaseId(canonical), manifest.release_id);
  assert.doesNotMatch(first["app.js"].toString(), /sourceMappingURL/);
  assert.doesNotMatch(first["app.css"].toString(), /sourceMappingURL/);
  assert.doesNotMatch(first["index.html"].toString(), /type="importmap"/);
});

test("validation rejects manifest, embedded identity, and canonical hash mismatches", async (t) => {
  const root = await makeWebRoot();
  t.after(() => rm(root, { recursive: true, force: true }));
  await buildProduction({ webRoot: root });
  const output = path.join(root, "dist");

  const originalManifest = await readFile(path.join(output, "manifest.json"), "utf8");
  const manifest = JSON.parse(originalManifest);
  await writeFile(
    path.join(output, "manifest.json"),
    `${JSON.stringify({ ...manifest, release_id: "a".repeat(64) })}\n`,
  );
  await assert.rejects(
    productionBuilder.validateProductionAssets(output),
    /release identity/,
  );

  await writeFile(path.join(output, "manifest.json"), originalManifest);
  const htmlPath = path.join(output, "index.html");
  const originalHtml = await readFile(htmlPath, "utf8");
  await writeFile(htmlPath, originalHtml.replace(manifest.release_id, "b".repeat(64)));
  await assert.rejects(
    productionBuilder.validateProductionAssets(output),
    /release identity/,
  );

  await writeFile(htmlPath, originalHtml);
  await writeFile(path.join(output, "app.js"), "document.body.dataset.changed='1';");
  await assert.rejects(
    productionBuilder.validateProductionAssets(output),
    /release identity/,
  );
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
