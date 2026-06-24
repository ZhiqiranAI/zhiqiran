import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      react: new URL("../../node_modules/react", import.meta.url).pathname,
      "react-dom": new URL("../../node_modules/react-dom", import.meta.url).pathname,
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
