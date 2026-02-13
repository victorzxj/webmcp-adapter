export function createMCPRegistry({ tools, dispatcher, confirm }) {
  const mappedTools = (tools || []).map(t => {
    const isWrite = !(t.annotations && t.annotations.readOnlyHint);
    const schema = t.inputSchema || { type: "object", properties: {}, required: [] };
    return {
      name: t.name,
      description: t.description,
      inputSchema: schema,
      annotations: t.annotations || { readOnlyHint: false },
      execute: async (input, agent) => {
        if (isWrite) {
          const ok = await agent.requestUserInteraction(async () => {
            const r = confirm ? await confirm(t.name, input) : true;
            return r;
          });
          if (!ok) throw new Error("User cancelled");
        }
        if (!dispatcher) {
          return { ok: false, tool: t.name, error: "Missing dispatcher" };
        }
        try {
          const res = await dispatcher(t.name, input);
          return { ok: true, tool: t.name, result: res };
        } catch (e) {
          return { ok: false, tool: t.name, error: String(e && e.message ? e.message : e) };
        }
      }
    };
  });
  function provide() {
    if (navigator.modelContext) {
      navigator.modelContext.provideContext({ tools: mappedTools });
    }
  }
  function clear() {
    if (navigator.modelContext) {
      navigator.modelContext.clearContext();
    }
  }
  return { provide, clear };
}
