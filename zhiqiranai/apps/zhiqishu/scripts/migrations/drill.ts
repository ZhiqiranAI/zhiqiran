/// <reference types="node" />

import {
  createMigrationId,
  listSqlMigrationFiles,
} from '@zhiqiran/db-schema/scripts/apply-migrations'

import {
  resolveZhiqishuCompensationsDir,
  resolveZhiqishuMigrationsDir,
  ZHIQISHU_COMPENSATION_NAMESPACE,
  ZHIQISHU_MIGRATION_NAMESPACE,
} from './config'

function parseArg(flag: string) {
  const index = process.argv.indexOf(flag)
  return index >= 0 ? process.argv[index + 1] : undefined
}

async function buildDirectoryStatus(input: {
  namespace: string
  dir: string
}) {
  const files = await listSqlMigrationFiles(input.dir)
  const records = files.map((fileName) => {
    const migrationId = createMigrationId(input.namespace, fileName)

    return {
      fileName,
      migrationId,
      applied: null,
      status: 'pending',
    }
  })

  return {
    namespace: input.namespace,
    dir: input.dir,
    total: records.length,
    pending: records.filter((item) => item.status === 'pending').length,
    applied: 0,
    records,
  }
}

async function main() {
  const databaseUrl = parseArg('--database-url') ?? process.env.DATABASE_URL

  const primary = await buildDirectoryStatus({
    namespace: ZHIQISHU_MIGRATION_NAMESPACE,
    dir: resolveZhiqishuMigrationsDir(),
  })
  const compensation = await buildDirectoryStatus({
    namespace: ZHIQISHU_COMPENSATION_NAMESPACE,
    dir: resolveZhiqishuCompensationsDir(),
  })

  console.log(
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        databaseReady: Boolean(databaseUrl),
        drillReady: primary.total > 0,
        primary,
        compensation,
        recommendedCommands: databaseUrl
          ? [
              'pnpm migrations:status',
              'pnpm migrations:apply -- --dry-run',
              'pnpm migrations:apply',
              'pnpm migrations:compensate -- --dry-run',
              'pnpm migrations:compensate',
              'pnpm migrations:status',
            ]
          : [
              'pnpm migrations:status',
              'pnpm migrations:apply -- --dry-run',
              'pnpm migrations:compensate -- --dry-run',
            ],
      },
      null,
      2,
    ),
  )
}

main().catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
