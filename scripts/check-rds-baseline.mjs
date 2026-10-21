import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const files = [
  ...new Set([
    ...execFileSync("git", ["ls-files", "-z"], {
      cwd: root,
      encoding: "utf8",
    }).split("\0"),
    ...execFileSync(
      "git",
      ["ls-files", "--others", "--exclude-standard", "-z"],
      { cwd: root, encoding: "utf8" },
    ).split("\0"),
  ]),
].filter(Boolean);
const failures = [];
let checked = 0;
for (const file of files) {
  if (
    file === "scripts/check-rds-baseline.mjs" ||
    file.startsWith("docs/history/") ||
    file.includes("/docs/release/") ||
    /(?:CHANGELOG|AGENTS)\.md$/.test(file)
  )
    continue;
  if (
    !/\.(?:ts|tsx|mjs|json|sql|md|yaml)$/.test(file) &&
    !file.endsWith(".env.example")
  )
    continue;
  const absolute = path.join(root, file);
  if (!fs.existsSync(absolute)) continue;
  checked++;
  const text = fs.readFileSync(absolute, "utf8");
  if (
    /CloudBase[\s-]*PostgreSQL|cloudbase_pg(?:_sdk)?|@cloudbase\/|\.rdb\(/i.test(
      text,
    )
  )
    failures.push(`${file}: old database provider dependency`);
  if (
    /\.(?:ts|tsx|sql)$/.test(file) &&
    /auth\.(?:users|uid)|schema_migrations/i.test(text)
  )
    failures.push(`${file}: external auth schema or migration ledger`);
  if (
    file.endsWith("package.json") &&
    (file.startsWith("zhiqiran-shared/packages/") ||
      file === "zhiqiranxyz/apps/api/package.json")
  ) {
    const manifest = JSON.parse(text);
    for (const [key, value] of Object.entries(manifest.exports ?? {})) {
      if (
        typeof value === "string" &&
        !fs.existsSync(path.resolve(path.dirname(absolute), value))
      )
        failures.push(`${file}: missing export ${key}`);
    }
  }
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    `PASS: ${checked} current files; no old database SDK/provider, external auth schema or migration ledger dependencies. Historical docs, release snapshots, hosting and storage remain separate.`,
  );
