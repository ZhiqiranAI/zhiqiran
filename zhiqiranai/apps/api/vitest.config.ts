import { fileURLToPath, URL } from "node:url";
import { defineWorkspaceVitestConfig } from "../../../tooling/vitest/base";

export default defineWorkspaceVitestConfig({
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "#": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    passWithNoTests: true,
  },
});
