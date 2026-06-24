import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, "..");
const releaseDir = path.join(repoRoot, "docs", "release");
const manifestPath = path.join(releaseDir, "release-manifest.json");
const workspaceRoots = [
  path.join(repoRoot, "packages"),
  path.join(repoRoot, "demos"),
];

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

async function readPackageJson(packageDir) {
  return JSON.parse(await readFile(path.join(packageDir, "package.json"), "utf8"));
}

const packageDirs = (
  await Promise.all(workspaceRoots.map((rootDir) => collectPackageDirs(rootDir)))
).flat();

const packages = [];

for (const packageDir of packageDirs) {
  const packageJson = await readPackageJson(packageDir);
  if (packageJson.private === true) {
    continue;
  }

  packages.push({
    name: packageJson.name,
    version: packageJson.version,
    directory: path.relative(repoRoot, packageDir),
    exports: Object.keys(packageJson.exports ?? {}),
  });
}

packages.sort((left, right) => left.name.localeCompare(right.name));

await mkdir(releaseDir, {
  recursive: true,
});

await writeFile(
  manifestPath,
  `${JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      packageCount: packages.length,
      packages,
    },
    null,
    2,
  )}\n`,
  "utf8",
);
