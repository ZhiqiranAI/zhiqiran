import { mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, "..");
const packagesDir = path.join(repoRoot, "packages");
const artifactsDir = path.join(repoRoot, ".artifacts");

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

const packageDirs = (await readdir(packagesDir, {
  withFileTypes: true,
}))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

for (const packageName of packageDirs) {
  const cwd = path.join(packagesDir, packageName);
  await run("pnpm", ["pack", "--pack-destination", artifactsDir], cwd);
}
