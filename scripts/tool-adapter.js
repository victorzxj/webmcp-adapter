"use strict";
const fs = require("fs");
const path = require("path");
function parseArgv() {
  const argv = process.argv.slice(2);
  let from = null;
  let out = null;
  let kind = null;
  let group = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--from" && argv[i + 1]) {
      from = path.resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--out" && argv[i + 1]) {
      out = path.resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--kind" && argv[i + 1]) {
      kind = argv[i + 1].toLowerCase();
      i++;
    } else if (argv[i] === "--group" && argv[i + 1]) {
      group = argv[i + 1].toLowerCase();
      i++;
    }
  }
  return { from, out, kind, group };
}
function readIndexer(from) {
  const raw = fs.readFileSync(from, "utf8");
  const data = JSON.parse(raw);
  const tools = Array.isArray(data) ? data : (data.tools || []);
  return tools;
}
function matchGroup(src, group) {
  if (!group) return true;
  const s = String(src || "");
  if (group === "pages") return s.includes("/pages/");
  if (group === "app") return s.includes("/app/");
  if (group === "components") return s.includes("/components/");
  if (group === "services") return s.includes("/services/");
  if (group === "store") return s.includes("/store/");
  if (group === "global") return true;
  return true;
}
function adapt(tools, kind, group) {
  const out = [];
  const seen = new Set();
  for (const t of tools) {
    if (kind && String(t.kind || "").toLowerCase() !== kind) continue;
    if (!matchGroup(t.source, group)) continue;
    const name = t.name;
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const desc = t.description || name.replace(/-/g, " ");
    const schema = t.inputSchema || { type: "object", properties: {}, required: [] };
    const annotations = t.annotations || { readOnlyHint: false };
    out.push({ name, description: desc, inputSchema: schema, annotations });
  }
  return { tools: out };
}
function main() {
  const { from, out, kind, group } = parseArgv();
  if (!from) {
    process.stderr.write("missing --from\n");
    process.exit(1);
  }
  const tools = readIndexer(from);
  const adapted = adapt(tools, kind, group);
  const json = JSON.stringify(adapted, null, 2);
  if (out) {
    fs.writeFileSync(out, json);
    process.stdout.write(out);
  } else {
    process.stdout.write(json);
  }
}
if (require.main === module) {
  main();
}
