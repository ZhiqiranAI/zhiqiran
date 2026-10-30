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
    outDir: ".output/package-worker",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: "src/server/package-worker-entry.ts",
        collector: "src/server/collector-entry.ts",
        preview: "src/server/preview-worker-entry.ts",
        document: "src/server/course-documents.server.ts",
        sources: "src/server/source-import.server.ts",
        edition: "src/server/sample-edition.server.ts",
        publication: "src/server/sample-publication.server.ts",
        operations: "src/server/operations.server.ts",
        recovery: "src/server/recovery.server.ts",
        "operations-admin": "src/server/production-operations.server.ts",
        teaching: "src/server/teaching-acceptance.server.ts",
      },
      output: {
        entryFileNames: "[name].mjs",
        chunkFileNames: "assets/[name]-[hash].mjs",
      },
    },
  },
});
