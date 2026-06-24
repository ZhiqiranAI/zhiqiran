import type { AskMode } from './auth'
import type { ResponseBlockRecord, SessionValidationReport } from './sessions'

export interface AskStreamRequest {
  sessionId: string | null
  question: string
  mode: AskMode
  subject: 'math'
  features: string[]
  images: UploadedImageAsset[]
  clientRequestId: string
}

export interface UploadedImageAsset {
  fileAssetId: string
  url: string
  originalFilename: string
  mimeType: string | null
  fileSize: number
}

export interface FollowupRequest {
  sessionId: string
  responseId: string
  instruction: string
  images: UploadedImageAsset[]
}

export interface FollowupResponse {
  sessionId: string
  responseId: string
  status: 'completed' | 'failed'
  blocks: ResponseBlockRecord[]
  summary: {
    hasVerification: boolean
    hasSummary: boolean
  }
  validationReport: SessionValidationReport | null
}

export type ZhiqishuStreamEvent =
  | {
      event: 'session.created'
      data: {
        sessionId: string
      }
    }
  | {
      event: 'message.accepted'
      data: {
        messageId: string
        sessionId: string
        responseId: string
      }
    }
  | {
      event: 'stage.changed'
      data: {
        stage: string
        message: string
      }
    }
  | {
      event: 'block.delta'
      data: {
        responseId: string
        blockId: string
        delta: string
        blockType: ResponseBlockRecord['blockType']
      }
    }
  | {
      event: 'block.completed'
      data: {
        responseId: string
        block: ResponseBlockRecord
      }
    }
  | {
      event: 'validation.reported'
      data: {
        responseId: string
        report: SessionValidationReport
      }
    }
  | {
      event: 'response.completed'
      data: {
        responseId: string
        stats: {
          blockCount: number
          hasVerification: boolean
          hasSummary: boolean
          durationMs: number
        }
      }
    }
  | {
      event: 'response.failed'
      data: {
        responseId: string
        errorCode: string
        message: string
      }
    }

export function encodeSseEvent(event: ZhiqishuStreamEvent) {
  return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`
}

export async function consumeZhiqishuSseStream(input: {
  response: Response
  onEvent: (event: ZhiqishuStreamEvent) => void | Promise<void>
}) {
  if (!input.response.body) {
    return
  }

  const reader = input.response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { value, done } = await reader.read()
    if (done) {
      break
    }

    buffer += decoder.decode(value, { stream: true })
    const frames = buffer.split('\n\n')
    buffer = frames.pop() ?? ''

    for (const frame of frames) {
      const event = parseSseFrame(frame)
      if (event) {
        await input.onEvent(event)
      }
    }
  }

  if (buffer.trim()) {
    const event = parseSseFrame(buffer)
    if (event) {
      await input.onEvent(event)
    }
  }
}

function parseSseFrame(frame: string): ZhiqishuStreamEvent | null {
  const lines = frame
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  let eventName: string | null = null
  const dataLines: string[] = []

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice('event:'.length).trim()
      continue
    }

    if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trim())
    }
  }

  if (!eventName || dataLines.length === 0) {
    return null
  }

  try {
    return {
      event: eventName,
      data: JSON.parse(dataLines.join('\n')),
    } as ZhiqishuStreamEvent
  } catch {
    return null
  }
}
