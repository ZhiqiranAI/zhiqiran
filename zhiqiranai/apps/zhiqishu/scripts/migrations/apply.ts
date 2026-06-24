/// <reference types="node" />

import { runApplyMigrationsCli } from '@zhiqiran/db-schema/scripts/apply-migrations'

import {
  resolveZhiqishuMigrationsDir,
  ZHIQISHU_MIGRATION_NAMESPACE,
} from './config'

runApplyMigrationsCli({
  defaultNamespace: ZHIQISHU_MIGRATION_NAMESPACE,
  defaultMigrationsDir: resolveZhiqishuMigrationsDir(),
}).catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
