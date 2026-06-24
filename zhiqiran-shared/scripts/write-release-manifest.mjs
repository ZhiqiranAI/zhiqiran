import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, "..");
const packagesDir = path.join(repoRoot, "packages");
const releaseDir = path.join(repoRoot, "docs", "release");
const manifestPath = path.join(releaseDir, "release-manifest.json");

const packageDirs = (await readdir(packagesDir, {
  withFileTypes: true,
}))
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const packages = [];

for (const packageDir of packageDirs) {
  const packageJson = JSON.parse(
    await readFile(path.join(packagesDir, packageDir, "package.json"), "utf8"),
  );

  packages.push({
    name: packageJson.name,
    version: packageJson.version,
    private: packageJson.private ?? false,
    exports: Object.keys(packageJson.exports ?? {}),
  });
}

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
