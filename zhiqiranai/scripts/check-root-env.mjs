import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentFilePath = fileURLToPath(import.meta.url)
const scriptsDir = path.dirname(currentFilePath)
const workspaceRoot = path.resolve(scriptsDir, '..')
const rootEnvExamplePath = path.join(workspaceRoot, '.env.example')
const rootEnvLocalPath = path.join(workspaceRoot, '.env.local')

const appScopedEnvPaths = [
  path.join(workspaceRoot, 'apps', 'api', '.env.local'),
  path.join(workspaceRoot, 'apps', 'zhiqishu', '.env.local'),
  path.join(workspaceRoot, 'apps', 'www', '.env.local'),
]

function relativePath(filePath) {
  return path.relative(workspaceRoot, filePath) || '.'
}

if (!fs.existsSync(rootEnvLocalPath)) {
  console.error('[env:check] 缺少根目录环境文件 `.env.local`。')
  console.error(
    `[env:check] 请先在 \`${relativePath(workspaceRoot)}\` 根目录执行：`,
  )
  console.error('[env:check]   cp .env.example .env.local')
  console.error(
    `[env:check] 模板位置：${relativePath(rootEnvExamplePath)}`,
  )
  process.exit(1)
}

const redundantAppEnvFiles = appScopedEnvPaths.filter((filePath) =>
  fs.existsSync(filePath),
)

if (redundantAppEnvFiles.length > 0) {
  console.warn(
    '[env:check] 检测到 apps/* 下仍存在局部 `.env.local`，当前工作流只读取根目录环境文件：',
  )
  for (const filePath of redundantAppEnvFiles) {
    console.warn(`[env:check]   - ${relativePath(filePath)}`)
  }
}

console.log(
  `[env:check] 已检测到根目录环境文件：${relativePath(rootEnvLocalPath)}`,
)
