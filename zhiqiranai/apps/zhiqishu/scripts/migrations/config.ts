/// <reference types="node" />

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const ZHIQISHU_MIGRATION_NAMESPACE = '@zhiqiranai/zhiqishu'
export const ZHIQISHU_COMPENSATION_NAMESPACE =
  '@zhiqiranai/zhiqishu-compensation'

function resolveWorkspaceRootDir() {
  const currentFilePath = fileURLToPath(import.meta.url)
  const currentDir = path.dirname(currentFilePath)
  return path.resolve(currentDir, '..', '..', '..', '..')
}

function parseEnvFile(content: string) {
  const entries = new Map<string, string>()

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) {
      continue
    }

    const match = rawLine.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/)
    if (!match) {
      continue
    }

    const [, key, rawValue] = match
    let value = rawValue

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    } else {
      value = value.replace(/\s+#.*$/, '')
    }

    entries.set(key, value)
  }

  return entries
}

function loadWorkspaceRootEnv() {
  const workspaceRootDir = resolveWorkspaceRootDir()
  const mode = process.env.NODE_ENV?.trim() || 'development'
  const envFiles = [
    '.env',
    '.env.local',
    `.env.${mode}`,
    `.env.${mode}.local`,
  ]
  const lockedKeys = new Set(Object.keys(process.env))

  for (const fileName of envFiles) {
    const filePath = path.join(workspaceRootDir, fileName)
    if (!fs.existsSync(filePath)) {
      continue
    }

    const entries = parseEnvFile(fs.readFileSync(filePath, 'utf8'))
    for (const [key, value] of entries) {
      if (lockedKeys.has(key)) {
        continue
      }

      process.env[key] = value
    }
  }
}

loadWorkspaceRootEnv()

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
