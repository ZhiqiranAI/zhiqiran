import path from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

import { SHARED_SCHEMA_NAMESPACE } from "../manifest";
import {
  createMigrationId,
  ensureSchemaMigrationsTable,
  getAppliedMigrationIds,
  listSqlMigrationFiles,
} from "./apply-migrations";

export async function getMigrationStatus(input: {
  databaseUrl: string;
  migrationsDir: string;
  namespace: string;
}) {
  const files = await listSqlMigrationFiles(input.migrationsDir);
  const sql = postgres(input.databaseUrl, {
    prepare: false,
    max: 1,
  });

  try {
    await ensureSchemaMigrationsTable(sql);
    const appliedIds = await getAppliedMigrationIds(sql);

    return files.map((fileName) => {
      const migrationId = createMigrationId(input.namespace, fileName);
      return {
        fileName,
        migrationId,
        applied: appliedIds.has(migrationId),
      };
    });
  } finally {
    await sql.end();
  }
}

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

export function resolveDefaultStatusMigrationsDir() {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);
  return path.resolve(currentDir, "..", "migrations");
}

export async function runMigrationStatusCli(input: {
  defaultNamespace?: string;
  defaultMigrationsDir?: string;
} = {}) {
  const databaseUrl = parseArg("--database-url") ?? process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("缺少 DATABASE_URL，无法查询迁移状态。");
  }

  const migrationsDir =
    parseArg("--dir") ??
    input.defaultMigrationsDir ??
    resolveDefaultStatusMigrationsDir();
  const namespace =
    parseArg("--namespace") ?? input.defaultNamespace ?? SHARED_SCHEMA_NAMESPACE;
  const status = await getMigrationStatus({
    databaseUrl,
    migrationsDir,
    namespace,
  });

  console.log(
    JSON.stringify(
      {
        namespace,
        migrationsDir,
        total: status.length,
        status,
      },
      null,
      2,
    ),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runMigrationStatusCli().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
