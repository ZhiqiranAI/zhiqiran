import type { AskMode } from '#/lib/auth'
import type { AskStreamRequest, FollowupRequest } from '#/lib/zhiqishu-protocol'

export function parseAskStreamRequest(body: unknown): AskStreamRequest {
  const payload = asObject(body)
  const question = readTrimmedString(payload.question, 'question')
  const sessionId = readOptionalString(payload.sessionId)

  return {
    sessionId,
    question,
    mode: normalizeAskMode(payload.mode),
    subject: 'math',
    features: readStringArray(payload.features),
    images: readUploadedImages(payload.images),
    clientRequestId:
      readOptionalString(payload.clientRequestId) ?? `client_${Date.now()}`,
  }
}

export function parseFollowupRequest(body: unknown): FollowupRequest {
  const payload = asObject(body)
  return {
    sessionId: readTrimmedString(payload.sessionId, 'sessionId'),
    responseId: readTrimmedString(payload.responseId, 'responseId'),
    instruction: readTrimmedString(payload.instruction, 'instruction'),
    images: readUploadedImages(payload.images),
  }
}

export function parseSessionCreateRequest(body: unknown) {
  const payload = asObject(body)
  return {
    sessionId: readOptionalString(payload.sessionId),
    title: readOptionalString(payload.title),
    question: readOptionalString(payload.question),
    mode: normalizeAskMode(payload.mode),
  }
}

function asObject(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('请求体格式错误。')
  }

  return value as Record<string, unknown>
}

function readTrimmedString(value: unknown, field: string) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`缺少有效的 ${field}。`)
  }

  return value.trim()
}

function readOptionalString(value: unknown) {
  if (typeof value !== 'string') {
    return null
  }

  const trimmed = value.trim()
  return trimmed ? trimmed : null
}

function readStringArray(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.filter(
    (item): item is string =>
      typeof item === 'string' && item.trim().length > 0,
  )
}

function normalizeAskMode(value: unknown): AskMode {
  return value === 'animation' ? 'animation' : 'text_plus'
}

function readUploadedImages(value: unknown): AskStreamRequest['images'] {
  if (!Array.isArray(value)) {
    return []
  }

  return value
    .map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        return null
      }

      const record = item as Record<string, unknown>
      const fileAssetId = readOptionalString(record.fileAssetId)
      const url = readOptionalString(record.url)
      const originalFilename = readOptionalString(record.originalFilename)
      const mimeType = readOptionalString(record.mimeType)
      const fileSize = readPositiveNumber(record.fileSize)

      if (!fileAssetId || !url || !originalFilename || fileSize === null) {
        return null
      }

      return {
        fileAssetId,
        url,
        originalFilename,
        mimeType,
        fileSize,
      }
    })
    .filter((item): item is AskStreamRequest['images'][number] => item !== null)
}

function readPositiveNumber(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null
  }

  return value
}
