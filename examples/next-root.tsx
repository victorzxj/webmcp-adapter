import { useEffect } from "react";
import { usePathname } from "next/navigation";
import tools from "./model-context-tools.json";
import { createMCPRegistry } from "./register-module.js";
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
