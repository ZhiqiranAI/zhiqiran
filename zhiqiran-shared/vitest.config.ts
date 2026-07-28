import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineWorkspaceVitestConfig } from "../tooling/vitest/base";

const workspaceRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineWorkspaceVitestConfig({
  resolve: {
    alias: [
      {
        find: /^@zhiqiran\/db\/repositories\/ai-command-idempotency-repository$/,
        replacement: path.resolve(
          workspaceRoot,
          "packages/db/repositories/ai-command-idempotency-repository.ts",
        ),
      },
      {
        find: /^@zhiqiran\/db\/repositories\/audit-logs-repository$/,
        replacement: path.resolve(
          workspaceRoot,
          "packages/db/repositories/audit-logs-repository.ts",
        ),
      },
      {
        find: /^@zhiqiran\/ai-command-gateway$/,
        replacement: path.resolve(
          workspaceRoot,
          "packages/ai-command-gateway/index.ts",
        ),
      },
      {
        find: /^@zhiqiran\/db$/,
        replacement: path.resolve(workspaceRoot, "packages/db/index.ts"),
      },
      {
        find: /^@zhiqiran\/observability$/,
        replacement: path.resolve(
          workspaceRoot,
          "packages/observability/index.ts",
        ),
      },
      {
        find: /^@zhiqiran\/protocol$/,
        replacement: path.resolve(
          workspaceRoot,
          "../zhiqiran-components/packages/core/protocol/src/index.ts",
        ),
      },
      {
        find: /^server-only$/,
        replacement: path.resolve(workspaceRoot, "test-support/server-only.ts"),
      },
    ],
  },
});
