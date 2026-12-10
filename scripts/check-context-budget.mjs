#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
const tok = (f) => Math.ceil(fs.readFileSync(f, "utf8").length / 4);
const rules = [
  { match: (f) => f === "AGENTS.md", max: 1500 },
  { match: (f) => /^backend\/(web\/)?AGENTS\.md$/.test(f), max: 1200 },
  { match: (f) => /^\.kiro\/steering\/.*\.md$/.test(f), max: 800 },
  { match: (f) => /^\.agents\/skills\/[^/]+\/SKILL\.md$/.test(f), max: 2000 },
  { match: (f) => f === "specs/INDEX.md", max: 2000 },
];
function walk(d) {
  return fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
    if (["node_modules", ".git", "__pycache__", "dist"].includes(e.name))
      return [];
    const p = path.join(d, e.name);
    return e.isDirectory() ? walk(p) : [p.split(path.sep).join("/")];
  });
}
let fail = false;
for (const f of walk(".")) {
  const rel = f.replace(/^\.\//, "");
  const r = rules.find((x) => x.match(rel));
  if (r && tok(rel) > r.max) {
    console.error(`${rel}: ~${tok(rel)} tokens > ${r.max}`);
    fail = true;
  }
}
process.exit(fail ? 1 : 0);
