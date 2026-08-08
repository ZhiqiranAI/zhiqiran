import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

type OpenAIMessage =
  | { role: 'system' | 'assistant' | 'user'; content: string }
  | {
      role: 'user'
      content: Array<
        | { type: 'text'; text: string }
        | { type: 'image_url'; image_url: { url: string } }
      >
    }

type ChatCompletionOptions = {
  baseUrl: string
  apiKey: string
  model: string
  messages: OpenAIMessage[]
  temperature?: number
  responseFormat?: { type: 'json_object' }
}

export type AiRuntimeConfig = {
  deepseekApiKey?: string
  deepseekBaseUrl?: string
  deepseekTextModel?: string
  qwenApiKey?: string
  qwenBaseUrl?: string
  qwenVisionModel?: string
}

const currentFilePath = fileURLToPath(import.meta.url)
const packageDir = dirname(currentFilePath)
const repoRootDir = resolve(packageDir, '..', '..')
const loadedEnvKeys = new Set<string>()
let runtimeEnvLoaded = false

export function getAiRuntimeConfig(): AiRuntimeConfig {
  loadRuntimeEnv()

  return {
    deepseekApiKey: process.env.DEEPSEEK_API_KEY,
    deepseekBaseUrl: process.env.DEEPSEEK_BASE_URL ?? 'https://api.deepseek.com/v1',
    deepseekTextModel: process.env.DEEPSEEK_TEXT_MODEL ?? 'deepseek-chat',
    qwenApiKey: process.env.QWEN_API_KEY,
    qwenBaseUrl:
      process.env.QWEN_BASE_URL ?? 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    qwenVisionModel: process.env.QWEN_VISION_MODEL ?? 'qwen-vl-max',
  }
}

function loadRuntimeEnv() {
  if (runtimeEnvLoaded) {
    return
  }

  runtimeEnvLoaded = true

  const envFiles = [resolve(repoRootDir, '.env'), resolve(repoRootDir, 'apps', 'web', '.env')]
  for (const filePath of envFiles) {
    loadEnvFile(filePath)
  }
}

function loadEnvFile(filePath: string) {
  if (!existsSync(filePath)) {
    return
  }

  const raw = readFileSync(filePath, 'utf8')
  const entries = parseEnvFile(raw)

  for (const [key, value] of Object.entries(entries)) {
    if (typeof process.env[key] === 'string' && process.env[key] !== '' && !loadedEnvKeys.has(key)) {
      continue
    }

    process.env[key] = value
    loadedEnvKeys.add(key)
  }
}

function parseEnvFile(raw: string): Record<string, string> {
  const entries: Record<string, string> = {}

  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) {
      continue
    }

    const normalized = trimmed.startsWith('export ') ? trimmed.slice(7).trim() : trimmed
    const separatorIndex = normalized.indexOf('=')
    if (separatorIndex <= 0) {
      continue
    }

    const key = normalized.slice(0, separatorIndex).trim()
    if (!key) {
      continue
    }

    const value = normalized.slice(separatorIndex + 1).trim()
    entries[key] = stripWrappingQuotes(value)
  }

  return entries
}

function stripWrappingQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1)
  }

  return value
}

export function isAiConfigured(config = getAiRuntimeConfig()): boolean {
  return Boolean(config.deepseekApiKey)
}

export function isVisionConfigured(config = getAiRuntimeConfig()): boolean {
  return Boolean(config.qwenApiKey && config.qwenBaseUrl && config.qwenVisionModel)
}

export async function callTextModel(prompt: {
  system: string
  user: string
  temperature?: number
}): Promise<string> {
  const config = getAiRuntimeConfig()
  if (!config.deepseekApiKey || !config.deepseekBaseUrl || !config.deepseekTextModel) {
    throw new Error('DeepSeek API 未配置。')
  }

  return callOpenAiCompatibleChat({
    apiKey: config.deepseekApiKey,
    baseUrl: config.deepseekBaseUrl,
    model: config.deepseekTextModel,
    messages: [
      { role: 'system', content: prompt.system },
      { role: 'user', content: prompt.user },
    ],
    temperature: prompt.temperature ?? 0.4,
    responseFormat: { type: 'json_object' },
  })
}

