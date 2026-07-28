import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFilePath = fileURLToPath(import.meta.url);
const scriptsDir = path.dirname(currentFilePath);

export const workspaceRoot = path.resolve(scriptsDir, "..");

const migrationScripts = [
  "migrations",
  "migrations:status",
  "migrations:apply",
  "migrations:compensate",
  "migrations:drill",
];

export const appTargets = {
  api: {
    key: "api",
    displayName: "@zhiqiran/api",
    cwd: path.join(workspaceRoot, "apps", "api"),
    devPort: 3010,
    reserved: false,
    cleanPaths: [
      ".output",
      ".turbo",
      "node_modules/.nitro",
      "node_modules/.vite",
    ],
    allowedScripts: new Set(),
  },
  zhiqishu: {
    key: "zhiqishu",
    displayName: "zhiqishu",
    cwd: path.join(workspaceRoot, "apps", "zhiqishu"),
    devPort: 3000,
    reserved: false,
    cleanPaths: [
      ".output",
      ".turbo",
      "node_modules/.nitro",
      "node_modules/.vite",
    ],
    allowedScripts: new Set(migrationScripts),
  },
  www: {
    key: "www",
    displayName: "www",
    cwd: path.join(workspaceRoot, "apps", "www"),
    devPort: 3001,
    reserved: false,
    cleanPaths: [
      ".output",
      ".turbo",
      "node_modules/.nitro",
      "node_modules/.vite",
    ],
    allowedScripts: new Set(),
  },
  zhiqiwen: {
    key: "zhiqiwen",
    displayName: "zhiqiwen",
    cwd: path.join(workspaceRoot, "apps", "zhiqiwen"),
    devPort: 3002,
    reserved: false,
    cleanPaths: [
      ".output",
      ".turbo",
      "node_modules/.nitro",
      "node_modules/.vite",
    ],
    allowedScripts: new Set(migrationScripts),
  },
};

export const workspacePackageTargets = [
  {
    key: "ui",
    displayName: "@zhiqiranai/ui",
    cwd: path.join(workspaceRoot, "packages", "ui"),
    cleanPaths: ["dist"],
  },
];

export function getAppKeys(options = {}) {
  const { includeReserved = true } = options;
  return Object.values(appTargets)
    .filter((target) => includeReserved || !target.reserved)
    .map((target) => target.key);
}

export function getAppTarget(appKey) {
  return appTargets[appKey] ?? null;
}

export function getDevAppTargets() {
  return Object.values(appTargets).filter(
    (target) => !target.reserved && typeof target.devPort === "number",
  );
}

export function getRootTaskTargets() {
  return [
    ...workspacePackageTargets.map((target) => ({
      key: target.key,
      name: target.displayName,
      cwd: target.cwd,
      cleanPaths: target.cleanPaths,
    })),
    ...Object.values(appTargets)
      .filter((target) => !target.reserved)
      .map((target) => ({
        key: target.key,
        name: target.displayName,
        cwd: target.cwd,
        cleanPaths: target.cleanPaths,
      })),
  ];
}
