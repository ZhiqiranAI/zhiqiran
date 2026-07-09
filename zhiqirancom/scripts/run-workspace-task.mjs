import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import {
  getRootTaskTargets,
  workspaceRoot,
} from './app-script-targets.mjs'

const task = process.argv[2]
const requestedTarget = process.argv[3] ?? 'all'
const targets = getRootTaskTargets()
const allowedTargets = targets.map((target) => target.key)

if (!task) {
  console.error('[workspace-task] 缺少任务名。可选值：build, check, test, clean')
  process.exit(1)
}

if (!['build', 'check', 'test', 'clean'].includes(task)) {
  console.error(
    `[workspace-task] 不支持的任务 \`${task}\`。可选值：build, check, test, clean`,
  )
  process.exit(1)
}

const selectedTargets =
  requestedTarget === 'all'
    ? targets
    : requestedTarget
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean)
        .map((targetKey) => {
          const target = targets.find((item) => item.key === targetKey)
          if (!target) {
            console.error(
              `[workspace-task] 不支持的目标 \`${targetKey}\`。可选值：all, ${allowedTargets.join(', ')}`,
            )
            process.exit(1)
          }
          return target
        })

function readPackageScripts(packageDir) {
  const packageJsonPath = path.join(packageDir, 'package.json')
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
  return packageJson.scripts ?? {}
}

function removePath(target, relativePath) {
  const absolutePath = path.join(target.cwd, relativePath)
  if (!fs.existsSync(absolutePath)) {
    return false
  }

  fs.rmSync(absolutePath, { recursive: true, force: true })
  console.log(
    `[workspace-task] 已清理 ${target.name} -> ${path.relative(
      workspaceRoot,
      absolutePath,
    )}`,
  )
  return true
}

async function runTaskInTarget(target) {
  if (task === 'clean') {
    let cleaned = false
    for (const relativePath of target.cleanPaths ?? []) {
      cleaned = removePath(target, relativePath) || cleaned
    }

    if (!cleaned) {
      console.log(`[workspace-task] 跳过 ${target.name}，未发现可清理产物。`)
    }
    return
  }

  const scripts = readPackageScripts(target.cwd)
  if (!scripts[task]) {
    console.log(`[workspace-task] 跳过 ${target.name}，未定义 \`${task}\` 脚本。`)
    return
  }

  console.log(
    `[workspace-task] 执行 ${target.name} -> ${task} (${path.relative(
      workspaceRoot,
      target.cwd,
    )})`,
  )

  await new Promise((resolve, reject) => {
    const child = spawn('pnpm', [task], {
      cwd: target.cwd,
      stdio: 'inherit',
      env: process.env,
    })

    child.on('exit', (code, signal) => {
      if (signal) {
        reject(
          new Error(`[workspace-task] ${target.name} 被信号 ${signal} 中断。`),
        )
        return
      }

      if ((code ?? 0) !== 0) {
        reject(
          new Error(
            `[workspace-task] ${target.name} 执行 ${task} 失败，退出码：${code ?? 1}`,
          ),
        )
        return
      }

      resolve(undefined)
    })
  })
}

if (task === 'clean') {
  removePath(
    { name: 'workspace-root', cwd: workspaceRoot },
    '.turbo',
  )
}

for (const target of selectedTargets) {
  // Shared packages go first so apps consume the latest built output.
  await runTaskInTarget(target)
}

console.log(`[workspace-task] 根任务 ${task} 已完成。`)
