import type {
  AskStreamRequest,
  ContentItem,
  StreamEvent,
  StructuredResponse,
  Subject,
} from '@zhiqiran/mvp-protocol'

const DEBUG_SERVER_URL = 'http://127.0.0.1:7779/event'
const DEBUG_SESSION_ID = 'ai-ask-ui-hang'
let canReportDebugEvent = true

function inferSubjectFromUrl(url: string): Subject {
  if (url.includes('/api/wen/')) {
    return 'wen'
  }

  return 'shu'
}

function isDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportDebugEvent) {
    return
  }

  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: 'pre-fix',
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportDebugEvent = false
  })
}

function logAgentConsoleJson(label: string, payload: unknown) {
  if (typeof window === 'undefined') {
    return
  }

  const serialized =
    typeof payload === 'string'
      ? payload
      : JSON.stringify(payload, null, 2)

  console.groupCollapsed(`[Agent Debug] ${label}`)
  console.log(serialized)
  console.groupEnd()
}

type ConsumeOptions = {
  url: string
  payload: AskStreamRequest | Record<string, unknown>
  onEvent?: (event: StreamEvent) => void
  signal?: AbortSignal
}

export async function consumeStructuredStream({
  url,
  payload,
  onEvent,
  signal,
}: ConsumeOptions): Promise<StructuredResponse> {
  const requestSubject = inferSubjectFromUrl(url)
  logAgentConsoleJson('请求 JSON', payload)
  // #region debug-point H1:request-start
  reportDebugEvent({
    hypothesisId: 'H1',
    location: 'stream-client.ts:35',
    msg: '[DEBUG] ask stream request start',
    data: {
      subject: requestSubject,
      requestUrl: url,
      questionLength:
        'question' in payload && typeof payload.question === 'string' ? payload.question.length : 0,
      outlineMode:
        'options' in payload && typeof payload.options === 'object' && payload.options
          ? (payload.options as { outlineMode?: string }).outlineMode ?? 'unknown'
          : 'unknown',
      explainMode:
        'options' in payload && typeof payload.options === 'object' && payload.options
          ? (payload.options as { explainMode?: string }).explainMode ?? 'unknown'
          : 'unknown',
    },
  })
  // #endregion
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok || !response.body) {
    // #region debug-point H1:request-failed
    reportDebugEvent({
      hypothesisId: 'H1',
      location: 'stream-client.ts:56',
      msg: '[DEBUG] ask stream response invalid',
      data: {
        ok: response.ok,
        hasBody: Boolean(response.body),
        status: response.status,
      },
    })
    // #endregion
    throw new Error('流式请求失败。')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  let responseId = ''
  let title = ''
  let finalSubject: Subject = requestSubject
  const items: ContentItem[] = []
  let completed = false

  const processChunk = (chunk: string) => {
    const event = parseSseChunk(chunk)
    if (!event) {
      return
    }

    onEvent?.(event)

    if (event.event === 'response.started') {
      responseId = event.data.responseId
      title = event.data.title
      finalSubject = event.data.subject
    }

    if (event.event === 'item.completed') {
      items.push(event.data.item)
    }

    if (event.event === 'response.completed') {
      completed = true
    }

    if (event.event === 'response.failed') {
      throw new Error(event.data.message)
    }
  }

  while (true) {
    const { value, done } = await reader.read()
    if (done) {
      buffer += decoder.decode()
      if (buffer.trim()) {
        processChunk(buffer)
        buffer = ''
      }
      // #region debug-point H1:stream-done
      reportDebugEvent({
        hypothesisId: 'H1',
        location: 'stream-client.ts:75',
        msg: '[DEBUG] ask stream reader done',
        data: {
          responseId,
          itemCount: items.length,
          trailingBufferLength: buffer.length,
        },
      })
      // #endregion
      break
    }

    buffer += decoder.decode(value, { stream: true })
    const chunks = buffer.split(/\r?\n\r?\n/)
    buffer = chunks.pop() ?? ''

    // #region debug-point H1:chunk-received
    reportDebugEvent({
      hypothesisId: 'H1',
      location: 'stream-client.ts:91',
      msg: '[DEBUG] ask stream chunk received',
      data: {
        chunkCount: chunks.length,
        bufferLength: buffer.length,
        byteLength: value?.length ?? 0,
      },
    })
    // #endregion

    for (const chunk of chunks) {
      processChunk(chunk)
      const event = parseSseChunk(chunk)
      if (event?.event === 'response.started') {
        // #region debug-point H1:response-started
        reportDebugEvent({
          hypothesisId: 'H1',
          location: 'stream-client.ts:113',
          msg: '[DEBUG] response.started received',
          data: {
            responseId,
            titleLength: title.length,
            subject: finalSubject,
          },
        })
        // #endregion
      }

      if (event?.event === 'item.completed') {
        // #region debug-point H1:item-completed
        reportDebugEvent({
          hypothesisId: 'H1',
          location: 'stream-client.ts:126',
          msg: '[DEBUG] item.completed received',
          data: {
            responseId,
            itemCount: items.length,
            kind: event.data.item.kind,
          },
        })
        // #endregion
      }

    }
  }

  if (!completed) {
    throw new Error('流式响应意外中断，请重试。')
  }

  const structuredResponse = {
    responseId,
    subject: finalSubject,
    title,
    items,
  }

  logAgentConsoleJson('返回 JSON', structuredResponse)

  return structuredResponse
}

export async function consumeSubjectStream({
  subject,
  payload,
  onEvent,
  signal,
}: {
  subject: Subject
  payload: AskStreamRequest
  onEvent?: (event: StreamEvent) => void
  signal?: AbortSignal
}) {
  return consumeStructuredStream({
    url: `/api/${subject}/ask/stream`,
    payload,
    onEvent,
    signal,
  })
}

export function parseSseChunk(chunk: string): StreamEvent | null {
  const eventLine = chunk
    .split(/\r?\n/)
    .find((line) => line.startsWith('event:'))
    ?.replace('event:', '')
    .trim()
  const dataLine = chunk
    .split(/\r?\n/)
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.replace('data:', '').trimStart())
    .join('\n')

  if (!eventLine || !dataLine) {
    return null
  }

  try {
    return {
      event: eventLine,
      data: JSON.parse(dataLine),
    } as StreamEvent
  } catch (error) {
    // #region debug-point H1:parse-failed
    reportDebugEvent({
      hypothesisId: 'H1',
      location: 'stream-client.ts:170',
      msg: '[DEBUG] parseSseChunk JSON.parse failed',
      data: {
        eventLine,
        dataPreview: dataLine.slice(0, 240),
        chunkPreview: chunk.slice(0, 320),
        error: error instanceof Error ? error.message : 'unknown',
      },
    })
    // #endregion
    throw error
  }
}
