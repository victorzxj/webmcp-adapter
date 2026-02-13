"use strict";
const fs = require("fs");
const path = require("path");
function parseArgv() {
  const argv = process.argv.slice(2);
  let framework = null;
  let toolsFile = null;
  let root = process.cwd();
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--framework" && argv[i + 1]) {
      framework = argv[i + 1].toLowerCase();
      i++;
    } else if (argv[i] === "--tools" && argv[i + 1]) {
      toolsFile = path.resolve(argv[i + 1]);
      i++;
    } else if (argv[i] === "--path" && argv[i + 1]) {
      root = path.resolve(argv[i + 1]);
      i++;
    }
  }
  return { framework, toolsFile, root };
}
function readTools(toolsFile) {
  if (!toolsFile) return null;
  try {
    const data = JSON.parse(fs.readFileSync(toolsFile, "utf8"));
    return data.tools || data;
  } catch {
    return null;
  }
}
function recommend(framework) {
  if (framework === "next") {
    return {
      wiring_points: {
        entry_mount: "App root mount",
        route_change: "useRouter events or usePathname effect",
        unmount: "clearContext on cleanup"
      },
      bulk_strategy: "provideContext",
      incremental_strategy: "registerTool/unregisterTool",
      snippets: {
        pages_router: [
          "import { useEffect } from 'react'",
          "import { useRouter } from 'next/router'",
          "function Root(){",
          "  const router = useRouter()",
          "  useEffect(()=>{",
          "    if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) }",
          "    const onChange=()=>{ if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) } }",
          "    router.events.on('routeChangeComplete', onChange)",
          "    return ()=>{ router.events.off('routeChangeComplete', onChange); if(navigator.modelContext){ navigator.modelContext.clearContext() } }",
          "  },[])",
          "  return null",
          "}"
        ],
        app_router: [
          "import { useEffect } from 'react'",
          "import { usePathname } from 'next/navigation'",
          "function Root(){",
          "  const pathname = usePathname()",
          "  useEffect(()=>{",
          "    if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) }",
          "  },[])",
          "  useEffect(()=>{",
          "    if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) }",
          "  },[pathname])",
          "  return null",
          "}"
        ]
      }
    };
  }
  if (framework === "react") {
    return {
      wiring_points: {
        entry_mount: "App root mount",
        route_change: "useLocation effect",
        unmount: "clearContext on cleanup"
      },
      bulk_strategy: "provideContext",
      incremental_strategy: "registerTool/unregisterTool",
      snippets: {
        react_router: [
          "import { useEffect } from 'react'",
          "import { useLocation } from 'react-router-dom'",
          "function Root(){",
          "  const loc = useLocation()",
          "  useEffect(()=>{",
          "    if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) }",
          "  },[])",
          "  useEffect(()=>{",
          "    if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) }",
          "  },[loc.pathname])",
          "  return null",
          "}"
        ]
      }
    };
  }
  if (framework === "vue") {
    return {
      wiring_points: {
        entry_mount: "Root setup",
        route_change: "router.beforeEach/afterEach",
        unmount: "clearContext on component unmount"
      },
      bulk_strategy: "provideContext",
      incremental_strategy: "registerTool/unregisterTool",
      snippets: {
        router_guard: [
          "import { onMounted, onUnmounted } from 'vue'",
          "export default {",
          "  setup(){",
          "    onMounted(()=>{ if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) } })",
          "    onUnmounted(()=>{ if(navigator.modelContext){ navigator.modelContext.clearContext() } })",
          "  }",
          "}"
        ]
      }
    };
  }
  return {
    wiring_points: {
      entry_mount: "Global entry",
      route_change: "URL or custom router events",
      unmount: "clearContext on cleanup"
    },
    bulk_strategy: "provideContext",
    incremental_strategy: "registerTool/unregisterTool",
    snippets: {
      vanilla: [
        "function register(){ if(navigator.modelContext){ navigator.modelContext.provideContext({ tools: [] }) } }",
        "window.addEventListener('load', register)",
        "window.addEventListener('popstate', register)"
      ]
    }
  };
}
function groupByRoute(tools) {
  if (!Array.isArray(tools)) return {};
  const groups = {};
  for (const t of tools) {
    const src = t.source || "";
    let key = "global";
    if (src.includes("/pages/")) key = "pages";
    else if (src.includes("/app/")) key = "app";
    else if (src.includes("/components/")) key = "components";
    else if (src.includes("/services/")) key = "services";
    else if (src.includes("/store/")) key = "store";
    if (!groups[key]) groups[key] = [];
    groups[key].push(t);
  }
  return groups;
}
function main() {
  const { framework, toolsFile, root } = parseArgv();
  let fw = framework;
  if (!fw) {
    try {
      const det = JSON.parse(require("child_process").execSync(`node ${path.join(root, "scripts", "framework-detect.js")} --path ${root}`).toString());
      fw = det.framework;
    } catch {
      fw = "vanilla";
    }
  }
  const tools = readTools(toolsFile);
  const grouped = groupByRoute(tools || []);
  const rec = recommend(fw);
  process.stdout.write(JSON.stringify({ framework: fw, grouped, recommendations: rec }, null, 2));
}
if (require.main === module) {
  main();
}
