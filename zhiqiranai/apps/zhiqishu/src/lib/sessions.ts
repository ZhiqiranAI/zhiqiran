import type { AskMode } from './auth'

export type SessionMessageRole = 'user' | 'assistant' | 'system'
export type SessionSubject = 'math'
export type SessionStatus = 'running' | 'completed' | 'failed'
export type ResponseStatus = 'streaming' | 'completed' | 'failed'
export type ResponseBlockStatus = 'streaming' | 'completed' | 'failed'
export type ResponseBlockType =
  | 'problem_understanding'
  | 'strategy_analysis'
  | 'step_explanation'
  | 'verification'
  | 'summary'
  | 'geogebra'
  | 'chart'
  | 'illustration'
  | 'animation_entry'

export interface SessionMessage {
  id: string
  role: SessionMessageRole
  content: string
  createdAt: string
  mode?: AskMode
}

export interface SessionValidationReport {
  score: 'pass' | 'warn'
  summary: string
  checks: string[]
  mistakes?: string[]
  qualityRules?: string[]
  degradedReason?: string | null
}

export interface SessionQuestionImage {
  fileAssetId: string
  url: string
  originalFilename: string
  mimeType: string | null
  fileSize: number
}

export interface ResponseBlockContent {
  text?: string
  bullets?: string[]
  steps?: string[]
  caption?: string
  prompt?: string
  instruction?: string
  [key: string]: unknown
}

export interface ResponseBlockRecord {
  id: string
  responseId: string
  blockType: ResponseBlockType
  blockOrder: number
  title: string
  content: ResponseBlockContent
  renderHints: Record<string, unknown>
  status: ResponseBlockStatus
}

export interface SessionResponseRecord {
  id: string
  questionMessageId: string | null
  answerMessageId: string | null
  instruction: string | null
  status: ResponseStatus
  blocks: ResponseBlockRecord[]
  validationReport: SessionValidationReport | null
  summary: {
    hasVerification: boolean
    hasSummary: boolean
  }
  createdAt: string
  updatedAt: string
}

export interface SessionRecord {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  mode: AskMode
  subject: SessionSubject
  status: SessionStatus
  messages: SessionMessage[]
  questionImages: SessionQuestionImage[]
  responses: SessionResponseRecord[]
  latestResponseId: string | null
  stageLabel: string | null
  lastError: string | null
}

export function buildSessionTitle(question: string) {
  const trimmed = question.trim()
  if (!trimmed) {
    return '未命名会话'
  }

  return trimmed.length > 18 ? `${trimmed.slice(0, 18)}...` : trimmed
}

export function buildResponseBlockText(content: ResponseBlockContent) {
  if (typeof content.text === 'string' && content.text.trim()) {
    return content.text
  }

  if (Array.isArray(content.steps) && content.steps.length > 0) {
    return content.steps.join('\n')
  }

  if (Array.isArray(content.bullets) && content.bullets.length > 0) {
    return content.bullets.join('\n')
  }

  if (typeof content.caption === 'string' && content.caption.trim()) {
    return content.caption
  }

  return ''
}

export function buildAssistantMessageFromBlocks(
  blocks: ResponseBlockRecord[],
  fallback = '已生成结构化讲解。',
) {
  const summaryBlock = blocks.find((item) => item.blockType === 'summary')
  const strategyBlock = blocks.find(
    (item) => item.blockType === 'strategy_analysis',
  )

  return (
    buildResponseBlockText(summaryBlock?.content ?? {}) ||
    buildResponseBlockText(strategyBlock?.content ?? {}) ||
    fallback
  )
}

export function getLatestResponse(session: SessionRecord | undefined) {
  if (!session || session.responses.length === 0) {
    return null
  }

  return (
    session.responses.find((item) => item.id === session.latestResponseId) ||
    session.responses[session.responses.length - 1]
  )
}
