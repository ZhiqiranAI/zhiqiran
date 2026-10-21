import fs from "node:fs/promises";
import path from "node:path";
import { parseEnv } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

export function argument(flag: string) {
  const i = process.argv.indexOf(flag);
  if (i < 0) return undefined;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--"))
    throw new Error(`Missing value for ${flag}`);
  return value;
}

export async function loadDatabaseEnvFile() {
  const file = argument("--env-file");
  if (!file) return;
  const entries = parseEnv(await fs.readFile(path.resolve(file), "utf8"));
  for (const [key, value] of Object.entries(entries)) {
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

export const sharedInitializationDir = fileURLToPath(
  new URL("../initialization/", import.meta.url),
);
export async function listSqlFiles(directory: string) {
  return (await fs.readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

// Development fresh-schema initialization, with no applied-file registry.
// Planning never imports a connection factory or reads ambient env files.
export async function initializeSqlFiles(files: string[], execute = false) {
  const statements = await Promise.all(
    files.map(async (file) => ({ file, sql: await fs.readFile(file, "utf8") })),
  );
  if (execute) {
    const { createPlatformPgAdminConnection } =
      await import("@zhiqiran/platform/database");
    const sql = createPlatformPgAdminConnection();
    try {
      await sql.begin(async (tx) => {
        for (const statement of statements) await tx.unsafe(statement.sql);
      });
    } finally {
      await sql.end();
    }
  }
  return {
    mode: execute ? "executed" : "plan-only",
    files,
    databaseVerified: false,
  };
}

export async function runInitializationCli(extraFiles: string[] = []) {
  await loadDatabaseEnvFile();
  const files = (await listSqlFiles(sharedInitializationDir)).map((name) =>
    path.join(sharedInitializationDir, name),
  );
  const execute = process.argv.includes("--execute");
  if (
    execute &&
    (process.argv.includes("--plan") || process.argv.includes("--dry-run"))
  ) {
    throw new Error("--execute cannot be combined with --plan or --dry-run");
  }
  console.log(
    JSON.stringify(
      await initializeSqlFiles([...files, ...extraFiles], execute),
      null,
      2,
    ),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  runInitializationCli().catch(() => {
    console.error(
      "数据库初始化失败，请检查 SQL、权限、连接变量与 TLS 配置；连接凭据不输出到日志。",
    );
    process.exitCode = 1;
  });
}
