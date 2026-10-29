import { defineConfig } from "vitest/config";
export default defineConfig({
  envDir: false,
  test: {
    projects: [
      {
        test: {
          name: "server",
          environment: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          setupFiles: ["./tests/no-network.ts"],
        },
      },
      {
        test: {
          name: "ui",
          environment: "jsdom",
          include: ["src/**/*.test.tsx", "tests/**/*.test.tsx"],
          setupFiles: ["./tests/no-network.ts"],
        },
      },
    ],
  },
});
