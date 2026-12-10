#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const CHECK = process.argv.includes("--check");
const norm = (p) => p.split(path.sep).join("/");
const expected = new Map();

function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
}

for (const src of walk(".agents/skills")) {
  expected.set(
    norm(src).replace(/^\.agents\/skills/, ".kiro/skills"),
    fs.readFileSync(src),
  );
}

function parse(file) {
  const raw = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: m[2] };
}

const agentFiles = fs.existsSync(".agents/agents")
  ? fs.readdirSync(".agents/agents").filter((n) => n.endsWith(".md"))
  : [];

for (const f of agentFiles) {
  const { meta, body } = parse(path.join(".agents/agents", f));
  const pass = (prefix) =>
    Object.entries(meta)
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, v]) => `${k.slice(prefix.length)}: ${v}`)
      .join("\n");
  const head = (extra) =>
    `---\nname: ${meta.name}\ndescription: ${meta.description}\n${extra ? extra + "\n" : ""}---\n`;
  const banner = `<!-- GENERATED from .agents/agents/${f}. Edit the source, then run node scripts/sync-agent-config.mjs -->\n`;
  expected.set(
    `.devin/agents/${meta.name}/AGENT.md`,
    head(pass("devin_")) + banner + body,
  );
  expected.set(
    `.kiro/agents/${meta.name}.md`,
    head(pass("kiro_")) + banner + body,
  );
}

const drift = [];

for (const [dest, content] of expected) {
  const want = Buffer.from(content);
  const have = fs.existsSync(dest) ? fs.readFileSync(dest) : null;
  if (!have || !have.equals(want)) {
    drift.push(dest);
    if (!CHECK) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, want);
    }
  }
}

if (fs.existsSync(".kiro/skills")) {
  for (const f of walk(".kiro/skills")) {
    if (!expected.has(norm(f))) {
      drift.push(`${norm(f)} (stale)`);
      if (!CHECK) fs.rmSync(f);
    }
  }
}

if (CHECK && drift.length) {
  console.error("Drift:\n" + drift.join("\n"));
  process.exit(1);
}
console.log(CHECK ? "No drift." : `Synced ${drift.length} file(s).`);
