import { spawn } from 'node:child_process'
import path from 'node:path'
import {
  getDevAppTargets,
  workspaceRoot,
} from './app-script-targets.mjs'

const devTargets = getDevAppTargets()
const appConfigs = Object.fromEntries(
  devTargets.map((target) => [
    target.key,
    {
      cwd: target.cwd,
      port: target.devPort,
      displayName: target.displayName,
    },
  ]),
)
const allowedTargets = Object.keys(appConfigs)

const requestedTarget = process.argv[2] ?? 'all'
const targets =
  requestedTarget === 'all'
    ? Object.keys(appConfigs)
    : requestedTarget.split(',').map((item) => item.trim()).filter(Boolean)

if (targets.length === 0) {
  console.error(`[dev] 未指定可启动目标。可选值：all, ${allowedTargets.join(', ')}`)
  process.exit(1)
}

const invalidTargets = targets.filter((target) => !(target in appConfigs))
if (invalidTargets.length > 0) {
  console.error(
    `[dev] 存在无效目标：${invalidTargets.join(', ')}。可选值：all, ${allowedTargets.join(', ')}`,
  )
  process.exit(1)
}

const children = []
let shuttingDown = false

function stopAllChildren(signal = 'SIGTERM') {
  if (shuttingDown) {
    return
  }

  shuttingDown = true
  for (const child of children) {
    if (!child.killed) {
      child.kill(signal)
    }
  }
}

for (const target of targets) {
  const config = appConfigs[target]
  console.log(
    `[dev] 启动 ${config.displayName}，目录：${path.relative(
      workspaceRoot,
      config.cwd,
    )}，端口：${config.port}`,
  )

  const child = spawn('pnpm', ['dev'], {
    cwd: config.cwd,
    stdio: 'inherit',
    env: process.env,
  })

  children.push(child)

  child.on('exit', (code, signal) => {
    if (shuttingDown) {
      return
    }

    if (signal) {
      console.error(`[dev] ${target} 被信号 ${signal} 终止。`)
      stopAllChildren()
      process.exit(1)
    }

    if ((code ?? 0) !== 0) {
      console.error(`[dev] ${target} 异常退出，退出码：${code ?? 1}`)
      stopAllChildren()
      process.exit(code ?? 1)
    }
  })
}

process.on('SIGINT', () => {
  stopAllChildren('SIGINT')
  process.exit(0)
})

process.on('SIGTERM', () => {
  stopAllChildren('SIGTERM')
  process.exit(0)
})
