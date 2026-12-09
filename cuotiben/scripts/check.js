import { readdir, readFile, access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const directories = ["server", "scripts", "miniprogram"];
const javascriptFiles = [];
const jsonFiles = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) await walk(target);
    else if (entry.name.endsWith(".js")) javascriptFiles.push(target);
    else if (entry.name.endsWith(".json")) jsonFiles.push(target);
  }
}

for (const directory of directories) await walk(path.join(root, directory));
jsonFiles.push(
  path.join(root, "package.json"),
  path.join(root, "project.config.json"),
);
for (const file of javascriptFiles) {
  const result = spawnSync(process.execPath, ["--check", file], {
    encoding: "utf8",
  });
  if (result.status !== 0) {
    process.stderr.write(result.stderr);
    process.exit(result.status || 1);
  }
}
for (const file of jsonFiles) JSON.parse(await readFile(file, "utf8"));

const appConfig = JSON.parse(
  await readFile(path.join(root, "miniprogram/app.json"), "utf8"),
);
for (const page of appConfig.pages) {
  const pagePath = path.join(root, "miniprogram", page);
  const [wxml, javascript] = await Promise.all([
    readFile(`${pagePath}.wxml`, "utf8"),
    readFile(`${pagePath}.js`, "utf8"),
  ]);
  await Promise.all(
    ["json", "wxss"].map((extension) => access(`${pagePath}.${extension}`)),
  );
  for (const match of wxml.matchAll(
    /bind(?:tap|input|change|confirm)="([A-Za-z_$][\w$]*)"/g,
  )) {
    const handler = match[1].replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (
      !new RegExp(`(?:^|\\n)\\s*(?:async\\s+)?${handler}\\s*\\(`).test(
        javascript,
      )
    ) {
      throw new Error(`${page}.wxml references missing handler ${match[1]}`);
    }
  }
}
console.log(
  `Checked ${javascriptFiles.length} JavaScript files, ${jsonFiles.length} JSON files and ${appConfig.pages.length} pages`,
);
