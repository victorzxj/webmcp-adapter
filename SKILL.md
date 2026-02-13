---
name: webmcp-adapter
description: A universal WebMCP adapter. Helps any frontend project expose page actions as WebMCP tools by discovering candidate operations, generating tool descriptions and JSON Schemas, wiring registration and user confirmation flows, dynamically updating tool sets on route changes, and optionally enabling a Service Worker mode with baseline safety governance. Trigger when adapting an existing frontend to WebMCP or exposing page actions as tools.
---

# Usage Guide

## Quick Start

1. Detect the project framework (React, Next.js, Vue, vanilla frontend)
2. Scan UI event sources and business-layer functions (store/service) to enumerate candidate actions (read-only/write)
3. Generate a tool definition for each action:
   - name (verb-noun), description (natural language), inputSchema (JSON Schema), annotations (readOnlyHint)
4. Register tool sets at app entry or route listeners (prefer provideContext; use registerTool/unregisterTool for incremental changes)
5. Add user confirmation for write operations via requestUserInteraction in execute
6. Enable input validation, error modeling, rate limiting/idempotency, and a unified structured result
7. Optionally enable Service Worker mode and run minimal verification

## Inputs

- Project root path
- Framework type (auto-detected or user-specified)
- Operation types to expose (read-only/write)
- Whether to enable Service Worker mode

## Outputs

- Tool inventory (name, description, inputSchema, annotations)
- Registration module and guidance for entry/route wiring points
- User confirmation flow for write operations
- Safety checklist (validation, error model, throttling, idempotency)
- Optional Service Worker adaptation and manifest guidance

## Workflow

### 1) Framework & Structure Detection

- Read package and source layout to detect React/Next/Vue/other
- Identify UI triggers (buttons, form submits), store/service methods, route files and data functions

### 2) Candidate Tool Extraction

- Read-only: queries, searches, list loading
- Write: create, update, delete, checkout, submit
- Normalize to business-layer function entries; avoid forcing multi-step UX into a single tool

### 3) Tool Definition Generation

- name: short, readable, verb-noun (e.g., search-products, add-todo)
- description: natural language describing capability and inputs
- inputSchema: JSON Schema derived from type annotations or function signatures
- annotations: readOnlyHint=true for read-only actions; false otherwise

### 4) Registration & Wiring

- Register on app entry mount; rebuild tool sets when routes/critical state changes; clear on unmount
- execute must call existing business-layer (store/service) to keep UI synchronized
- Write operations always run user confirmation; throw on cancel

### 5) Safety & Governance

- Input validation: strict JSON Schema checks; reject extraneous params
- User confirmation: mandatory for write operations; allow secondary confirmation or risk prompts
- Idempotency & rollback: support idempotency keys or transactional updates; rollback UI/state on failure
- Throttling & rate limits: apply to high-frequency tools to prevent abuse
- Error model: explicit error codes/messages; avoid leaking internal stacks or sensitive data
- Result shape: unified JSON; constrain fields/size

### 6) Service Worker (Optional)

- Page mode: lowest cost; requires page open
- SW mode: use manifest’s serviceworker field for JIT registration; register tools on SW activation
- Coordinate with a discovery layer; recommend starting with page mode and upgrading to SW later

### 7) Verification & Fallback

- Read-only tools: verify result shape and types
- Write tools: verify confirmation, state updates, errors, and rollback paths
- Progressive enhancement: if WebMCP is unavailable, do not register tools; preserve existing behavior

## Framework Integration Notes

### React/Next.js

- Register after root component mounts; re-provideContext on route changes; clearContext on unmount
- execute calls existing service/store; avoid duplicated logic paths

### Vue

- Register in root setup or route guards; clearContext on component unmount
- Write operations use confirmation; read-only actions set readOnlyHint

### Vanilla Frontend

- Register at global entry or page init
- Watch URL changes or custom events to update tool sets dynamically

## JSON Schema Mapping Rules

- Primitives: string, number, boolean, array, object
- Enums: enum
- Union types: use enum or oneOf
- Nested objects: recursively generate properties
- required: from non-optional parameters/types
- Missing types: default to string and mark “needs human confirmation”

## Registration Strategy

- Prefer provideContext for bulk registration; use registerTool/unregisterTool for dynamic pages
- Register on entry mount; rebuild on route changes; clearContext on unmount
- Add requestUserInteraction to execute for write ops; throw on cancel

## Troubleshooting

- Tool conflicts: reject duplicate names; suggest rename or consolidation
- Framework detection fails: ask for explicit framework or default to vanilla path
- Missing types: default string + “needs human confirmation”
- Route change not synchronized: verify wiring points and provideContext timing

