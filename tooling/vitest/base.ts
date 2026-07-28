import { defineConfig } from "vitest/config";

type WorkspaceVitestConfig = {
  resolve?: Record<string, unknown>;
  test?: Record<string, unknown>;
} & Record<string, unknown>;

export function defineWorkspaceVitestConfig(
  config: WorkspaceVitestConfig = {},
) {
  return defineConfig({
    ...config,
    resolve: {
      ...(config.resolve ?? {}),
    },
    test: {
      passWithNoTests: true,
      ...(config.test ?? {}),
    },
  });
}
