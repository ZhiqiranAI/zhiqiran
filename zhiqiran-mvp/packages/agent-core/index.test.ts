import { afterEach, describe, expect, it } from 'vitest'
import { createSseResponse, generateStructuredResponse } from './index'

declare const process: {
  env: Record<string, string | undefined>
}

const originalDeepseekKey = process.env.DEEPSEEK_API_KEY

async function readResponseText(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  const decoder = new TextDecoder()

  if (!reader) {
    return ''
  }

  let output = ''
  while (true) {
    const { value, done } = await reader.read()
    if (done) {
      break
    }

    output += decoder.decode(value, { stream: true })
  }

  output += decoder.decode()
  return output
}

describe('agent-core', () => {
  afterEach(() => {
    process.env.DEEPSEEK_API_KEY = originalDeepseekKey
  })

  it('falls back to mock structured responses when AI is not configured', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await generateStructuredResponse('shu', {
      question: '已知二次函数图像，分析顶点与对称轴关系',
      options: {
        audience: 'student',
        explainMode: 'interactive',
      },
    })

    expect(response.subject).toBe('shu')
    expect(response.items.some((item) => item.kind === 'outline')).toBe(true)
    expect(response.items.some((item) => item.kind === 'geogebra')).toBe(false)
  })

  it('can directly generate full shu content without interactive items when outline mode is disabled', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await generateStructuredResponse('shu', {
      question: '已知二次函数图像，分析顶点与对称轴关系',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        outlineMode: 'direct',
      },
    })

    expect(response.items.some((item) => item.kind === 'geogebra')).toBe(true)
    expect(response.items.some((item) => item.kind === 'interactive')).toBe(false)
  })

  it('does not inject optional note components unless they are explicitly selected', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await generateStructuredResponse('shu', {
      question: '请讲解这道函数题，并帮我整理成笔记',
      options: {
        audience: 'student',
        explainMode: 'text_plus',
        outlineMode: 'direct',
        teachingMode: 'note',
      },
    })

    expect(response.items.some((item) => item.kind === 'single_choice_question')).toBe(false)
    expect(response.items.some((item) => item.kind === 'formula_input_question')).toBe(false)
    expect(response.items.some((item) => item.kind === 'function_plotter')).toBe(false)
    expect(response.items.some((item) => item.kind === 'geometry_lab')).toBe(false)
    expect(response.items.some((item) => item.kind === 'teaching_assist')).toBe(false)
  })

  it('includes selected note components in mock shu note mode', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await generateStructuredResponse('shu', {
      question: '请整理成笔记，并优先使用公式作答、函数图板、几何实验和教学提示',
      options: {
        audience: 'student',
        explainMode: 'text_plus',
        outlineMode: 'direct',
        teachingMode: 'note',
        preferredComponents: [
          'single_choice_question',
          'formula_input_question',
          'function_plotter',
          'geometry_lab',
          'teaching_assist',
        ],
      },
    })

    expect(response.items.some((item) => item.kind === 'formula_input_question')).toBe(true)
    expect(response.items.some((item) => item.kind === 'function_plotter')).toBe(true)
    expect(response.items.some((item) => item.kind === 'geometry_lab')).toBe(true)
    expect(response.items.some((item) => item.kind === 'teaching_assist')).toBe(true)
  })

  it('builds classroom mode with self-developed components instead of geogebra', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解二次函数顶点与对称轴，并带我边学边练。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    expect(response.items.some((item) => item.kind === 'classroom_session')).toBe(true)
    expect(response.items.some((item) => item.kind === 'teaching_assist')).toBe(true)
    expect(response.items.some((item) => item.kind === 'function_plotter')).toBe(true)
    expect(response.items.some((item) => item.kind === 'formula_input_question')).toBe(true)
    expect(response.items.some((item) => item.kind === 'single_choice_question')).toBe(true)
    expect(response.items.some((item) => item.kind === 'geogebra')).toBe(false)
  })

  it('streams SSE events for follow-up friendly wen responses', async () => {
    delete process.env.DEEPSEEK_API_KEY

    const response = await createSseResponse('wen', {
      question: '分析这段阅读理解的答题思路',
      sourceText: '第一段交代背景，第二段突出人物情感。',
      options: {
        audience: 'student',
        explainMode: 'text_plus',
      },
    })

    expect(response.headers.get('Content-Type')).toContain('text/event-stream')

    const raw = await readResponseText(response)

    expect(raw).toContain('event: response.started')
    expect(raw).toContain('event: item.completed')
    expect(raw).toContain('event: response.completed')
    expect(raw).toContain('"subject":"wen"')
  })
})
