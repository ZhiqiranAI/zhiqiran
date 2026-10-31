import { defineConfig } from "vite";
export default defineConfig({
  envDir: false,
  ssr: { noExternal: true },
  build: {
    ssr: true,
    outDir: ".output/worker",
    emptyOutDir: true,
    rollupOptions: {
      input: { index: "src/server/worker-entry.ts" },
      output: {
        entryFileNames: "[name].mjs",
        chunkFileNames: "assets/[name]-[hash].mjs",
      },
    },
  },
});
