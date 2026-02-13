"use strict";
const fs = require("fs");
const path = require("path");
function parseArgv() {
  const argv = process.argv.slice(2);
  let root = process.cwd();
  let include = ["src", "pages", "app", "components", "services", "store"];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--path" && argv[i + 1]) {
      root = path.resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--include" && argv[i + 1]) {
      include = argv[i + 1].split(",").map(s => s.trim()).filter(Boolean);
      i++;
    }
  }
  return { root, include };
}
function listFiles(dir, exts) {
  const out = [];
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name.startsWith(".")) continue;
        stack.push(p);
      } else {
        const ext = path.extname(e.name).toLowerCase();
        if (exts.includes(ext)) out.push(p);
      }
    }
  }
  return out;
}
function readFile(p) {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
}
function camelToKebab(s) {
  return s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase().replace(/[_\s]+/g, "-");
}
function classifyByName(name) {
  const n = name.toLowerCase();
  const readVerbs = ["get", "list", "fetch", "search", "load", "read", "query"];
  const writeVerbs = ["create", "add", "update", "put", "delete", "remove", "post", "buy", "checkout", "submit"];
  if (readVerbs.some(v => n.startsWith(v))) return "read";
  if (writeVerbs.some(v => n.startsWith(v))) return "write";
  return "unknown";
}
function classifyByHttp(content) {
  const hasPost = /method\s*:\s*["']POST["']|fetch\s*\([^)]*["']POST["']\)|axios\.\s*post/gi.test(content);
  const hasPut = /method\s*:\s*["']PUT["']|axios\.\s*put/gi.test(content);
  const hasDelete = /method\s*:\s*["']DELETE["']|axios\.\s*delete/gi.test(content);
  const hasGet = /method\s*:\s*["']GET["']|axios\.\s*get/gi.test(content) || /fetch\s*\(/gi.test(content);
  if (hasPost || hasPut || hasDelete) return "write";
  if (hasGet) return "read";
  return "unknown";
}
function extractFunctions(content) {
  const out = [];
  const reFn = /function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/g;
  const reExportFn = /export\s+function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/g;
  const reConstArrow = /export\s+const\s+([A-Za-z0-9_]+)\s*=\s*\(([^)]*)\)\s*=>/g;
  const reConstArrowAny = /const\s+([A-Za-z0-9_]+)\s*=\s*\(([^)]*)\)\s*=>/g;
  let m;
  while ((m = reExportFn.exec(content))) out.push({ name: m[1], params: m[2] });
  while ((m = reFn.exec(content))) out.push({ name: m[1], params: m[2] });
  while ((m = reConstArrow.exec(content))) out.push({ name: m[1], params: m[2] });
  while ((m = reConstArrowAny.exec(content))) out.push({ name: m[1], params: m[2] });
  return out;
}
function paramsToSchema(paramsText) {
  const names = paramsText.split(",").map(s => s.trim()).filter(Boolean).map(s => s.replace(/[\\{\\}\\[\\]\\.\\s].*$/,""));
  const props = {};
  const req = [];
  for (const n of names) {
    if (!n) continue;
    props[n] = { type: "string" };
    req.push(n);
  }
  return { type: "object", properties: props, required: req };
}
function indexProject(root, include) {
  const dirs = include.map(d => path.join(root, d)).filter(p => fs.existsSync(p));
  const files = [];
  for (const d of dirs) {
    files.push(...listFiles(d, [".js", ".ts", ".jsx", ".tsx"]));
  }
  const tools = [];
  for (const f of files) {
    const content = readFile(f);
    const httpClass = classifyByHttp(content);
    const fns = extractFunctions(content);
    for (const fn of fns) {
      const nameClass = classifyByName(fn.name);
      const kind = httpClass !== "unknown" ? httpClass : nameClass;
      const toolName = camelToKebab(fn.name);
      const schema = paramsToSchema(fn.params || "");
      const annotations = { readOnlyHint: kind === "read" };
      tools.push({
        name: toolName,
        description: toolName.replace(/-/g, " "),
        inputSchema: schema,
        annotations,
        source: f,
        kind
      });
    }
    if (/onClick|onSubmit|addEventListener\s*\(\s*["']click|["']submit/gi.test(content)) {
      tools.push({
        name: camelToKebab(path.basename(f, path.extname(f))) + "-ui-action",
        description: "ui action in " + path.basename(f),
        inputSchema: { type: "object", properties: {}, required: [] },
        annotations: { readOnlyHint: httpClass === "read" },
        source: f,
        kind: httpClass
      });
    }
  }
  return tools;
}
function main() {
  const { root, include } = parseArgv();
  const tools = indexProject(root, include);
  process.stdout.write(JSON.stringify({ root, include, count: tools.length, tools }, null, 2));
}
if (require.main === module) {
  main();
}
