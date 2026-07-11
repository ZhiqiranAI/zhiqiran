import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { callTextModel, isAiConfigured } from '@zhiqiran/mvp-ai-adapters'
import type { GeoGebraRuntimeError, RepairGeoGebraRequest } from '@zhiqiran/mvp-protocol'
import {
  extractRelevantLabel,
  isGeoGebraPresentationCommand,
  parseGeoGebraCommands,
  sanitizeGeoGebraScript,
} from './runtime-shared'

type RepairPayload = {
  script: string
  caption?: string
}

export const GEOGEBRA_STANDARD_REFERENCE_DIRECTORY =
  '/Users/anray/Documents/zhiqiran-mvp/Skills/multi-chart-draw-skills-main/references'
const MAX_SAFE_REPAIR_COMMANDS = 24
const GEOGEBRA_STANDARD_REFERENCE_FILE = resolve(
  GEOGEBRA_STANDARD_REFERENCE_DIRECTORY,
  'geogebra-guide.md',
)

const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const DEBUG_SESSION_ID = 'geogebra-stuck-validating'
let geogebraReferenceCache: string | null | undefined

async function reportDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  await fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: 'post-fix',
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {})
}

function summarizeScript(script: string) {
  const commands = parseGeoGebraCommands(script)
  return {
    commandCount: commands.length,
    firstCommands: commands.slice(0, 6).map((item) => item.command),
    lastCommands: commands.slice(-3).map((item) => item.command),
  }
}

export async function repairGeoGebraScript(
  input: RepairGeoGebraRequest,
): Promise<{ script: string; caption?: string }> {
  const normalizedScript = normalizeGeoGebraScript(input.script)
  const runtimeErrors = normalizeRuntimeErrors(input, normalizedScript)

  await reportDebugEvent({
    hypothesisId: 'H2',
    location: 'geogebra-skill/index.ts:42',
    msg: '[DEBUG] repairGeoGebraScript entered',
    data: {
      title: input.title,
      failedCommand: input.failure.failedCommand,
      attempt: input.failure.attempt,
      runtimeErrorCount: runtimeErrors.length,
      aiConfigured: isAiConfigured(),
      inputScriptSummary: summarizeScript(normalizedScript),
        failureMessage: input.failure.message,
    },
  })

  const deterministicRepair = applyDeterministicGeoGebraRepair(normalizedScript, runtimeErrors)
  if (deterministicRepair && deterministicRepair !== normalizedScript) {
    await reportDebugEvent({
      hypothesisId: 'H2',
      location: 'geogebra-skill/index.ts:56',
      msg: '[DEBUG] repairGeoGebraScript using deterministic repair',
      data: {
        failedCommand: input.failure.failedCommand,
        runtimeErrorCount: runtimeErrors.length,
        repairedScriptSummary: summarizeScript(deterministicRepair),
      },
    })

    return {
      script: deterministicRepair,
      caption: '已根据真实运行时错误做最小修复，并准备重新验证该脚本。',
    }
  }

  if (!isAiConfigured()) {
    await reportDebugEvent({
      hypothesisId: 'H2',
      location: 'geogebra-skill/index.ts:70',
      msg: '[DEBUG] repairGeoGebraScript returned sanitized script without AI',
      data: {
        failedCommand: input.failure.failedCommand,
        inputScriptSummary: summarizeScript(normalizedScript),
      },
    })

    return {
      script: normalizedScript,
      caption: '已按 GeoGebra 运行规则清洗脚本，但当前未配置 AI 修复模型。',
    }
  }

  const raw = await callTextModel({
    system: createRepairSystemPrompt(),
    user: buildRepairUserPrompt(input, runtimeErrors, normalizedScript),
    temperature: 0.1,
  })

  await reportDebugEvent({
    hypothesisId: 'H2',
    location: 'geogebra-skill/index.ts:88',
    msg: '[DEBUG] repair model raw response received',
    data: {
      rawPreview: raw.slice(0, 320),
      inputScriptSummary: summarizeScript(normalizedScript),
    },
  })

  const parsed = extractRepairPayload(raw)
  if (!parsed?.script?.trim()) {
    await reportDebugEvent({
      hypothesisId: 'H2',
      location: 'geogebra-skill/index.ts:98',
      msg: '[DEBUG] repair model returned invalid payload',
      data: {
        rawPreview: raw.slice(0, 320),
        inputScriptSummary: summarizeScript(normalizedScript),
      },
    })

    return {
      script: normalizedScript,
      caption: '修复模型未返回有效脚本，已保留清洗后的原脚本。',
    }
  }

  const repairedScript = removeUnsupportedCommands(normalizeGeoGebraScript(parsed.script))

  await reportDebugEvent({
    hypothesisId: 'H2',
    location: 'geogebra-skill/index.ts:115',
    msg: '[DEBUG] repair model parsed successfully',
    data: {
      scriptPreview: repairedScript.slice(0, 320),
      hasCaption: Boolean(parsed.caption),
      commandCount: countGeoCommands(repairedScript),
      repairedScriptSummary: summarizeScript(repairedScript),
    },
  })

  if (countGeoCommands(repairedScript) > MAX_SAFE_REPAIR_COMMANDS) {
    await reportDebugEvent({
      hypothesisId: 'H2',
      location: 'geogebra-skill/index.ts:126',
      msg: '[DEBUG] repair model output too long, keeping sanitized original',
      data: {
        commandCount: countGeoCommands(repairedScript),
        repairedScriptSummary: summarizeScript(repairedScript),
      },
    })

    return {
      script: normalizedScript,
      caption: '修复模型返回的脚本过长，已保留清洗后的原脚本等待下一轮真实验证。',
    }
  }

  return {
    script: repairedScript,
    caption: parsed.caption,
  }
}

