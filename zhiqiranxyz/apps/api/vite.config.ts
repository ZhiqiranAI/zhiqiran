import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

import { applyXyzServerEnv } from "../../scripts/server-env";

export default defineConfig(({ mode }) => {
  const fixture = process.env.XYZ_ADAPTER_MODE === "fixture";
  const serverEnv = fixture ? {} : loadEnv(
    mode,
    fileURLToPath(new URL("../../", import.meta.url)),
    "",
  );
  applyXyzServerEnv(serverEnv);
  return {
    envDir: fixture ? false : "../..",
    server: {
      fs: {
        allow: [fileURLToPath(new URL("../../..", import.meta.url))],
      },
    },
    resolve: {
      tsconfigPaths: true,
      dedupe: ["react", "react-dom"],
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
        "server-only": fileURLToPath(
          new URL("./src/shims/server-only.ts", import.meta.url),
        ),
      },
    },
    plugins: [nitro(), tanstackStart(), viteReact()],
  };
});
