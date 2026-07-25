import type {
  AskStreamRequest,
  ContentItem,
  StreamEvent,
  StructuredResponse,
  Subject,
} from '@zhiqiran/mvp-protocol'

function inferSubjectFromUrl(url: string): Subject {
  if (url.includes('/api/wen/')) {
    return 'wen'
  }

  return 'shu'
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
  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal,
    })
  } catch (error) {
    throw error
  }

  if (!response.ok || !response.body) {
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
      break
    }

    buffer += decoder.decode(value, { stream: true })
    const chunks = buffer.split(/\r?\n\r?\n/)
    buffer = chunks.pop() ?? ''

    for (const chunk of chunks) {
      processChunk(chunk)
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

export async function consumeStructuredResponse({
  url,
  payload,
  signal,
}: {
  url: string
  payload: Record<string, unknown>
  signal?: AbortSignal
}): Promise<StructuredResponse> {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok) {
    let message = '请求失败。'

    try {
      const contentType = response.headers.get('Content-Type') ?? ''
      if (contentType.includes('application/json')) {
        const data = (await response.json()) as { message?: string; error?: string }
        message = data.message || data.error || message
      } else {
        const text = await response.text()
        if (text.trim()) {
          message = text.trim()
        }
      }
    } catch {
      // Keep the default message when the error payload itself is malformed.
    }

    throw new Error(message)
  }

  return (await response.json()) as StructuredResponse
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
    throw error
  }
}
