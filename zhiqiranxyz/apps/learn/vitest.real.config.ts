import { defineConfig } from "vitest/config";
const stage = process.env.LEARN_VERIFICATION_STAGE;
if (
  process.env.LEARN_ADAPTER_MODE !== "real" ||
  !["I", "P"].includes(stage ?? "")
)
  throw new Error("REAL_TEST_STAGE_REQUIRED");
export default defineConfig({
  envDir: false,
  test: {
    environment: "node",
    include:
      stage === "I"
        ? ["tests/integration/**/*.test.ts"]
        : ["tests/performance/**/*.test.ts"],
    passWithNoTests: false,
    // Each I worker verifies the frozen candidate and its evidence before its first assertion.
    ...(stage === "I" ? { testTimeout: 30_000 } : {}),
  },
});
