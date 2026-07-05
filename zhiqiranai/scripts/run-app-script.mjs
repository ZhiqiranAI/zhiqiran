import fs from 'node:fs'
import { spawn } from 'node:child_process'
import path from 'node:path'

import {
  getAppKeys,
  getAppTarget,
  workspaceRoot,
} from './app-script-targets.mjs'

const appKey = process.argv[2]
const scriptName = process.argv[3]
const forwardedArgs = process.argv.slice(4).filter((arg, index) => {
  return !(index === 0 && arg === '--')
})

if (!appKey || !scriptName) {
  console.error('[app-script] 用法：node ./scripts/run-app-script.mjs <app> <script> [...args]')
  process.exit(1)
}

const target = getAppTarget(appKey)
if (!target) {
  console.error(
    `[app-script] 不支持的应用目标 \`${appKey}\`。当前可选值：${getAppKeys().join(
      ', ',
    )}`,
  )
  process.exit(1)
}

if (!target.allowedScripts.has(scriptName)) {
  console.error(
    `[app-script] \`${appKey}\` 不支持脚本 \`${scriptName}\`。当前可选值：${Array.from(
      target.allowedScripts,
    ).join(', ')}`,
  )
  process.exit(1)
}

const packageJsonPath = path.join(target.cwd, 'package.json')
if (!fs.existsSync(packageJsonPath)) {
  const reservationMessage = target.reserved
    ? `这是预留入口。${target.reservedReason ?? ''}`.trim()
    : '目标应用缺少 package.json。'
  console.error(
    `[app-script] ${target.displayName} 当前尚未启用根级脚本转发。${reservationMessage}`,
  )
  console.error(
    `[app-script] 目录：${path.relative(workspaceRoot, target.cwd)}`,
  )
  process.exit(1)
}

const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'))
if (!packageJson.scripts?.[scriptName]) {
  console.error(`[app-script] ${appKey} 未定义脚本 \`${scriptName}\``)
  process.exit(1)
}

console.log(
  `[app-script] 执行 ${appKey} -> ${scriptName} (${path.relative(
    workspaceRoot,
    target.cwd,
  )})`,
)

const child = spawn('pnpm', [scriptName, ...forwardedArgs], {
  cwd: target.cwd,
  stdio: 'inherit',
  env: process.env,
})

child.on('exit', (code, signal) => {
  if (signal) {
    console.error(`[app-script] ${appKey} 被信号 ${signal} 中断。`)
    process.exit(1)
  }

  process.exit(code ?? 0)
})
