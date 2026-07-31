import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { createPlatformRelationalSqlExecutor } from "@zhiqiran/platform/relational-bootstrap";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(scriptDir, "..", "..");
const workspaceRoot = resolve(projectRoot, "..", "..", "..");

async function readSql(filePath: string) {
  return readFile(filePath, "utf8");
}

async function main() {
  const sqlFiles = [
    resolve(
      workspaceRoot,
      "zhiqiran-shared/packages/db-schema/migrations/0015_core_auth_sso_foundation.sql",
    ),
    resolve(
      workspaceRoot,
      "zhiqiran-shared/packages/db-schema/migrations/0015_core_auth_gateway_sessions.sql",
    ),
    resolve(scriptDir, "sql/001_auth_audit_events.sql"),
  ];

  const executor = await createPlatformRelationalSqlExecutor();

  for (const filePath of sqlFiles) {
    const sql = await readSql(filePath);
    console.info(`[auth-foundation] applying ${filePath}`);
    await executor.execute(sql);
  }

  console.info("[auth-foundation] auth tables are ready");
}

main().catch((error) => {
  console.error("[auth-foundation] failed", error);
  process.exitCode = 1;
});
