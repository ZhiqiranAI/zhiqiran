/// <reference types="node" />

import { runApplyMigrationsCli } from '@zhiqiran/db-schema/scripts/apply-migrations'

import {
  resolveZhiqishuCompensationsDir,
  ZHIQISHU_COMPENSATION_NAMESPACE,
} from './config'

runApplyMigrationsCli({
  defaultNamespace: ZHIQISHU_COMPENSATION_NAMESPACE,
  defaultMigrationsDir: resolveZhiqishuCompensationsDir(),
}).catch((error: unknown) => {
  console.error(error)
  process.exit(1)
})
