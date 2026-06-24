/// <reference types="node" />

import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ZHIQISHU_MIGRATION_NAMESPACE = '@zhiqiranai/zhiqishu'
export const ZHIQISHU_COMPENSATION_NAMESPACE =
  '@zhiqiranai/zhiqishu-compensation'

export function resolveZhiqishuMigrationsDir() {
  const currentFilePath = fileURLToPath(import.meta.url)
  const currentDir = path.dirname(currentFilePath)
  return path.resolve(currentDir, '..', '..', 'migrations')
}

export function resolveZhiqishuCompensationsDir() {
  const currentFilePath = fileURLToPath(import.meta.url)
  const currentDir = path.dirname(currentFilePath)
  return path.resolve(currentDir, '..', '..', 'migrations', 'compensations')
}
