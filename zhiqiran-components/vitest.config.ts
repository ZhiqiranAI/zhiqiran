import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineWorkspaceVitestConfig } from "../tooling/vitest/base";

const workspaceRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineWorkspaceVitestConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@zhiqiran/ai-command-gateway": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/ai-command-gateway/index.ts",
      ),
      "@zhiqiran/component-command-metadata": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/component-command-metadata/index.ts",
      ),
      "@zhiqiran/db/repositories/ai-command-idempotency-repository":
        path.resolve(
          workspaceRoot,
          "../zhiqiran-shared/packages/db/repositories/ai-command-idempotency-repository.ts",
        ),
      "@zhiqiran/db/repositories/audit-logs-repository": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/db/repositories/audit-logs-repository.ts",
      ),
      "@zhiqiran/observability/memory-audit-logger": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/observability/memory-audit-logger.ts",
      ),
      "@zhiqiran/observability/runtime-command-audit": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/observability/runtime-command-audit.ts",
      ),
      "@zhiqiran/observability": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/observability/index.ts",
      ),
      "@zhiqiran/runtime-session": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/packages/runtime-session/index.ts",
      ),
      "server-only": path.resolve(
        workspaceRoot,
        "../zhiqiran-shared/test-support/server-only.ts",
      ),
      "@zhiqiran/ai-gateway": path.resolve(
        workspaceRoot,
        "packages/runtime/ai-gateway/src/index.ts",
      ),
      "@zhiqiran/annotation-engine": path.resolve(
        workspaceRoot,
        "packages/teaching/annotation-engine/src/index.ts",
      ),
      "@zhiqiran/canvas-core": path.resolve(
        workspaceRoot,
        "packages/rendering/canvas-core/src/index.ts",
      ),
      "@zhiqiran/component-kit/memory": path.resolve(
        workspaceRoot,
        "packages/teaching/component-kit/src/memory.ts",
      ),
      "@zhiqiran/component-kit": path.resolve(
        workspaceRoot,
        "packages/teaching/component-kit/src/index.ts",
      ),
      "@zhiqiran/course-config": path.resolve(
        workspaceRoot,
        "packages/teaching/course-config/src/index.ts",
      ),
      "@zhiqiran/drag-order-question": path.resolve(
        workspaceRoot,
        "packages/questions/drag-order-question/src/index.ts",
      ),
      "@zhiqiran/equation-building-question": path.resolve(
        workspaceRoot,
        "packages/questions/equation-building-question/src/index.ts",
      ),
      "@zhiqiran/free-response-question": path.resolve(
        workspaceRoot,
        "packages/questions/free-response-question/src/index.ts",
      ),
      "@zhiqiran/formula-input-question": path.resolve(
        workspaceRoot,
        "packages/questions/formula-input-question/src/index.ts",
      ),
      "@zhiqiran/function-algebra": path.resolve(
        workspaceRoot,
        "packages/math/function-algebra/src/index.ts",
      ),
      "@zhiqiran/formula-editor-lite": path.resolve(
        workspaceRoot,
        "packages/rendering/formula-editor-lite/src/index.ts",
      ),
      "@zhiqiran/formula-engine": path.resolve(
        workspaceRoot,
        "packages/math/formula-engine/src/index.ts",
      ),
      "@zhiqiran/formula-rendering": path.resolve(
        workspaceRoot,
        "packages/rendering/formula-rendering/src/index.ts",
      ),
      "@zhiqiran/fraction-building-question": path.resolve(
        workspaceRoot,
        "packages/questions/fraction-building-question/src/index.ts",
      ),
      "@zhiqiran/geometry-lab": path.resolve(
        workspaceRoot,
        "packages/math/geometry-lab/src/index.ts",
      ),
      "@zhiqiran/geometry-construction-question": path.resolve(
        workspaceRoot,
        "packages/questions/geometry-construction-question/src/index.ts",
      ),
      "@zhiqiran/graph-plotting-question": path.resolve(
        workspaceRoot,
        "packages/questions/graph-plotting-question/src/index.ts",
      ),
      "@zhiqiran/multiple-choice-question": path.resolve(
        workspaceRoot,
        "packages/questions/multiple-choice-question/src/index.ts",
      ),
      "@zhiqiran/demo-playground": path.resolve(
        workspaceRoot,
        "demos/playground/src/index.ts",
      ),
      "@zhiqiran/protocol": path.resolve(
        workspaceRoot,
        "packages/core/protocol/src/index.ts",
      ),
      "@zhiqiran/question-playground": path.resolve(
        workspaceRoot,
        "demos/question-playground/src/index.ts",
      ),
      "@zhiqiran/numeric-input-question": path.resolve(
        workspaceRoot,
        "packages/questions/numeric-input-question/src/index.ts",
      ),
      "@zhiqiran/number-line-question": path.resolve(
        workspaceRoot,
        "packages/questions/number-line-question/src/index.ts",
      ),
      "@zhiqiran/question-engine": path.resolve(
        workspaceRoot,
        "packages/questions/question-engine/src/index.ts",
      ),
      "@zhiqiran/runtime-core": path.resolve(
        workspaceRoot,
        "packages/runtime/runtime-core/src/index.ts",
      ),
      "@zhiqiran/renderer-svg": path.resolve(
        workspaceRoot,
        "packages/rendering/renderer-svg/src/index.ts",
      ),
      "@zhiqiran/scoring-engine": path.resolve(
        workspaceRoot,
        "packages/questions/scoring-engine/src/index.ts",
      ),
      "@zhiqiran/server-core": path.resolve(
        workspaceRoot,
        "packages/runtime/server-core/src/index.ts",
      ),
      "@zhiqiran/single-choice-question": path.resolve(
        workspaceRoot,
        "packages/questions/single-choice-question/src/index.ts",
      ),
      "@zhiqiran/stepwise-solution-question": path.resolve(
        workspaceRoot,
        "packages/questions/stepwise-solution-question/src/index.ts",
      ),
      "@zhiqiran/shared-types": path.resolve(
        workspaceRoot,
        "packages/core/shared-types/src/index.ts",
      ),
      "@zhiqiran/teaching-assist": path.resolve(
        workspaceRoot,
        "packages/teaching/teaching-assist/src/index.ts",
      ),
    },
  },
  test: {
    environment: "jsdom",
    include: [
      "packages/**/src/**/*.test.ts",
      "packages/**/src/**/__tests__/**/*.ts",
      "demos/**/__tests__/**/*.ts",
    ],
    coverage: {
      reporter: ["text", "html"],
    },
  },
});
