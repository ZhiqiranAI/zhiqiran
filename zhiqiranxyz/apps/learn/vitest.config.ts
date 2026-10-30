import { defineConfig } from "vitest/config";
export default defineConfig({
  envDir: false,
  test: {
    // Bound concurrent native converters and PGlite engines on the local runner.
    maxWorkers: 4,
    projects: [
      {
        test: {
          name: "server",
          environment: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          exclude: [
            "**/integration/**",
            "**/performance/**",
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
            "**/*.integration.test.*",
            "**/*.performance.test.*",
          ],
          setupFiles: ["./tests/no-network.ts"],
        },
      },
    ],
  },
});
