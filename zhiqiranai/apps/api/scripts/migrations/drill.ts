/// <reference types="node" />

import {
  createMigrationId,
  listSqlMigrationFiles,
} from "@zhiqiran/db-schema/scripts/apply-migrations";

import {
  resolveCompensationTarget,
  resolvePrimaryMigrationTargets,
} from "./config";

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function buildDirectoryStatus(input: {
  scope: string;
  namespace: string;
  dir: string;
}) {
  const files = await listSqlMigrationFiles(input.dir);
  const records = files.map((fileName) => ({
    fileName,
    migrationId: createMigrationId(input.namespace, fileName),
    applied: null,
    status: "pending",
  }));

  return {
    scope: input.scope,
    namespace: input.namespace,
    dir: input.dir,
    total: records.length,
    pending: records.length,
    applied: 0,
    records,
  };
}

async function main() {
  const primaryTargets = resolvePrimaryMigrationTargets();
  const compensationScope = parseArg("--compensation-scope");
  const compensation = compensationScope
    ? await buildDirectoryStatus({
        scope: compensationScope,
        namespace: resolveCompensationTarget(compensationScope).namespace,
        dir: resolveCompensationTarget(compensationScope).migrationsDir,
      })
    : null;

  const primary = await Promise.all(
    primaryTargets.map((target) =>
      buildDirectoryStatus({
        scope: target.scope,
        namespace: target.namespace,
        dir: target.migrationsDir,
      }),
    ),
  );

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        databaseReady: Boolean(
          parseArg("--database-url") ?? process.env.DATABASE_URL,
        ),
        primary,
        compensation,
        recommendedCommands: [
          "pnpm db-schema:migrations:status",
          "pnpm db-schema:migrations:apply -- --dry-run",
          "pnpm db:migrations:status:api -- --scope zhiqishu",
          "pnpm db:migrations:apply:api -- --scope zhiqishu --dry-run",
          "pnpm db:migrations:status:api -- --scope zhiqiwen",
          "pnpm db:migrations:apply:api -- --scope zhiqiwen --dry-run",
        ],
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