export function normalizeGeoGebraScript(script: string): string {
  return sanitizeGeoGebraScript(script)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n')
}

function createRepairSystemPrompt(): string {
  return `
你是知其然的 GeoGebra 脚本修复助手。
你会收到用户问题、大纲摘要、图形标题、图形意图、当前脚本，以及真实运行时错误列表。
你的任务是输出一个可以在浏览器内逐行调用 evalCommand 执行的修复后脚本。

只允许输出 JSON：
{
  "script": "string",
  "caption": "string"
}

规则：
1. 只能输出 JSON，不要 markdown，不要解释。
2. script 必须是纯 GeoGebra 命令字符串，每行一条命令。
3. 对象名必须使用 ASCII 标识符，不要使用中文对象名、希腊字母对象名、空格对象名。
4. 优先使用基础稳定命令：点、线段、直线、圆、多边形、函数、Slider、Text、交点、关键点。
5. 不要依赖未定义变量；引用对象前必须先创建它。
6. 不要使用 Vertex(y) 这类捷径写法，优先显式写出点坐标、函数表达式和对象依赖。
7. 当前执行环境会逐行调用 evalCommand。不要输出 NumberLine(...)。
8. Button 不能带脚本参数；Checkbox(...)、SetValue(...) 在当前环境里高风险，除非绝对必要否则不要使用。
9. SetColor(...)、SetCaption(...)、ShowAxis(...)、ShowGrid(...) 这类展示命令如果不影响数学含义，可以省略。
10. 修复后的 script 必须尽量紧凑，控制在 ${MAX_SAFE_REPAIR_COMMANDS} 条命令以内。
11. 如果原题适合交互，请优先通过 Slider、可拖点、关键点联动来保留交互性，而不是依赖按钮。
12. caption 用一句中文说明修复后图形能帮助用户观察什么。
`.trim()
}

