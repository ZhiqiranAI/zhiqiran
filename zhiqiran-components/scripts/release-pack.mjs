import { mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, "..");
const artifactsDir = path.join(repoRoot, ".artifacts");
const workspaceRoots = [
  path.join(repoRoot, "packages"),
  path.join(repoRoot, "demos"),
];

const ENV_ALLOWLIST = new Set([
  "CI",
  "HOME",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "LOGNAME",
  "PATH",
  "PNPM_HOME",
  "SHELL",
  "TERM",
  "TERM_PROGRAM",
  "TERM_PROGRAM_VERSION",
  "TMPDIR",
  "USER",
  "npm_config_cache",
  "npm_config_registry",
  "npm_config_userconfig",
  "NPM_CONFIG_CACHE",
  "NPM_CONFIG_REGISTRY",
  "NPM_CONFIG_USERCONFIG",
]);

const ENV_PREFIX_ALLOWLIST = ["COREPACK_", "NODE_", "npm_", "NPM_", "PNPM_"];

function createPackEnv() {
  return Object.fromEntries(
    Object.entries(process.env).filter(([key, value]) => {
      if (typeof value !== "string" || value.length === 0) {
        return false;
      }

      return (
        ENV_ALLOWLIST.has(key) ||
        ENV_PREFIX_ALLOWLIST.some((prefix) => key.startsWith(prefix))
      );
    }),
  );
}

async function collectPackageDirs(rootDir) {
  const entries = await readDirSafe(rootDir);
  const packageDirs = [];

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }

    const directPackageJson = path.join(rootDir, entry.name, "package.json");
    if (await fileExists(directPackageJson)) {
      packageDirs.push(path.join(rootDir, entry.name));
      continue;
    }

    const nestedEntries = await readDirSafe(path.join(rootDir, entry.name));
    for (const nestedEntry of nestedEntries) {
      if (!nestedEntry.isDirectory()) {
        continue;
      }
      const nestedDir = path.join(rootDir, entry.name, nestedEntry.name);
      if (await fileExists(path.join(nestedDir, "package.json"))) {
        packageDirs.push(nestedDir);
      }
    }
  }

  return packageDirs.sort();
}

async function readDirSafe(dir) {
  try {
    const { readdir } = await import("node:fs/promises");
    return readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

async function fileExists(filePath) {
  try {
    await readFile(filePath, "utf8");
    return true;
  } catch {
    return false;
  }
}

async function readPackageJson(packageDir) {
  return JSON.parse(await readFile(path.join(packageDir, "package.json"), "utf8"));
}

function run(command, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      stdio: "inherit",
      env: createPackEnv(),
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve(undefined);
        return;
      }

      reject(new Error(`${command} ${args.join(" ")} 执行失败，退出码 ${code}`));
    });
  });
}

await rm(artifactsDir, {
  recursive: true,
  force: true,
});
await mkdir(artifactsDir, {
  recursive: true,
});

const packageDirs = (
  await Promise.all(workspaceRoots.map((rootDir) => collectPackageDirs(rootDir)))
).flat();

for (const packageDir of packageDirs) {
  const packageJson = await readPackageJson(packageDir);
  if (packageJson.private === true) {
    continue;
  }

  await run(
    "pnpm",
    ["--filter", packageJson.name, "pack", "--pack-destination", artifactsDir],
    repoRoot,
  );
}
