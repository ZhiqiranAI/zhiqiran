import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import postgres from "postgres";

import { SHARED_SCHEMA_NAMESPACE } from "../manifest";

export interface ApplyMigrationDirectoryOptions {
  databaseUrl: string;
  migrationsDir: string;
  namespace: string;
  dryRun?: boolean;
  logger?: Pick<Console, "log">;
}

export interface AppliedMigrationRecord {
  id: string;
  fileName: string;
  namespace: string;
  status: "applied" | "skipped" | "pending";
}

export async function ensureSchemaMigrationsTable(sql: postgres.Sql) {
  await sql`
    create table if not exists public.schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    )
  `;
}

export async function getAppliedMigrationIds(sql: postgres.Sql) {
  const rows = await sql<{ id: string }[]>`select id from public.schema_migrations`;
  return new Set(rows.map((row) => row.id));
}

export function createMigrationId(namespace: string, fileName: string) {
  return `${namespace}:${fileName}`;
}

export async function listSqlMigrationFiles(migrationsDir: string) {
  try {
    const entries = await fs.readdir(migrationsDir);
    return entries.filter((entry) => entry.endsWith(".sql")).sort();
  } catch {
    return [];
  }
}

export async function applyMigrationDirectory(
  options: ApplyMigrationDirectoryOptions,
) {
  const files = await listSqlMigrationFiles(options.migrationsDir);
  const logger = options.logger ?? console;

  if (files.length === 0) {
    logger.log(`[${options.namespace}] 未发现迁移文件，跳过执行。`);
    return [] satisfies AppliedMigrationRecord[];
  }

  const sql = postgres(options.databaseUrl, {
    prepare: false,
    max: 1,
  });

  try {
    await ensureSchemaMigrationsTable(sql);
    const applied = await getAppliedMigrationIds(sql);
    const records: AppliedMigrationRecord[] = [];

    for (const fileName of files) {
      const migrationId = createMigrationId(options.namespace, fileName);
      if (applied.has(migrationId)) {
        logger.log(`[${options.namespace}] 已跳过 ${fileName}`);
        records.push({
          id: migrationId,
          fileName,
          namespace: options.namespace,
          status: "skipped",
        });
        continue;
      }

      if (options.dryRun) {
        logger.log(`[${options.namespace}] 待执行 ${fileName}`);
        records.push({
          id: migrationId,
          fileName,
          namespace: options.namespace,
          status: "pending",
        });
        continue;
      }

      const filePath = path.join(options.migrationsDir, fileName);
      const content = await fs.readFile(filePath, "utf8");

      await sql.begin(async (tx) => {
        await tx.unsafe(content);
        await tx`
          insert into public.schema_migrations (id)
          values (${migrationId})
          on conflict (id) do nothing
        `;
      });

      logger.log(`[${options.namespace}] 已应用 ${fileName}`);
      records.push({
        id: migrationId,
        fileName,
        namespace: options.namespace,
        status: "applied",
      });
    }

    return records;
  } finally {
    await sql.end();
  }
}

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

export function resolveDefaultMigrationsDir() {
  const currentFilePath = fileURLToPath(import.meta.url);
  const currentDir = path.dirname(currentFilePath);
  return path.resolve(currentDir, "..", "migrations");
}

export async function runApplyMigrationsCli(input: {
  defaultNamespace?: string;
  defaultMigrationsDir?: string;
} = {}) {
  const migrationsDir =
    parseArg("--dir") ?? input.defaultMigrationsDir ?? resolveDefaultMigrationsDir();
  const namespace =
    parseArg("--namespace") ?? input.defaultNamespace ?? SHARED_SCHEMA_NAMESPACE;
  const dryRun = process.argv.includes("--dry-run");
  const databaseUrl = parseArg("--database-url") ?? process.env.DATABASE_URL;

  if (!databaseUrl) {
    if (!dryRun) {
      throw new Error("缺少 DATABASE_URL，无法执行数据库迁移。");
    }

    const files = await listSqlMigrationFiles(migrationsDir);
    const records: AppliedMigrationRecord[] = files.map((fileName) => ({
      id: createMigrationId(namespace, fileName),
      fileName,
      namespace,
      status: "pending",
    }));

    console.log(
      JSON.stringify(
        {
          namespace,
          migrationsDir,
          dryRun,
          total: records.length,
          records,
        },
        null,
        2,
      ),
    );
    return;
  }

  const records = await applyMigrationDirectory({
    databaseUrl,
    migrationsDir,
    namespace,
    dryRun,
  });

  console.log(
    JSON.stringify(
      {
        namespace,
        migrationsDir,
        dryRun,
        total: records.length,
        records,
      },
      null,
      2,
    ),
  );
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runApplyMigrationsCli().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