function buildRepairUserPrompt(
  input: RepairGeoGebraRequest,
  runtimeErrors: GeoGebraRuntimeError[],
  normalizedScript: string,
) {
  const referenceSection = buildGeoGebraReferencePrompt(runtimeErrors, normalizedScript)
  return [
    input.question ? `用户问题：${input.question}` : '',
    input.outline ? `大纲摘要：\n${input.outline}` : '',
    `图形标题：${input.title}`,
    input.intent ? `图形意图：${input.intent}` : '',
    `当前脚本：\n${normalizedScript}`,
    `当前第 ${input.failure.attempt} 次修复。`,
    runtimeErrors.length
      ? `真实运行报错：\n${runtimeErrors
          .map((error) => `- 第 ${error.line} 行 ${error.command} -> ${error.message}`)
          .join('\n')}`
      : `失败命令：${input.failure.failedCommand}\n失败说明：${input.failure.message}`,
    referenceSection,
  ]
    .filter(Boolean)
    .join('\n\n')
}

function normalizeRuntimeErrors(
  input: RepairGeoGebraRequest,
  normalizedScript: string,
): GeoGebraRuntimeError[] {
  if (input.runtimeErrors?.length) {
    return input.runtimeErrors
  }

  const fallbackLine = findLineNumberForCommand(normalizedScript, input.failure.failedCommand)
  return [
    {
      line: input.failure.line ?? fallbackLine ?? 0,
      command: input.failure.failedCommand,
      message: input.failure.message,
    },
  ]
}

function applyDeterministicGeoGebraRepair(script: string, runtimeErrors: GeoGebraRuntimeError[]): string | null {
  if (!runtimeErrors.length) {
    return null
  }

  const rootsListRepair = applyRootsListRepair(script, runtimeErrors)
  if (rootsListRepair) {
    return rootsListRepair
  }

  const inlineTextDisplayRepair = applyInlineTextDisplayRepair(script, runtimeErrors)
  if (inlineTextDisplayRepair) {
    return inlineTextDisplayRepair
  }

  const parsedCommands = parseGeoGebraCommands(script)
  const removableLines = new Set<number>()

  for (const error of runtimeErrors) {
    if (error.command === '[已跳过依赖命令]') {
      continue
    }

    const matchedCommand =
      parsedCommands.find((command) => command.line === error.line) ??
      parsedCommands.find((command) => command.command.trim() === error.command.trim())

    if (!matchedCommand) {
      return null
    }

    if (!isRemovableCommand(matchedCommand.command)) {
      return null
    }

    removableLines.add(matchedCommand.line)
  }

  if (!removableLines.size) {
    return null
  }

  const nextScript = parsedCommands
    .filter((command) => !removableLines.has(command.line))
    .map((command) => command.command)
    .join('\n')
    .trim()

  return nextScript || null
}

