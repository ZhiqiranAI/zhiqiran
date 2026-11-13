import { defineConfig } from "vitest/config";
import { readFileSync } from "node:fs";

const scope = JSON.parse(
  readFileSync(new URL("./scope.json", import.meta.url)),
);
export default defineConfig({
  envDir: false,
  test: {
    environment: "node",
    include: [scope.localRunner.testFile],
    setupFiles: ["./tests/no-network.ts"],
  },
});
