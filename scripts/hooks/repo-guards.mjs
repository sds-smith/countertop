#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
const mode = (
  process.argv.find((a) => a.startsWith("--mode=")) || "--mode=ci"
).split("=")[1];
const git = (...args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};
const lines = (s) => s.split("\n").filter(Boolean);
const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, {
    cwd,
    stdio: "pipe",
    shell: process.platform === "win32",
  });
// Devin: the hook fires for every `exec`; act only on commit / push / PR commands.
if (mode === "devin") {
  let input = {};
  try {
    input = JSON.parse(fs.readFileSync(0, "utf8"));
  } catch {
    /* no stdin */
  }
  const cmd = input?.tool_input?.command ?? "";
  if (!/\bgit\s+(commit|push)\b|\bgh\s+pr\s+create\b/.test(cmd))
    process.exit(0);
}
const CACHES =
  /(^|\/)(__pycache__|\.pytest_cache|\.ruff_cache|node_modules)\/|\.pyc$/;
const base = process.env.BASE_REF || "origin/main";
const files = [
  ...new Set([
    ...lines(git("diff", "--name-only", "--cached")),
    ...lines(git("diff", "--name-only")),
    ...lines(git("ls-files", "--others", "--exclude-standard")),
    ...lines(git("diff", "--name-only", `${base}...HEAD`)),
  ]),
];
const errors = [];
const warnings = [];
const touchesCode = files.some((f) => f.startsWith("backend/"));
// 1. Stage-aware spec completeness on NNN-slug branches
const branch =
  process.env.GITHUB_HEAD_REF ||
  process.env.SPEC_BRANCH ||
  git("rev-parse", "--abbrev-ref", "HEAD");
const m = branch.match(/(?:^|\/)(\d{3}-[a-z0-9-]+)$/);
if (m) {
  const dir = `specs/${m[1]}`;
  const need = touchesCode ? ["spec.md", "plan.md", "tasks.md"] : ["spec.md"];
  for (const f of need)
    if (!fs.existsSync(`${dir}/${f}`)) errors.push(`Missing ${dir}/${f}`);
  if (
    touchesCode &&
    fs.existsSync(`${dir}/spec.md`) &&
    /\[NEEDS CLARIFICATION/.test(fs.readFileSync(`${dir}/spec.md`, "utf8"))
  ) {
    errors.push(`Unresolved [NEEDS CLARIFICATION] in ${dir}/spec.md`);
  }
} else if (touchesCode) {
  warnings.push(
    `Branch "${branch}" does not end in NNN-slug; spec checks skipped.`,
  );
}
// New spec folders must come from a feature branch created by start-feature.mjs
const added = [
  ...new Set([
    ...lines(git("diff", "--name-only", "--diff-filter=A", "--cached")),
    ...lines(git("diff", "--name-only", "--diff-filter=A", `${base}...HEAD`)),
    ...lines(git("ls-files", "--others", "--exclude-standard")),
  ]),
];
if (!m && added.some((f) => /^specs\/\d{3}-/.test(f))) {
  errors.push(
    `New spec files on branch "${branch}", which does not end in NNN-slug; run discovery to start the feature.`,
  );
}
// 2. Generated output and caches are never committed or hand-edited
for (const f of files) {
  if (CACHES.test(f) && git("ls-files", "--", f))
    errors.push(
      `${f} is a cache or dependency directory and must not be tracked.`,
    );
}
// 3. Index check whenever specs change
if (files.some((f) => f.startsWith("specs/"))) {
  try {
    run("node", ["scripts/spec/check-index.mjs"]);
  } catch (e) {
    errors.push(`Spec index:\n${e.stderr || e.stdout}`);
  }
}
// 4. Fast linters on touched files (full import checks run in CI)
const py = files
  .filter((f) => /^backend\/(app|tests)\/.*\.py$/.test(f) && fs.existsSync(f))
  .map((f) => f.replace(/^backend\//, ""));
if (py.length) {
  try {
    run(
      process.platform === "win32" ? "python" : "python3",
      ["-m", "ruff", "check", ...py],
      "backend",
    );
  } catch (e) {
    errors.push(`ruff failed:\n${e.stdout || ""}${e.stderr || ""}`);
  }
}
const js = files
  .filter(
    (f) =>
      /^backend\/web\/(helpers|hooks|views)\/.*\.js$/.test(f) &&
      fs.existsSync(f),
  )
  .map((f) => f.replace(/^backend\/web\//, ""));
if (js.length) {
  try {
    run("npx", ["eslint", "--max-warnings=0", ...js], "backend/web");
  } catch (e) {
    errors.push(`ESLint failed:\n${e.stdout || ""}${e.stderr || ""}`);
  }
}
warnings.forEach((w) => console.error(`WARN: ${w}`));
if (errors.length) {
  errors.forEach((e) => console.error(`BLOCK: ${e}`));
  process.exit(mode === "kiro" ? 0 : mode === "devin" ? 2 : 1);
}
