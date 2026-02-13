"use strict";
const fs = require("fs");
const path = require("path");
function readJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}
function hasAny(dep, names) {
  if (!dep) return false;
  return names.some(n => dep[n]);
}
function detectFramework(root) {
  const pkg = readJson(path.join(root, "package.json"));
  let framework = "vanilla";
  const reasons = [];
  if (pkg) {
    const dep = pkg.dependencies || {};
    const dev = pkg.devDependencies || {};
    if (hasAny(dep, ["next"]) || hasAny(dev, ["next"])) {
      framework = "next";
      reasons.push("next");
    } else if (hasAny(dep, ["vue", "nuxt"]) || hasAny(dev, ["vue", "nuxt"])) {
      framework = "vue";
      reasons.push("vue");
    } else if (hasAny(dep, ["react"]) || hasAny(dev, ["react"])) {
      framework = "react";
      reasons.push("react");
    }
  }
  const hasPages = fs.existsSync(path.join(root, "pages"));
  const hasAppDir = fs.existsSync(path.join(root, "app"));
  if (framework === "vanilla" && (hasPages || hasAppDir)) {
    framework = "next";
    reasons.push("pages_or_app_dir");
  }
  return { framework, reasons };
}
function parseArgv() {
  const argv = process.argv.slice(2);
  let root = process.cwd();
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--path" && argv[i + 1]) {
      root = path.resolve(argv[i + 1]);
      i++;
    }
  }
  return { root };
}
function main() {
  const { root } = parseArgv();
  const result = detectFramework(root);
  process.stdout.write(JSON.stringify({ root, ...result }, null, 2));
}
if (require.main === module) {
  main();
}
