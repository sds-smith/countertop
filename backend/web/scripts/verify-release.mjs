import { readFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

import { buildProduction, validateProductionAssets } from "./build-production.mjs";

// Checked-in approved production limits (FR-017). These are release policy,
// not values recalculated from development sources or from the build under
// test. Spec 019 measured 46,738/15,884 JS and 18,681/4,661 CSS raw/gzip bytes
// after adding source-scoped Search tabs; limits include small headroom over
// those measurements. Previous limits: 42,046/14,779 JS and 18,534/4,703 CSS.
// Raising either limit requires an explicit, source-controlled change to this
// file.
export const APPROVED_PRODUCTION_LIMITS = {
  javascript: { raw: 47750, gzip: 16300 },
  css: { raw: 18900, gzip: 4800 },
};

function measure(content) {
  return {
    raw: content.byteLength,
    gzip: gzipSync(content, { mtime: 0 }).byteLength,
  };
}

export async function measureReleaseSizes({
  webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
  approvedLimits = APPROVED_PRODUCTION_LIMITS,
} = {}) {
  const root = path.resolve(webRoot);
  const javascriptOutput = await readFile(path.join(root, "dist", "app.js"));
  const cssOutput = await readFile(path.join(root, "dist", "app.css"));

  return {
    javascript: {
      approved: approvedLimits.javascript,
      output: measure(javascriptOutput),
    },
    css: {
      approved: approvedLimits.css,
      output: measure(cssOutput),
    },
  };
}

export function formatSizeReport(measurements) {
  return ["javascript", "css"]
    .map((kind) => {
      const { approved, output } = measurements[kind];
      return (
        `${kind}: output ${output.raw} raw / ${output.gzip} gzip bytes; ` +
        `approved limit ${approved.raw} raw / ${approved.gzip} gzip bytes`
      );
    })
    .join("\n");
}

export function assertWithinApprovedLimits(measurements) {
  for (const kind of ["javascript", "css"]) {
    for (const encoding of ["raw", "gzip"]) {
      const { approved, output } = measurements[kind];
      if (output[encoding] > approved[encoding]) {
        throw new Error(
          `${kind} ${encoding} output ${output[encoding]} exceeds approved production limit ${approved[encoding]}`,
        );
      }
    }
  }
}

function runProductionE2E(webRoot) {
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  return new Promise((resolve, reject) => {
    const child = spawn(npm, ["run", "test:e2e:production"], {
      cwd: webRoot,
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(
            `Production browser verification failed (${signal ?? `exit ${code}`})`,
          ),
        );
      }
    });
  });
}

export async function verifyRelease({
  webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."),
  runE2E = true,
} = {}) {
  await buildProduction({ webRoot });
  await validateProductionAssets(path.join(webRoot, "dist"));
  const measurements = await measureReleaseSizes({ webRoot });
  console.log(formatSizeReport(measurements));
  assertWithinApprovedLimits(measurements);
  if (runE2E) {
    await runProductionE2E(webRoot);
  }
  return measurements;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  await verifyRelease();
}
