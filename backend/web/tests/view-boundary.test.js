import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ESLint } from "eslint";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const eslint = new ESLint({ cwd: webRoot });

test("020-TT-04: view and helper sources contain no I/O or cross-layer imports", async () => {
  const results = await eslint.lintFiles(["views/**/*.js", "helpers/**/*.js"]);
  const problems = results.flatMap((result) =>
    result.messages.map((message) => `${result.filePath}: ${message.message}`),
  );
  assert.deepEqual(problems, []);
});

test("020-TT-04: the view/helper I/O boundary is an enforced lint error", async () => {
  const [result] = await eslint.lintText(
    [
      "fetch('/api/state');",
      "new WebSocket('/ws');",
      "setTimeout(() => {}, 1);",
      "setInterval(() => {}, 1);",
    ].join("\n"),
    { filePath: "views/__boundary_fixture__.js" },
  );
  const ruleIds = new Set(result.messages.map((message) => message.ruleId));
  assert.deepEqual(
    [...ruleIds],
    ["no-restricted-globals"],
    "the shared no-restricted-globals rule must reject every I/O form",
  );
  assert.equal(result.messages.length, 4);
  assert.ok(result.messages.every((message) => message.severity === 2));
});
