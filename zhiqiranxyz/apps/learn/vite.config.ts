import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { createNitro } from "nitro/builder";

export default defineConfig(async ({ command }) => ({
  envDir: false as const, // Do not load the workspace's live credentials.
  server: { host: "127.0.0.1", port: 3020, strictPort: true },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@alicloud/credentials": require.resolve("@alicloud/credentials"),
    },
    dedupe: ["react", "react-dom"],
  },
  plugins: [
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
    react(),
  ],
}));
