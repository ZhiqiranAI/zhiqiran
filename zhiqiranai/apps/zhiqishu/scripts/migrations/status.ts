/// <reference types="node" />

import {
  createMigrationId,
  listSqlMigrationFiles,
} from '@zhiqiran/db-schema/scripts/apply-migrations'
import { runMigrationStatusCli } from '@zhiqiran/db-schema/scripts/status-migrations'

import {
  resolveZhiqishuMigrationsDir,
  ZHIQISHU_MIGRATION_NAMESPACE,
} from './config'

async function main() {
  const migrationsDir = resolveZhiqishuMigrationsDir()

  if (!process.env.DATABASE_URL) {
    const files = await listSqlMigrationFiles(migrationsDir)
    console.log(
      JSON.stringify(
        {
          namespace: ZHIQISHU_MIGRATION_NAMESPACE,
          migrationsDir,
          total: files.length,
          requiresDatabase: false,
          status: files.map((fileName: string) => ({
            fileName,
            migrationId: createMigrationId(
              ZHIQISHU_MIGRATION_NAMESPACE,
              fileName,
            ),
            applied: null,
          })),
        },
        null,
        2,
      ),
    )
    return
  }

  await runMigrationStatusCli({
    defaultNamespace: ZHIQISHU_MIGRATION_NAMESPACE,
    defaultMigrationsDir: migrationsDir,
  })
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
