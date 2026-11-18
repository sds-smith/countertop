import { build } from "esbuild";
import { createHash } from "node:crypto";
import {
  copyFile,
  lstat,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const manifestFiles = ["index.html", "app.js", "app.css"];
const expectedFiles = [...manifestFiles, "manifest.json"].sort();
const releaseIdPattern = /^[0-9a-f]{64}$/;
export const RELEASE_ID_PLACEHOLDER = "__COUNTERTOP_RELEASE_ID_PLACEHOLDER__";
// These properties are private to the bundled Preact application and never
// cross an HTTP, WebSocket, DOM, or test-selector boundary.
const mangledInternalProps =
  /^(__.*|playback|playbackRef|connectedRef|receivedAt|connection|spotifyAvailable|localAvailability|setActionMessage|actionMessage|detailArtFailed|onDetailArtError|openDetail|localAvailable|onOpenNowPlaying|onSelectSource|loadMoreDetail|retryDetail|playDetailEntry|backFromDetail|category|chooseCategory|retryCategory|screen|setScreen|detail|message|idleMode|clock|dimViewRef|recordInteraction|wake|onWake|artFailed|onArtError|connected|canSeek|canVolume|sendTransport|onSeekInput|onSeekCommit|onVolumeInput|onVolumeCommit)$/;

function updateLengthDelimited(hash, value) {
  const length = Buffer.alloc(8);
  length.writeBigUInt64BE(BigInt(value.byteLength));
  hash.update(length);
  hash.update(value);
}

async function calculateReleaseId(root) {
  const hash = createHash("sha256");
  for (const filename of manifestFiles) {
    const name = Buffer.from(filename);
    let content = await readFile(path.join(root, filename));
    if (filename === "index.html") {
      content = Buffer.from(
        content
          .toString("utf8")
          .replace(
            /(<meta name="release-id" content=")(?:[0-9a-f]{64}|__COUNTERTOP_RELEASE_ID_PLACEHOLDER__)(">)/,
            `$1${RELEASE_ID_PLACEHOLDER}$2`,
          ),
      );
    }
    updateLengthDelimited(hash, name);
    updateLengthDelimited(hash, content);
  }
  return hash.digest("hex");
}

export async function validateProductionAssets(root) {
  const parsed = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
  if (
    parsed.version !== 2 ||
    JSON.stringify(parsed.files) !== JSON.stringify(manifestFiles) ||
    !releaseIdPattern.test(parsed.release_id) ||
    JSON.stringify(Object.keys(parsed).sort()) !==
      JSON.stringify(["files", "release_id", "version"])
  ) {
    throw new Error("Production asset manifest does not match the required schema");
  }

  for (const relativePath of parsed.files) {
    if (
      path.basename(relativePath) !== relativePath ||
      relativePath === "." ||
      relativePath === ".."
    ) {
      throw new Error(`Unsafe production asset path: ${relativePath}`);
    }
    const output = await lstat(path.join(root, relativePath));
    if (!output.isFile() || output.isSymbolicLink()) {
      throw new Error(`Production asset is not a regular file: ${relativePath}`);
    }
  }

  const actualFiles = (await readdir(root)).sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    throw new Error("Production asset set contains undeclared output");
  }

  const htmlPath = path.join(root, "index.html");
  const html = await readFile(htmlPath, "utf8");
  const expectedMeta = `<meta name="release-id" content="${parsed.release_id}">`;
  if (html.split(expectedMeta).length !== 2) {
    throw new Error("Generated HTML release identity does not match the manifest");
  }
  const calculated = await calculateReleaseId(root);
  if (calculated !== parsed.release_id) {
    throw new Error(
      "Canonical production release identity does not match the manifest",
    );
  }
}

export async function buildProduction({
  webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
} = {}) {
  const root = path.resolve(webRoot);
  const output = path.join(root, "dist");
  const staging = path.join(root, ".dist-staging");
  const backup = path.join(root, ".dist-backup");

  await rm(staging, { force: true, recursive: true });
  await rm(backup, { force: true, recursive: true });
  await mkdir(staging, { recursive: true });

  try {
    const common = {
      absWorkingDir: root,
      bundle: true,
      legalComments: "none",
      logLevel: "silent",
      mangleProps: mangledInternalProps,
      minify: true,
      reserveProps: /^__proto__$/,
      sourcemap: false,
      target: ["chrome120"],
    };
    await build({
      ...common,
      entryPoints: ["app.js"],
      format: "esm",
      outfile: path.join(staging, "app.js"),
      platform: "browser",
    });
    await build({
      ...common,
      entryPoints: ["app.css"],
      outfile: path.join(staging, "app.css"),
    });

    await copyFile(path.join(root, "index.html"), path.join(staging, "index.html"));
    const htmlPath = path.join(staging, "index.html");
    const html = await readFile(htmlPath, "utf8");
    const productionHtml = html
      .replace(
        /\s*<script type="importmap" data-development-only>[\s\S]*?<\/script>/,
        "",
      )
      .replace(
        "</head>",
        `  <meta name="release-id" content="${RELEASE_ID_PLACEHOLDER}">\n</head>`,
      );
    if (!productionHtml.includes(RELEASE_ID_PLACEHOLDER)) {
      throw new Error("Production HTML does not contain a head element");
    }
    await writeFile(htmlPath, productionHtml);
    const releaseId = await calculateReleaseId(staging);
    await writeFile(
      htmlPath,
      productionHtml.replace(RELEASE_ID_PLACEHOLDER, releaseId),
    );
    await writeFile(
      path.join(staging, "manifest.json"),
      `${JSON.stringify({
        files: manifestFiles,
        release_id: releaseId,
        version: 2,
      })}\n`,
    );
    await validateProductionAssets(staging);

    let hadPreviousOutput = false;
    try {
      await rename(output, backup);
      hadPreviousOutput = true;
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    try {
      await rename(staging, output);
    } catch (error) {
      if (hadPreviousOutput) {
        await rename(backup, output);
      }
      throw error;
    }
    await rm(backup, { force: true, recursive: true });
  } catch (error) {
    await rm(staging, { force: true, recursive: true });
    throw error;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  await buildProduction();
}
