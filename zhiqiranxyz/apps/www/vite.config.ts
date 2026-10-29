import { fileURLToPath, URL } from "node:url";
import { defineConfig, loadEnv } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { createNitro } from "nitro/builder";

import { applyXyzServerEnv } from "../../scripts/server-env";

export default defineConfig(async ({ mode, command }) => {
  const adapterMode = process.env.XYZ_ADAPTER_MODE ?? "fixture";
  if (!["fixture", "real"].includes(adapterMode))
    throw new Error("INVALID_WWW_ADAPTER_MODE");
  const fixture = adapterMode === "fixture";
  if (!fixture)
    applyXyzServerEnv(
      loadEnv(mode, fileURLToPath(new URL("../../", import.meta.url)), ""),
    );
  return {
    envDir: fixture ? (false as const) : "../..",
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
          new URL("./src/shared/shims/server-only.ts", import.meta.url),
        ),
      },
    },
    plugins: [
      devtools(),
      nitro({
        _nitro: await createNitro(
          {
            rootDir: fileURLToPath(new URL(".", import.meta.url)),
            dev: command === "serve",
            builder: "vite",
            compatibilityDate: "2026-10-29",
          },
          { dotenv: false },
        ),
      }),
      tanstackStart(),
      viteReact(),
    ],
  };
});
