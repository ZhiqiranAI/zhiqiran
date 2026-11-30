import { defineConfig } from "vitest/config";
export default defineConfig({
  envDir: false,
  test: {
    // Bound concurrent native converters and snapshot/reopen PGlite engines.
    // F08 recovery adds multiple real engines; two workers avoid native I/O contention.
    maxWorkers: 2,
    projects: [
      {
        test: {
          name: "server",
          environment: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          exclude: [
            "**/integration/**",
            "**/performance/**",
            "**/tests/release/**",
            "**/*.integration.test.*",
            "**/*.performance.test.*",
          ],
          setupFiles: ["./tests/no-network.ts"],
        },
      },
      {
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/**/*.test.tsx", "tests/**/*.test.tsx"],
          exclude: [
            "**/integration/**",
            "**/performance/**",
            "**/tests/release/**",
            "**/*.integration.test.*",
            "**/*.performance.test.*",
          ],
          setupFiles: ["./tests/no-network.ts"],
        },
      },
    ],
  },
});
