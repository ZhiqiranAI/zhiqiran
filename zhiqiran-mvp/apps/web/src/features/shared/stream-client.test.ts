import { afterEach, describe, expect, it, vi } from 'vitest'
import { consumeStructuredResponse, consumeStructuredStream } from './stream-client'

function createEventStream(chunks: string[]) {
  const encoder = new TextEncoder()

  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)))
      controller.close()
    },
  })
}

describe('stream-client', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('consumes a completed structured stream across split chunks', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          createEventStream([
            'event: response.started\ndata: {"responseId":"resp-1","subject":"shu","title":"课堂模式"}\n\n',
            'event: item.completed\ndata: {"item":{"id":"item-1","kind":"text","role":"summary","content":"完成讲解","title":"总结"}}\n',
            '\n',
            'event: response.completed\ndata: {"responseId":"resp-1"}',
          ]),
          {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' },
          },
        ),
      ),
    )

    const response = await consumeStructuredStream({
      url: '/api/shu/ask/stream',
      payload: {
        question: '请讲解这道题',
      },
    })

    expect(response.responseId).toBe('resp-1')
    expect(response.subject).toBe('shu')
    expect(response.title).toBe('课堂模式')
    expect(response.items).toHaveLength(1)
    expect(response.items[0]?.kind).toBe('text')
  })

  it('throws when the stream closes before response.completed arrives', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          createEventStream([
            'event: response.started\ndata: {"responseId":"resp-2","subject":"wen","title":"语文课堂"}\n\n',
            'event: item.completed\ndata: {"item":{"id":"item-1","kind":"text","role":"summary","content":"半截内容","title":"总结"}}\n\n',
          ]),
          {
            status: 200,
            headers: { 'Content-Type': 'text/event-stream' },
          },
        ),
      ),
    )

    await expect(
      consumeStructuredStream({
        url: '/api/wen/followup/stream',
        payload: {
          instruction: '继续',
          responseId: 'resp-2',
          context: {
            subject: 'wen',
            items: [],
          },
        },
      }),
    ).rejects.toThrow('流式响应意外中断，请重试。')
  })

  it('consumes a completed structured json response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          responseId: 'resp-json-1',
          subject: 'shu',
          title: '课堂追问',
          items: [{ id: 'item-1', kind: 'text', role: 'summary', content: '完成追问', title: '总结' }],
        }),
      ),
    )

    const response = await consumeStructuredResponse({
      url: '/api/shu/followup',
      payload: {
        responseId: 'resp-1',
        instruction: '继续讲解',
      },
    })

    expect(response.responseId).toBe('resp-json-1')
    expect(response.subject).toBe('shu')
    expect(response.items).toHaveLength(1)
  })

  it('surfaces the server error message for failed structured json responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json(
          {
            message: '模型返回格式不正确。',
          },
          {
            status: 500,
          },
        ),
      ),
    )

    await expect(
      consumeStructuredResponse({
        url: '/api/wen/followup',
        payload: {
          responseId: 'resp-1',
          instruction: '继续当前课堂',
        },
      }),
    ).rejects.toThrow('模型返回格式不正确。')
  })
})
