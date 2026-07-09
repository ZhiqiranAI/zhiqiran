/// <reference types="node" />

import {
  applyMigrationDirectory,
  createMigrationId,
  listSqlMigrationFiles,
} from "@zhiqiran/db-schema/scripts/apply-migrations";

import { resolvePrimaryMigrationTargets } from "./config";

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function applyTarget(
  input: ReturnType<typeof resolvePrimaryMigrationTargets>[number],
  databaseUrl: string | undefined,
  dryRun: boolean,
) {
  if (!databaseUrl) {
    if (!dryRun) {
      throw new Error("缺少 DATABASE_URL，无法执行应用层数据库迁移。");
    }

    const files = await listSqlMigrationFiles(input.migrationsDir);
    return files.map((fileName) => ({
      id: createMigrationId(input.namespace, fileName),
      fileName,
      namespace: input.namespace,
      status: "pending" as const,
    }));
  }

  return applyMigrationDirectory({
    databaseUrl,
    migrationsDir: input.migrationsDir,
    namespace: input.namespace,
    dryRun,
  });
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const databaseUrl = parseArg("--database-url") ?? process.env.DATABASE_URL;
  const targets = resolvePrimaryMigrationTargets();
  const results = [];

  for (const target of targets) {
    const records = await applyTarget(target, databaseUrl, dryRun);
    results.push({
      scope: target.scope,
      namespace: target.namespace,
      migrationsDir: target.migrationsDir,
      total: records.length,
      records,
    });
  }

  console.log(
    JSON.stringify(
      {
        dryRun,
        databaseReady: Boolean(databaseUrl),
        totalScopes: results.length,
        results,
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
