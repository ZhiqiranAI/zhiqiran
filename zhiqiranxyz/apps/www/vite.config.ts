import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

export default defineConfig({
  envDir: "../..",
  server: {
    fs: {
      allow: [
        fileURLToPath(new URL("../../..", import.meta.url)),
      ],
    },
  },
  resolve: {
    tsconfigPaths: true,
    dedupe: ["react", "react-dom"],
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(
        new URL("./src/shared/shims/server-only.ts", import.meta.url),
      ),
    },
  },
  plugins: [
    devtools(),
    nitro(),
    tanstackStart(),
    viteReact(),
  ],
});
