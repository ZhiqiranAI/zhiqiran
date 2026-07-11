/// <reference types="node" />

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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

export function resolveAppRootFromScript(metaUrl: string) {
  const currentFilePath = fileURLToPath(metaUrl);
  return path.resolve(path.dirname(currentFilePath), "..", "..");
}

export function resolveWorkspaceRootFromScript(metaUrl: string) {
  return path.resolve(resolveAppRootFromScript(metaUrl), "..", "..");
}

export function loadAppEnv(metaUrl: string) {
  const appRoot = resolveAppRootFromScript(metaUrl);
  const workspaceRoot = resolveWorkspaceRootFromScript(metaUrl);
  const mode = process.env.NODE_ENV?.trim() || "development";
  const envFiles = [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`];
  const lockedKeys = new Set(Object.keys(process.env));

  for (const envRoot of [workspaceRoot, appRoot]) {
    for (const fileName of envFiles) {
      const filePath = path.join(envRoot, fileName);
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

  return appRoot;
}
