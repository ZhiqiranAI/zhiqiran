import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineWorkspaceVitestConfig } from "../tooling/vitest/base";

const workspaceRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineWorkspaceVitestConfig({
  resolve: {
    alias: {
      "@zhiqiranxyz/core": path.resolve(
        workspaceRoot,
        "packages/core/src/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: [
      "packages/**/src/**/*.test.ts",
      "packages/**/src/**/*.test.tsx",
      "apps/**/src/**/*.test.ts",
      "apps/**/src/**/*.test.tsx",
    ],
  },
});
