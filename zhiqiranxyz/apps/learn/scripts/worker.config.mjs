import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { defineConfig } from "vite";
export default defineConfig({
  envDir: false,
  resolve: {
    alias: {
      "@alicloud/credentials": require.resolve("@alicloud/credentials"),
    },
  },
  ssr: { noExternal: true },
  build: {
    ssr: true,
    outDir: ".output/learn-worker",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        collector: "src/server/collector-entry.ts",
        preview: "src/server/preview-worker-entry.ts",
        operations: "src/server/operations.server.ts",
        recovery: "src/server/recovery.server.ts",
        "operations-admin": "src/server/production-operations.server.ts",
      },
      output: {
        entryFileNames: "[name].mjs",
        chunkFileNames: "assets/[name]-[hash].mjs",
      },
    },
  },
});
