import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

export default defineConfig({
  envDir: "../..",
  resolve: {
    tsconfigPaths: true,
    dedupe: ["react", "react-dom"],
    alias: {
      "server-only": fileURLToPath(
        new URL("./src/shims/server-only.ts", import.meta.url),
      ),
    },
  },
  plugins: [nitro(), tanstackStart(), viteReact()],
});
