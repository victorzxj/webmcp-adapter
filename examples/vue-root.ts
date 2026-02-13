import { onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import tools from "./model-context-tools.json";
import { createMCPRegistry } from "./register-module.js";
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