export async function callVisionModel(prompt: {
  system: string
  user: string
  imageDataUrls: string[]
}): Promise<string> {
  const config = getAiRuntimeConfig()
  if (!config.qwenApiKey || !config.qwenBaseUrl || !config.qwenVisionModel) {
    throw new Error('Qwen API 未配置。')
  }

  return callOpenAiCompatibleChat({
    apiKey: config.qwenApiKey,
    baseUrl: config.qwenBaseUrl,
    model: config.qwenVisionModel,
    messages: [
      { role: 'system', content: prompt.system },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt.user },
          ...prompt.imageDataUrls.map((url) => ({
            type: 'image_url' as const,
            image_url: { url },
          })),
        ],
      },
    ],
    temperature: 0.2,
    responseFormat: { type: 'json_object' },
  })
}

export function safeJsonParse<T>(raw: string): T | null {
  const trimmed = raw.trim()
  const normalized = stripMarkdownJsonFence(trimmed)
  const firstObject = findFirstCompleteJsonObject(normalized)
  const candidates = [trimmed, normalized, firstObject].filter(
    (candidate, index, list): candidate is string =>
      typeof candidate === 'string' && candidate.length > 0 && list.indexOf(candidate) === index,
  )

  for (const candidate of candidates) {
    const parsed = tryParse<T>(candidate)
    if (parsed) {
      return parsed
    }

    const repaired = tryParse<T>(escapeInvalidJsonStringBackslashes(candidate))
    if (repaired) {
      return repaired
    }
  }

  const firstBrace = normalized.indexOf('{')
  const lastBrace = normalized.lastIndexOf('}')
  if (firstObject || (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace)) {
    const sliced = firstObject || normalized.slice(firstBrace, lastBrace + 1)
    const parsed = tryParse<T>(sliced)
    if (parsed) {
      return parsed
    }

    return tryParse<T>(escapeInvalidJsonStringBackslashes(sliced))
  }

  return null
}

async function callOpenAiCompatibleChat(options: ChatCompletionOptions): Promise<string> {
  const response = await fetch(`${options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify({
      model: options.model,
      temperature: options.temperature ?? 0.3,
      response_format: options.responseFormat,
      messages: options.messages,
    }),
  })

  if (!response.ok) {
    const message = await response.text()
    throw new Error(`模型请求失败：${response.status} ${message}`)
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }

  const content = payload.choices?.[0]?.message?.content
  if (!content) {
    throw new Error('模型未返回内容。')
  }

  return content
}

function tryParse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T
  } catch {
    return null
  }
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
      if (depth === 0) {
        startIndex = index
      }
      depth += 1
      continue
    }

    if (char === '}') {
      if (depth === 0) {
        continue
      }
      depth -= 1
      if (depth === 0 && startIndex !== -1) {
        return raw.slice(startIndex, index + 1)
      }
    }
  }

  return null
}

function escapeInvalidJsonStringBackslashes(raw: string): string {
  let result = ''
  let inString = false
  let escaped = false

  for (let index = 0; index < raw.length; index += 1) {
    const char = raw[index]

    if (!inString) {
      result += char
      if (char === '"') {
        inString = true
      }
      continue
    }

    if (escaped) {
      result += char
      escaped = false
      continue
    }

    if (char === '\\') {
      const nextChar = raw[index + 1]
      const isValidUnicodeEscape =
        nextChar === 'u' && /^[0-9a-fA-F]{4}$/.test(raw.slice(index + 2, index + 6))
      const isValidSimpleEscape = !!nextChar && '"\\/bfnrt'.includes(nextChar)

      result += isValidUnicodeEscape || isValidSimpleEscape ? '\\' : '\\\\'
      escaped = isValidUnicodeEscape || isValidSimpleEscape
      continue
    }

    result += char

    if (char === '"') {
      inString = false
    }
  }

  return result
}
