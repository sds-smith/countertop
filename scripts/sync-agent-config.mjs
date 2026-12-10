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
// Permissions overlay (Phase 5.3). Formats follow each tool's docs; confirm in V6.
const overlay = fs.existsSync(".agents/permissions.json")
  ? JSON.parse(fs.readFileSync(".agents/permissions.json", "utf8"))
  : {};
const union = (...l) => [...new Set(l.flat().filter(Boolean))];
function perms(name) {
  const g = overlay["*"]?.deny ?? {};
  const o = overlay[name] ?? {};
  const d = o.deny ?? {};
  return {
    write: o.write ?? [],
    shell: o.shell ?? [],
    denyRead: union(g.read, d.read),
    denyWrite: union(g.write, d.write),
    denyShell: union(g.shell, d.shell),
    denyCaps: union(g.capabilities, d.capabilities),
  };
}
const prefix = (cmd) => cmd.replace(/\s*\*$/, "");
// Devin matches shell by prefix
function kiroPermissions(p) {
  const rule = (capability, match, effect) => ({
    capability,
    match: [match],
    effect,
  });
  return JSON.stringify({
    rules: [
      ...p.denyRead.map((m) => rule("fs_read", m, "deny")),
      ...p.denyWrite.map((m) => rule("fs_write", m, "deny")),
      ...p.denyShell.map((m) => rule("shell", m, "deny")),
      ...p.denyCaps.map((c) => ({
        capability: c,
        match: ["*"],
        effect: "deny",
      })),
      ...p.write.map((m) => rule("fs_write", m, "allow")),
      ...p.shell.map((m) => rule("shell", m, "allow")),
      rule("fs_write", "*", "deny"),
      // anything not allowed above
      rule("shell", "*", "deny"),
    ],
  });
}
function devinPermissions(p) {
  return JSON.stringify({
    allow: [
      ...p.write.map((m) => `Write(${m})`),
      ...p.shell.map((m) => `Exec(${prefix(m)})`),
    ],
    deny: [
      ...p.denyRead.map((m) => `Read(${m})`),
      ...p.denyWrite.map((m) => `Write(${m})`),
      ...p.denyShell.map((m) => `Exec(${prefix(m)})`),
    ],
  });
}
const protocolFile = ".agents/agents/_protocol.md";
const protocol = fs.existsSync(protocolFile)
  ? "\n" + fs.readFileSync(protocolFile, "utf8")
  : "";
const agentFiles = fs.existsSync(".agents/agents")
  ? fs
      .readdirSync(".agents/agents")
      .filter((n) => n.endsWith(".md") && !n.startsWith("_"))
  : [];
for (const f of agentFiles) {
  const { meta, body } = parse(path.join(".agents/agents", f));
  const p = perms(meta.name);
  const pass = (pre) =>
    Object.entries(meta)
      .filter(([k]) => k.startsWith(pre))
      .map(([k, v]) => `${k.slice(pre.length)}: ${v}`)
      .join("\n");
  const head = (extra) =>
    `---\nname: ${meta.name}\ndescription: ${meta.description}\n${extra ? extra + "\n" : ""}---\n`;
  const banner = `<!-- GENERATED from .agents/agents/${f}. Edit the source, then run node scripts/sync-agent-config.mjs -->\n`;
  const kiro = [
    pass("kiro_"),
    overlay[meta.name] ? `permissions: ${kiroPermissions(p)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  const devin = [
    pass("devin_"),
    overlay[meta.name] ? `permissions: ${devinPermissions(p)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  expected.set(
    `.devin/agents/${meta.name}/AGENT.md`,
    head(devin) + banner + body + protocol,
  );
  expected.set(
    `.kiro/agents/${meta.name}.md`,
    head(kiro) + banner + body + protocol,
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
