import { defineConfig } from "vitest/config";
export default defineConfig({
  envDir: false,
  test: {
    // F uses bounded Node/jsdom groups; real integration/performance stay excluded.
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
