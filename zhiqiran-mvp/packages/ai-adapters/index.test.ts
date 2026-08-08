import { describe, expect, it } from 'vitest'
import { isVisionConfigured, safeJsonParse } from './index'

describe('isVisionConfigured', () => {
  it('requires qwen api key, base url and vision model together', () => {
    expect(
      isVisionConfigured({
        qwenApiKey: 'test-key',
        qwenBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        qwenVisionModel: 'qwen-vl-max',
      }),
    ).toBe(true)
    expect(
      isVisionConfigured({
        qwenBaseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        qwenVisionModel: 'qwen-vl-max',
      }),
    ).toBe(false)
  })
})

describe('safeJsonParse', () => {
  it('parses fenced JSON payloads', () => {
    const raw = ['```json', '{"title":"示例","items":[{"kind":"text"}]}', '```'].join('\n')
    const parsed = safeJsonParse<{ title: string; items: Array<{ kind: string }> }>(raw)

    expect(parsed).toEqual({
      title: '示例',
      items: [{ kind: 'text' }],
    })
  })

  it('repairs invalid backslashes inside JSON strings', () => {
    const raw = String.raw`前置说明 {"script":"Text(\"A:\demo\q1\", (0, 0))","caption":"路径演示"} 后置说明`
    const parsed = safeJsonParse<{ script: string; caption: string }>(raw)

    expect(parsed).toEqual({
      script: 'Text("A:\\demo\\q1", (0, 0))',
      caption: '路径演示',
    })
  })
})
