import { defineConfig, loadEnv } from "vite";
import { fileURLToPath, URL } from "node:url";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";

export default defineConfig(({ mode }) => {
  const databaseEnv = loadEnv(
    mode,
    fileURLToPath(new URL("../../", import.meta.url)),
    "",
  );
  for (const [key, value] of Object.entries(databaseEnv)) {
    if (
      /^(DB_|DATABASE_URL$|DIRECT_DATABASE_URL$)/.test(key) &&
      process.env[key] === undefined
    )
      process.env[key] = value;
  }
  return {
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
  };
});
