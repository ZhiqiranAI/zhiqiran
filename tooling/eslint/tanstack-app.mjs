import { tanstackConfig } from "@tanstack/eslint-config";

import { workspaceIgnorePatterns } from "./base.mjs";

const tanstackRuleOverrides = {
  "import/no-cycle": "off",
  "import/order": "off",
  "sort-imports": "off",
  "@typescript-eslint/array-type": "off",
  "@typescript-eslint/require-await": "off",
  "pnpm/json-enforce-catalog": "off",
};

export function createTanstackAppEslintConfig(options = {}) {
  const { ignores = [], rules = {}, extraConfigs = [] } = options;

  return [
    ...tanstackConfig,
    {
      rules: {
        ...tanstackRuleOverrides,
        ...rules,
      },
    },
    {
      ignores: [
        ...workspaceIgnorePatterns,
        "eslint.config.js",
        "prettier.config.js",
        ...ignores,
      ],
    },
    ...extraConfigs,
  ];
}
