import { defineConfig } from "vitest/config";
const stage = process.env.LEARN_VERIFICATION_STAGE;
const directories: Record<string, string> = {
  I: "integration",
  P: "performance",
  RELEASE: "release",
};
const directory = stage && directories[stage];
if (
  process.env.LEARN_ADAPTER_MODE !== "real" ||
  !directory
)
  throw new Error("REAL_TEST_STAGE_REQUIRED");
export default defineConfig({
  envDir: false,
  test: {
    environment: "node",
    include: [`tests/${directory}/**/*.test.ts`],
    passWithNoTests: false,
  },
});
