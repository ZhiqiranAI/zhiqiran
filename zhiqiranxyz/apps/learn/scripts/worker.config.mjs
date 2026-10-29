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
    ssr: "src/server/package-worker-entry.ts",
    outDir: ".output/package-worker",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        entryFileNames: "index.mjs",
        chunkFileNames: "assets/[name]-[hash].mjs",
      },
    },
  },
});
