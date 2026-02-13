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
