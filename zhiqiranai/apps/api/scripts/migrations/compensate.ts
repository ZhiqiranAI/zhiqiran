/// <reference types="node" />

import {
  applyMigrationDirectory,
  createMigrationId,
  listSqlMigrationFiles,
} from "@zhiqiran/db-schema/scripts/apply-migrations";

import { resolveCompensationTarget } from "./config";

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const databaseUrl = parseArg("--database-url") ?? process.env.DATABASE_URL;
  const target = resolveCompensationTarget();

  let records;
  if (!databaseUrl) {
    if (!dryRun) {
      throw new Error("缺少 DATABASE_URL，无法执行补偿迁移。");
    }

    const files = await listSqlMigrationFiles(target.migrationsDir);
    records = files.map((fileName) => ({
      id: createMigrationId(target.namespace, fileName),
      fileName,
      namespace: target.namespace,
      status: "pending" as const,
    }));
  } else {
    records = await applyMigrationDirectory({
      databaseUrl,
      migrationsDir: target.migrationsDir,
      namespace: target.namespace,
      dryRun,
    });
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        databaseReady: Boolean(databaseUrl),
        scope: target.scope,
        namespace: target.namespace,
        migrationsDir: target.migrationsDir,
        total: records.length,
        records,
      },
      null,
      2,
    ),
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
