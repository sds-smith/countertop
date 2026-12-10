#!/usr/bin/env node
// Validates .agents/agents/ against .agents/permissions.json.
// Exit 1 with one line per problem.
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const AGENTS_DIR = ".agents/agents";
const OVERLAY = ".agents/permissions.json";
const ALLOW_KEYS = new Set(["write", "shell", "deny"]);
const DENY_KEYS = new Set(["read", "write", "shell", "capabilities"]);
const problems = [];
const fail = (m) => problems.push(m);

// Agents: every .md not starting with "_" (the shared protocol fragment is skipped).
const agents = readdirSync(AGENTS_DIR)
  .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
  .map((f) => f.slice(0, -3));

let overlay;
try {
  overlay = JSON.parse(readFileSync(OVERLAY, "utf8"));
} catch (e) {
  console.error(`${OVERLAY}: ${e.message}`);
  process.exit(1);
}

const isStrArray = (v) =>
  Array.isArray(v) && v.every((s) => typeof s === "string");

// 1. Each agent: frontmatter name matches filename, overlay entry exists,
//    and write/shell are explicit (an empty list means read-only on purpose).
for (const name of agents) {
  const text = readFileSync(join(AGENTS_DIR, `${name}.md`), "utf8");
  const fm = /^---\n([\s\S]*?)\n---/.exec(text);
  const declared =
    fm &&
    /^name:\s*(.+)$/m
      .exec(fm[1])?.[1]
      .trim()
      .replace(/^["']|["']$/g, "");
  if (!fm) fail(`${name}.md: missing frontmatter`);
  else if (declared !== name)
    fail(`${name}.md: frontmatter name "${declared}" does not match filename`);

  const entry = overlay[name];
  if (!entry) {
    fail(`${name}: no entry in ${OVERLAY}`);
    continue;
  }
  for (const k of ["write", "shell"]) {
    if (!(k in entry))
      fail(`${name}: "${k}" must be explicit (use [] for none)`);
  }
}

// 2. Overlay shape, and no entries without an agent.
for (const [key, entry] of Object.entries(overlay)) {
  if (key !== "*" && !agents.includes(key))
    fail(`${OVERLAY}: "${key}" has no agent file`);
  for (const [k, v] of Object.entries(entry)) {
    if (!ALLOW_KEYS.has(k)) {
      fail(`${key}: unknown key "${k}"`);
      continue;
    }
    if (k === "deny") {
      for (const [dk, dv] of Object.entries(v)) {
        if (!DENY_KEYS.has(dk)) fail(`${key}.deny: unknown key "${dk}"`);
        else if (!isStrArray(dv))
          fail(`${key}.deny.${dk}: must be an array of strings`);
      }
    } else if (!isStrArray(v)) fail(`${key}.${k}: must be an array of strings`);
  }
}

// 3. The global entry must keep the invariants from root AGENTS.md.
const star = overlay["*"]?.deny ?? {};
if (!(star.capabilities ?? []).includes("subagent"))
  fail(`"*".deny.capabilities must include "subagent"`);
if (!(star.read ?? []).some((g) => g.includes(".env")))
  fail(`"*".deny.read must cover .env files`);

// 4. Generated files must be current and must not enable nesting.
for (const dir of [".devin/agents", ".kiro/agents"]) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir, { recursive: true })) {
    const p = join(dir, f);
    if (!/\.(md|json)$/.test(p)) continue;
    if (/max-nesting/.test(readFileSync(p, "utf8")))
      fail(`${p}: must not set max-nesting`);
  }
}

if (problems.length) {
  console.error(problems.map((p) => `✗ ${p}`).join("\n"));
  process.exit(1);
}
console.log(`ok: ${agents.length} agents, overlay consistent`);
