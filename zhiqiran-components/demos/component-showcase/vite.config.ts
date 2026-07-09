import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      react: new URL("../../node_modules/react", import.meta.url).pathname,
      "react-dom": new URL("../../node_modules/react-dom", import.meta.url).pathname,
      "@zhiqiran/protocol": new URL("../../packages/core/protocol/src/index.ts", import.meta.url).pathname,
      "@zhiqiran/shared-types": new URL(
        "../../packages/core/shared-types/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/canvas-core": new URL(
        "../../packages/rendering/canvas-core/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/formula-editor-lite": new URL(
        "../../packages/rendering/formula-editor-lite/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/formula-rendering": new URL(
        "../../packages/rendering/formula-rendering/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/renderer-svg": new URL(
        "../../packages/rendering/renderer-svg/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/formula-engine": new URL(
        "../../packages/math/formula-engine/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/function-algebra": new URL(
        "../../packages/math/function-algebra/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/geometry-lab": new URL(
        "../../packages/math/geometry-lab/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/question-engine": new URL(
        "../../packages/questions/question-engine/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/scoring-engine": new URL(
        "../../packages/questions/scoring-engine/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/drag-order-question": new URL(
        "../../packages/questions/drag-order-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/equation-building-question": new URL(
        "../../packages/questions/equation-building-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/fraction-building-question": new URL(
        "../../packages/questions/fraction-building-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/free-response-question": new URL(
        "../../packages/questions/free-response-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/question-playground": new URL("../question-playground/src/index.ts", import.meta.url)
        .pathname,
      "@zhiqiran/demo-playground": new URL("../playground/src/index.ts", import.meta.url).pathname,
      "@zhiqiran/formula-input-question": new URL(
        "../../packages/questions/formula-input-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/graph-plotting-question": new URL(
        "../../packages/questions/graph-plotting-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/geometry-construction-question": new URL(
        "../../packages/questions/geometry-construction-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/multiple-choice-question": new URL(
        "../../packages/questions/multiple-choice-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/numeric-input-question": new URL(
        "../../packages/questions/numeric-input-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/number-line-question": new URL(
        "../../packages/questions/number-line-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/single-choice-question": new URL(
        "../../packages/questions/single-choice-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/stepwise-solution-question": new URL(
        "../../packages/questions/stepwise-solution-question/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/annotation-engine": new URL(
        "../../packages/teaching/annotation-engine/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/component-kit": new URL(
        "../../packages/teaching/component-kit/src",
        import.meta.url,
      ).pathname,
      "@zhiqiran/course-config": new URL(
        "../../packages/teaching/course-config/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/teaching-assist": new URL(
        "../../packages/teaching/teaching-assist/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/runtime-core": new URL(
        "../../packages/runtime/runtime-core/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/server-core": new URL(
        "../../packages/runtime/server-core/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/ai-gateway": new URL(
        "../../packages/runtime/ai-gateway/src/index.ts",
        import.meta.url,
      ).pathname,
      "@zhiqiran/ai-command-gateway": new URL("./src/shims/ai-command-gateway.ts", import.meta.url).pathname,
      "@zhiqiran/observability": new URL("./src/shims/observability.ts", import.meta.url).pathname,
      "server-only": new URL("./src/shims/server-only.ts", import.meta.url).pathname,
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/react")) {
            return "react-vendor";
          }
          if (id.includes("/packages/questions/") || id.includes("/demos/question-playground/")) {
            return "questions";
          }
          if (
            id.includes("/packages/math/") ||
            id.includes("/packages/rendering/") ||
            id.includes("/demos/playground/")
          ) {
            return "math-rendering";
          }
          if (id.includes("/packages/teaching/") || id.includes("/packages/runtime/")) {
            return "runtime-teaching";
          }
          return undefined;
        },
      },
    },
  },
  server: {
    host: "0.0.0.0",
    port: 4173,
  },
  preview: {
    host: "0.0.0.0",
    port: 4173,
  },
});
