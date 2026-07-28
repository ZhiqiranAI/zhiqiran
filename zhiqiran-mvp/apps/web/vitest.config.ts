import { fileURLToPath } from "node:url";

import { defineWorkspaceVitestConfig } from "../../../tooling/vitest/base";

const srcDir = fileURLToPath(new URL("./src", import.meta.url));

export default defineWorkspaceVitestConfig({
  resolve: {
    alias: {
      "#": srcDir,
      "@": srcDir,
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