## Usage Tips

- Unify “tool path” and “UI path” in the business layer to avoid diverging logic
- Start with read-only tools and gradually cover writes to reduce adaptation risk
- For high-risk tools, add secondary confirmation and stricter parameter constraints

## Helper Scripts

- Framework detection
  - Path: scripts/framework-detect.js
  - Usage:

```bash
node scripts/framework-detect.js --path /path/to/project
```

- Schema inference
  - Path: scripts/schema-infer.js
  - Usage:

```bash
node scripts/schema-infer.js --from sample.json
# or
cat sample.json | node scripts/schema-infer.js
```

- Tool indexer
  - Path: scripts/tool-indexer.js
  - Usage:

```bash
node scripts/tool-indexer.js --path /path/to/project --include src,pages,app,components,services,store
```

- Router linker
  - Path: scripts/router-linker.js
  - Usage:

```bash
node scripts/router-linker.js --framework next --tools /path/to/tools.json --path /path/to/project
```

- Tool adapter
  - Path: scripts/tool-adapter.js
  - Usage:

```bash
# Adapt tool-indexer output to WebMCP tool descriptors
node scripts/tool-adapter.js --from /path/to/tools.json --kind read --group pages --out /path/to/model-context-tools.json
```

## Registration Module

- Path: examples/register-module.js
- Usage:

```javascript
import tools from "/path/to/model-context-tools.json";
import { createMCPRegistry } from "./examples/register-module.js";

const dispatcher = async (name, input) => {
  return Promise.resolve({ ok: true, name, input });
};

const confirm = async (name, input) => {
  return true;
};

const registry = createMCPRegistry({ tools, dispatcher, confirm });

function onAppMount() {
  registry.provide();
}

function onAppUnmount() {
  registry.clear();
}
```

### Return Contract

- execute returns a unified result shape:
  - Success: `{ ok: true, tool: string, result: any }`
  - Failure: `{ ok: false, tool: string, error: string }`
- Missing dispatcher is handled gracefully: `{ ok: false, tool, error: "Missing dispatcher" }`
- Write operations include user confirmation via `agent.requestUserInteraction`; cancel yields failure with `error` message.

## Framework Examples

- React
  - Path: examples/react-root.jsx

```javascript
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import tools from "./model-context-tools.json";
import { createMCPRegistry } from "./register-module.js";
const dispatcher = async (name, input) => ({ name, input });
const confirm = async () => true;
const registry = createMCPRegistry({ tools, dispatcher, confirm });
export default function Root() {
  const loc = useLocation();
  useEffect(() => {
    registry.provide();
    return () => registry.clear();
  }, []);
  useEffect(() => {
    registry.provide();
  }, [loc.pathname]);
  return null;
}
```

- Next.js (App Router)
  - Path: examples/next-root.tsx

```typescript
import { useEffect } from \"react\";
import { usePathname } from \"next/navigation\";
import tools from \"./model-context-tools.json\";
import { createMCPRegistry } from \"./register-module.js\";
const dispatcher = async (name: string, input: any) => ({ name, input });
const confirm = async () => true;
const registry = createMCPRegistry({ tools, dispatcher, confirm });
export default function Root() {
  const pathname = usePathname();
  useEffect(() => {
    registry.provide();
    return () => registry.clear();
  }, []);
  useEffect(() => {
    registry.provide();
  }, [pathname]);
  return null;
}
```

- Vue
  - Path: examples/vue-root.ts

```typescript
import { onMounted, onUnmounted } from \"vue\";
import { useRouter } from \"vue-router\";
import tools from \"./model-context-tools.json\";
import { createMCPRegistry } from \"./register-module.js\";
const dispatcher = async (name: string, input: any) => ({ name, input });
const confirm = async () => true;
const registry = createMCPRegistry({ tools, dispatcher, confirm });
export default {
  setup() {
    const router = useRouter();
    onMounted(() => {
      registry.provide();
    });
    router.afterEach(() => {
      registry.provide();
    });
    onUnmounted(() => {
      registry.clear();
    });
    return {};
  }
};
```

## Service Worker Example

- Register service worker
  - Path: examples/sw-register.js

```javascript
if (\"serviceWorker\" in navigator) {
  navigator.serviceWorker.register(\"/service-worker.js\");
}
```

- Minimal service worker
  - Path: examples/service-worker.js

```javascript
self.addEventListener(\"activate\", () => {
});
```

## Script Chain Example

```bash
node scripts/framework-detect.js --path /project \
&& node scripts/tool-indexer.js --path /project --include src,pages,app,components,services,store > tools.json \
&& node scripts/tool-adapter.js --from tools.json --kind read --group pages --out model-context-tools.json
```
