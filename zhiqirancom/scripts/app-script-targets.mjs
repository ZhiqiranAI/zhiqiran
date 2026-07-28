import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentFilePath = fileURLToPath(import.meta.url);
const scriptsDir = path.dirname(currentFilePath);

export const workspaceRoot = path.resolve(scriptsDir, "..");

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
};

export const workspacePackageTargets = [
  {
    key: "ui",
    displayName: "@zhiqirancom/ui",
    cwd: path.join(workspaceRoot, "packages", "ui"),
    cleanPaths: ["dist"],
  },
];

function hasPackageManifest(target) {
  return fs.existsSync(path.join(target.cwd, "package.json"));
}

export function getAppKeys(options = {}) {
  const { includeReserved = true } = options;
  return Object.values(appTargets)
    .filter((target) => includeReserved || !target.reserved)
    .filter(hasPackageManifest)
    .map((target) => target.key);
}

export function getAppTarget(appKey) {
  return appTargets[appKey] ?? null;
}

export function getDevAppTargets() {
  return Object.values(appTargets).filter(
    (target) =>
      !target.reserved &&
      typeof target.devPort === "number" &&
      hasPackageManifest(target),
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
      .filter(hasPackageManifest)
      .map((target) => ({
        key: target.key,
        name: target.displayName,
        cwd: target.cwd,
        cleanPaths: target.cleanPaths,
      })),
  ];
}
