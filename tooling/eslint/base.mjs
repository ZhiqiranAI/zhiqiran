import js from "@eslint/js";
import globals from "globals";
import tsParser from "@typescript-eslint/parser";
import tsPlugin from "@typescript-eslint/eslint-plugin";
import eslintConfigPrettier from "eslint-config-prettier";

export const workspaceIgnorePatterns = [
  "**/dist/**",
  "**/coverage/**",
  "**/.turbo/**",
  "**/node_modules/**",
  "**/.output/**",
  "**/.tanstack/**",
  ".trae/**",
];

const tsFilePatterns = [
  "**/*.ts",
  "**/*.tsx",
  "**/*.mts",
  "**/*.cts",
  "**/*.mjs",
  "**/*.cjs",
];

export function createWorkspaceEslintConfig(options = {}) {
  const {
    browser = false,
    ignores = [],
    rules = {},
    extraConfigs = [],
  } = options;

  return [
    {
      ignores: [...workspaceIgnorePatterns, ...ignores],
    },
    js.configs.recommended,
    {
      files: tsFilePatterns,
      languageOptions: {
        parser: tsParser,
        parserOptions: {
          ecmaVersion: "latest",
          sourceType: "module",
        },
        globals: {
          ...globals.node,
          ...(browser ? globals.browser : {}),
        },
      },
      plugins: {
        "@typescript-eslint": tsPlugin,
      },
      rules: {
        ...tsPlugin.configs.recommended.rules,
        "@typescript-eslint/consistent-type-definitions": [
          "error",
          "interface",
        ],
        "@typescript-eslint/no-explicit-any": "off",
        "@typescript-eslint/no-unused-vars": [
          "error",
          {
            argsIgnorePattern: "^_",
            varsIgnorePattern: "^_",
          },
        ],
        ...rules,
      },
    },
    ...extraConfigs,
    eslintConfigPrettier,
  ];
}
