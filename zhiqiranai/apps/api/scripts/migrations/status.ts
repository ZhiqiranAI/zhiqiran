/// <reference types="node" />

import {
  createMigrationId,
  listSqlMigrationFiles,
} from "@zhiqiran/db-schema/scripts/apply-migrations";
import { getMigrationStatus } from "@zhiqiran/db-schema/scripts/status-migrations";

import { resolvePrimaryMigrationTargets } from "./config";

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function getTargetStatus(
  input: ReturnType<typeof resolvePrimaryMigrationTargets>[number],
  databaseUrl: string | undefined,
) {
  if (!databaseUrl) {
    const files = await listSqlMigrationFiles(input.migrationsDir);
    return files.map((fileName) => ({
      fileName,
      migrationId: createMigrationId(input.namespace, fileName),
      applied: null,
    }));
  }

  return getMigrationStatus({
    databaseUrl,
    migrationsDir: input.migrationsDir,
    namespace: input.namespace,
  });
}

async function main() {
  const databaseUrl = parseArg("--database-url") ?? process.env.DATABASE_URL;
  const targets = resolvePrimaryMigrationTargets();
  const results = [];

  for (const target of targets) {
    const status = await getTargetStatus(target, databaseUrl);
    results.push({
      scope: target.scope,
      namespace: target.namespace,
      migrationsDir: target.migrationsDir,
      total: status.length,
      requiresDatabase: Boolean(databaseUrl),
      status,
    });
  }

  console.log(
    JSON.stringify(
      {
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
