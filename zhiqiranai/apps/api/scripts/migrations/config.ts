/// <reference types="node" />

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ZHIQISHU_MIGRATION_NAMESPACE = "@zhiqiran/api/zhiqishu";
export const ZHIQISHU_COMPENSATION_NAMESPACE =
  "@zhiqiran/api/zhiqishu-compensation";
export const ZHIQIWEN_MIGRATION_NAMESPACE = "@zhiqiran/api/zhiqiwen";
export const ZHIQIWEN_COMPENSATION_NAMESPACE =
  "@zhiqiran/api/zhiqiwen-compensation";

export type ApiMigrationScope = "zhiqishu" | "zhiqiwen";

export interface ApiMigrationTarget {
  scope: ApiMigrationScope;
  namespace: string;
  migrationsDir: string;
}

function resolveWorkspaceRootDir() {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);
  return path.resolve(currentDir, "..", "..", "..", "..");
}

function parseEnvFile(content: string) {
  const entries = new Map<string, string>();

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const match = rawLine.match(
      /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/,
    );
    if (!match) {
      continue;
    }

    const [, key, rawValue] = match;
    let value = rawValue;

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "");
    }

    entries.set(key, value);
  }

  return entries;
}

function loadWorkspaceRootEnv() {
  const workspaceRootDir = resolveWorkspaceRootDir();
  const mode = process.env.NODE_ENV?.trim() || "development";
  const envFiles = [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`];
  const lockedKeys = new Set(Object.keys(process.env));

  for (const fileName of envFiles) {
    const filePath = path.join(workspaceRootDir, fileName);
    if (!fs.existsSync(filePath)) {
      continue;
    }

    const entries = parseEnvFile(fs.readFileSync(filePath, "utf8"));
    for (const [key, value] of entries) {
      if (lockedKeys.has(key)) {
        continue;
      }

      process.env[key] = value;
    }
  }
}

loadWorkspaceRootEnv();

function resolveApiRootDir() {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);
  return path.resolve(currentDir, "..", "..");
}

function resolveApiMigrationsDir() {
  return path.join(resolveApiRootDir(), "migrations");
}

function parseScopeArg() {
  const index = process.argv.indexOf("--scope");
  return index >= 0 ? process.argv[index + 1] : undefined;
}

export function resolvePrimaryMigrationTargets(
  scopeArg = parseScopeArg() ?? "all",
) {
  const baseDir = path.join(resolveApiMigrationsDir(), "apps");

  const targets: Record<ApiMigrationScope, ApiMigrationTarget> = {
    zhiqishu: {
      scope: "zhiqishu",
      namespace: ZHIQISHU_MIGRATION_NAMESPACE,
      migrationsDir: path.join(baseDir, "zhiqishu"),
    },
    zhiqiwen: {
      scope: "zhiqiwen",
      namespace: ZHIQIWEN_MIGRATION_NAMESPACE,
      migrationsDir: path.join(baseDir, "zhiqiwen"),
    },
  };

  if (scopeArg === "all") {
    return [targets.zhiqishu, targets.zhiqiwen];
  }

  if (scopeArg === "zhiqishu" || scopeArg === "zhiqiwen") {
    return [targets[scopeArg]];
  }

  throw new Error(
    `不支持的 --scope 值 \`${scopeArg}\`，可选值：zhiqishu、zhiqiwen、all。`,
  );
}

export function resolveCompensationTarget(scopeArg = parseScopeArg()) {
  const baseDir = path.join(resolveApiMigrationsDir(), "compensations");

  const targets: Record<ApiMigrationScope, ApiMigrationTarget> = {
    zhiqishu: {
      scope: "zhiqishu",
      namespace: ZHIQISHU_COMPENSATION_NAMESPACE,
      migrationsDir: path.join(baseDir, "zhiqishu"),
    },
    zhiqiwen: {
      scope: "zhiqiwen",
      namespace: ZHIQIWEN_COMPENSATION_NAMESPACE,
      migrationsDir: path.join(baseDir, "zhiqiwen"),
    },
  };

  if (!scopeArg) {
    throw new Error(
      "补偿脚本必须显式传入 --scope zhiqishu 或 --scope zhiqiwen。",
    );
  }

  if (scopeArg === "zhiqishu" || scopeArg === "zhiqiwen") {
    return targets[scopeArg];
  }

  if (scopeArg === "all") {
    throw new Error("补偿脚本不支持 --scope all，请指定单一业务域。");
  }

  throw new Error(
    `不支持的 --scope 值 \`${scopeArg}\`，可选值：zhiqishu、zhiqiwen。`,
  );
}
