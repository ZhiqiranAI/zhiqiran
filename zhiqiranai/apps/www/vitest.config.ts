import { fileURLToPath, URL } from "node:url";

import { defineWorkspaceVitestConfig } from "../../../tooling/vitest/base";

export default defineWorkspaceVitestConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "#": fileURLToPath(new URL("./src", import.meta.url)),
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
