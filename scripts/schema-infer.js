"use strict";
const fs = require("fs");
const path = require("path");
function readStdin() {
  return new Promise(resolve => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", chunk => {
      data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
    process.stdin.resume();
  });
}
function parseArgv() {
  const argv = process.argv.slice(2);
  let from = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--from" && argv[i + 1]) {
      from = path.resolve(argv[i + 1]);
      i++;
    }
  }
  return { from };
}
function typeOf(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "array";
  const t = typeof v;
  if (t === "string" || t === "number" || t === "boolean" || t === "object") return t;
  return "string";
}
function inferSchema(value) {
  const t = typeOf(value);
  if (t === "null") return { type: "string" };
  if (t === "string" || t === "number" || t === "boolean") return { type: t };
  if (t === "array") {
    let item = undefined;
    for (let i = 0; i < value.length; i++) {
      if (value[i] !== undefined && value[i] !== null) {
        item = value[i];
        break;
      }
    }
    const itemSchema = item === undefined ? { type: "string" } : inferSchema(item);
    return { type: "array", items: itemSchema };
  }
  const props = {};
  const req = [];
  Object.keys(value || {}).forEach(k => {
    const v = value[k];
    props[k] = inferSchema(v);
    req.push(k);
  });
  return { type: "object", properties: props, required: req };
}
async function main() {
  const { from } = parseArgv();
  let input = null;
  if (from) {
    input = JSON.parse(fs.readFileSync(from, "utf8"));
  } else {
    const raw = await readStdin();
    input = JSON.parse(raw);
  }
  const schema = inferSchema(input);
  process.stdout.write(JSON.stringify(schema, null, 2));
}
if (require.main === module) {
  main().catch(e => {
    process.stderr.write(String(e.message || e));
    process.exit(1);
  });
}
