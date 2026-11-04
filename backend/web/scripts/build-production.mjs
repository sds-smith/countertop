import { build } from "esbuild";
import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const manifest = {
  files: ["index.html", "app.js", "app.css"],
  version: 1,
};
const manifestText = `${JSON.stringify(manifest)}\n`;
const expectedFiles = [...manifest.files, "manifest.json"].sort();

async function validateAssetSet(root) {
  const parsed = JSON.parse(await readFile(path.join(root, "manifest.json"), "utf8"));
  if (
    parsed.version !== manifest.version ||
    JSON.stringify(parsed.files) !== JSON.stringify(manifest.files)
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
    if (!(await stat(path.join(root, relativePath))).isFile()) {
      throw new Error(`Production asset is not a regular file: ${relativePath}`);
    }
  }

  const actualFiles = (await readdir(root)).sort();
  if (JSON.stringify(actualFiles) !== JSON.stringify(expectedFiles)) {
    throw new Error("Production asset set contains undeclared output");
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
      minify: true,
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
    await writeFile(
      htmlPath,
      html.replace(
        /\s*<script type="importmap" data-development-only>[\s\S]*?<\/script>/,
        "",
      ),
    );
    await writeFile(path.join(staging, "manifest.json"), manifestText);
    await validateAssetSet(staging);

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