function isRemovableCommand(command: string): boolean {
  return (
    isGeoGebraPresentationCommand(command) ||
    /\bSetValue\s*\(/.test(command) ||
    /\bSetCaption\s*\(/.test(command) ||
    /\bSetColor\s*\(/.test(command) ||
    /\bShowAxis\s*\(/.test(command) ||
    /\bShowGrid\s*\(/.test(command) ||
    /\bCheckbox\s*\(/.test(command) ||
    /\bNumberLine\s*\(/.test(command) ||
    /\bButton\s*\([^,\n]+,\s*"/.test(command)
  )
}

function removeUnsupportedCommands(script: string): string {
  return parseGeoGebraCommands(script)
    .filter((item) => !hasUnsupportedEvalCommandSyntax(item.command))
    .map((item) => item.command)
    .join('\n')
}

function buildGeoGebraReferencePrompt(
  runtimeErrors: GeoGebraRuntimeError[],
  normalizedScript: string,
): string {
  const reference = readGeoGebraReference()
  if (!reference) {
    return ''
  }

  const commandNames = collectRelevantCommandNames(runtimeErrors, normalizedScript)
  if (!commandNames.length) {
    return ''
  }

  const snippets = commandNames
    .map((commandName) => extractReferenceSnippet(reference, commandName))
    .filter(Boolean)

  if (!snippets.length) {
    return ''
  }

  return `GeoGebra 标准参考片段：\n${snippets.join('\n\n')}`
}

function stripMarkdownJsonFence(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()
}

function findFirstCompleteJsonObject(raw: string): string | null {
  let startIndex = -1
  let depth = 0
  let inString = false
  let escaped = false

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]

    if (inString) {
      if (escaped) {
        escaped = false
        continue
      }

      if (char === '\\') {
        escaped = true
        continue
      }

      if (char === '"') {
        inString = false
      }
      continue
    }

    if (char === '"') {
      inString = true
      continue
    }

    if (char === '{') {
      if (startIndex === -1) {
        startIndex = index
      }
      depth += 1
      continue
    }

    if (char === '}') {
      depth -= 1
      if (depth === 0 && startIndex !== -1) {
        return raw.slice(startIndex, index + 1)
      }
    }
  }

  return null
}

function extractRepairPayload(raw: string): RepairPayload | null {
  const stripped = stripMarkdownJsonFence(raw)
  const candidate = findFirstCompleteJsonObject(stripped) ?? stripped

  try {
    const parsed = JSON.parse(candidate) as RepairPayload
    return parsed?.script?.trim() ? parsed : null
  } catch {
    return null
  }
}

function countGeoCommands(script: string) {
  return parseGeoGebraCommands(script).length
}

function hasUnsupportedEvalCommandSyntax(command: string) {
  return (
    /NumberLine\s*\(/.test(command) ||
    /Button\s*\([^,\n]+,\s*"/.test(command) ||
    /Checkbox\s*\(/.test(command) ||
    /SetValue\s*\(/.test(command)
  )
}

function findLineNumberForCommand(script: string, failedCommand: string) {
  const relevantLabel = extractRelevantLabel(failedCommand)
  const commandMatch = parseGeoGebraCommands(script).find((item) => {
    if (item.command === failedCommand) {
      return true
    }

    if (relevantLabel) {
      return extractRelevantLabel(item.command) === relevantLabel
    }

    return false
  })

  return commandMatch?.line
}

function applyRootsListRepair(script: string, runtimeErrors: GeoGebraRuntimeError[]): string | null {
  const lines = script.split(/\r?\n/)

  for (let index = 0; index < lines.length; index += 1) {
    const sourceLine = lines[index]?.trim()
    const rootsMatch = sourceLine?.match(
      /^([A-Za-z][A-Za-z0-9_]*)\s*=\s*Roots\(\s*([A-Za-z][A-Za-z0-9_]*)\s*\)\s*$/,
    )
    if (!rootsMatch) {
      continue
    }

    const listLabel = rootsMatch[1]
    const targetExpression = rootsMatch[2]
    const relevantErrors = runtimeErrors.filter(
      (error) =>
        error.command.includes(`Element(${listLabel},`) ||
        error.command.includes(`Element(${listLabel} ,`) ||
        error.message.includes(`变量 ${listLabel}`) ||
        error.message.includes(` ${listLabel}`),
    )

    if (!relevantErrors.length) {
      continue
    }

    const usedIndexes = new Set<number>()
    const elementPattern = new RegExp(`Element\\(\\s*${escapeRegExp(listLabel)}\\s*,\\s*(\\d+)\\s*\\)`, 'g')

    for (const line of lines) {
      for (const match of line.matchAll(elementPattern)) {
        const elementIndex = Number(match[1])
        if (Number.isFinite(elementIndex) && elementIndex > 0) {
          usedIndexes.add(elementIndex)
        }
      }
    }

    if (!usedIndexes.size) {
      continue
    }

    const sortedIndexes = Array.from(usedIndexes).sort((a, b) => a - b)
    const nextLines: string[] = []

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex += 1) {
      if (lineIndex === index) {
        sortedIndexes.forEach((elementIndex) => {
          nextLines.push(`${listLabel}${elementIndex} = Root(${targetExpression}, ${elementIndex})`)
        })
        continue
      }

      let nextLine = lines[lineIndex]
      for (const elementIndex of sortedIndexes) {
        const replacementPattern = new RegExp(
          `Element\\(\\s*${escapeRegExp(listLabel)}\\s*,\\s*${elementIndex}\\s*\\)`,
          'g',
        )
        nextLine = nextLine.replace(replacementPattern, `${listLabel}${elementIndex}`)
      }
      nextLines.push(nextLine)
    }

    const nextScript = nextLines.join('\n').trim()
    if (!nextScript || nextScript === script.trim()) {
      continue
    }

    return nextScript
  }

  return null
}

function stripRoundExpressions(value: string): string {
  return value.replace(/Round\(([^,]+),\s*\d+\)/g, '$1').replace(/\s+/g, ' ').trim()
}

function applyInlineTextDisplayRepair(script: string, runtimeErrors: GeoGebraRuntimeError[]): string | null {
  if (!runtimeErrors.some((error) => error.command.includes('Round(') || error.command.includes('Text('))) {
    return null
  }

  const lines = script.split(/\r?\n/)
  const textVariableMap = new Map<string, string>()
  const removableIndexes = new Set<number>()

  lines.forEach((line, index) => {
    const match = line.trim().match(/^([A-Za-z][A-Za-z0-9_]*)\s*=\s*(".*"\s*\+\s*.+)$/)
    if (!match) {
      return
    }

    textVariableMap.set(match[1], stripRoundExpressions(match[2]))
    removableIndexes.add(index)
  })

  let changed = false
  const nextLines = lines
    .map((line, index) => {
      if (removableIndexes.has(index)) {
        changed = true
        return ''
      }

      let nextLine = stripRoundExpressions(line)
      for (const [label, expression] of textVariableMap.entries()) {
        const textPattern = new RegExp(`Text\\(\\s*${escapeRegExp(label)}\\s*,`, 'g')
        if (textPattern.test(nextLine)) {
          nextLine = nextLine.replace(textPattern, `Text(${expression}, `)
          changed = true
        }
      }

      if (nextLine !== line) {
        changed = true
      }

      return nextLine
    })
    .filter(Boolean)

  if (!changed) {
    return null
  }

  return nextLines.join('\n').trim()
}

function readGeoGebraReference(): string {
  if (typeof geogebraReferenceCache === 'string') {
    return geogebraReferenceCache
  }

  if (geogebraReferenceCache === null) {
    return ''
  }

  if (!existsSync(GEOGEBRA_STANDARD_REFERENCE_FILE)) {
    geogebraReferenceCache = null
    return ''
  }

  geogebraReferenceCache = readFileSync(GEOGEBRA_STANDARD_REFERENCE_FILE, 'utf-8')
  return geogebraReferenceCache
}

function collectRelevantCommandNames(
  runtimeErrors: GeoGebraRuntimeError[],
  normalizedScript: string,
): string[] {
  const names = new Set<string>()
  const source = [normalizedScript, ...runtimeErrors.map((error) => error.command)].join('\n')

  for (const match of source.matchAll(/\b([A-Z][A-Za-z0-9_]*)\s*\(/g)) {
    if (match[1]) {
      names.add(match[1])
    }
  }

  return Array.from(names).slice(0, 6)
}

function extractReferenceSnippet(reference: string, commandName: string): string {
  const lines = reference.split(/\r?\n/)
  const matchIndex = lines.findIndex((line) =>
    new RegExp(`\\b${escapeRegExp(commandName)}\\b`).test(line),
  )

  if (matchIndex === -1) {
    return ''
  }

  const start = Math.max(0, matchIndex - 3)
  const end = Math.min(lines.length, matchIndex + 5)
  const snippet = lines
    .slice(start, end)
    .join('\n')
    .trim()

  return snippet ? `### ${commandName}\n${snippet}` : ''
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
