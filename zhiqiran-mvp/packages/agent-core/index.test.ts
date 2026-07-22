import { afterEach, describe, expect, it } from 'vitest'
import { getAiRuntimeConfig } from '@zhiqiran/mvp-ai-adapters'
import {
  createSseResponse,
  generateStructuredResponse,
  inferGeometryLabVariant,
  repairFunctionPlotterExpressionsForLinkedSliders,
} from './index'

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

  function disableAiForTest() {
    getAiRuntimeConfig()
    delete process.env.DEEPSEEK_API_KEY
  }

  it('falls back to mock structured responses when AI is not configured', async () => {
    disableAiForTest()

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

  it('repairs static function expressions when linked sliders target quadratic parameters', () => {
    const repaired = repairFunctionPlotterExpressionsForLinkedSliders(
      [
        {
          id: 'f',
          expr: '(x-2)^2-1',
          color: '#2563eb',
          lineWidth: 3,
          lineStyle: 'solid',
          visible: true,
          label: 'y=(x-2)^2-1',
        },
      ],
      [
        { sliderId: 'a', targetId: 'a' },
        { sliderId: 'h', targetId: 'h' },
        { sliderId: 'k', targetId: 'k' },
      ],
    )

    expect(repaired[0]?.expr).toBe('a*(x-h)^2 + k')
    expect(repaired[0]?.label).toBe('f(x) = a(x-h)^2 + k')
  })

  it('repairs static function expressions when linked sliders only target vertex offsets', () => {
    const repaired = repairFunctionPlotterExpressionsForLinkedSliders(
      [
        {
          id: 'f',
          expr: 'x^2 - 4*x + 3',
          color: '#2563eb',
          lineWidth: 3,
          lineStyle: 'solid',
          visible: true,
          label: 'y = x^2 - 4x + 3',
        },
      ],
      [
        { sliderId: 'h', targetId: 'h' },
        { sliderId: 'k', targetId: 'k' },
      ],
    )

    expect(repaired[0]?.expr).toBe('(x-h)^2 + k')
    expect(repaired[0]?.label).toBe('f(x) = (x-h)^2 + k')
  })

  it('keeps already parameterized expressions unchanged when linked sliders are present', () => {
    const repaired = repairFunctionPlotterExpressionsForLinkedSliders(
      [
        {
          id: 'f',
          expr: 'a*(x-h)^2 + k',
          color: '#2563eb',
          lineWidth: 3,
          lineStyle: 'solid',
          visible: true,
          label: 'f(x) = a(x-h)^2 + k',
        },
      ],
      [
        { sliderId: 'a', targetId: 'a' },
        { sliderId: 'h', targetId: 'h' },
        { sliderId: 'k', targetId: 'k' },
      ],
    )

    expect(repaired[0]?.expr).toBe('a*(x-h)^2 + k')
    expect(repaired[0]?.label).toBe('f(x) = a(x-h)^2 + k')
  })

  it('can directly generate full shu content without interactive items when outline mode is disabled', async () => {
    disableAiForTest()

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
    disableAiForTest()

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
    disableAiForTest()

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
    disableAiForTest()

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
    expect(response.items.some((item) => item.kind === 'parameter_slider_group')).toBe(true)
    expect(response.items.some((item) => item.kind === 'formula_input_question')).toBe(true)
    expect(response.items.some((item) => item.kind === 'single_choice_question')).toBe(true)
    expect(response.items.some((item) => item.kind === 'geogebra')).toBe(false)

    const session = response.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      const currentStage =
        session.stages.find((stage) => stage.id === session.currentStageId) ??
        session.stages[session.currentStageIndex - 1]
      expect(currentStage?.itemIds.length ?? 0).toBeGreaterThan(1)
    }
  })

  it('builds shu classroom with a fixed five-phase stage sequence', async () => {
    disableAiForTest()

    const response = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解二次函数顶点与对称轴，并带我边学边练。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const session = response.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      expect(session.stages.map((stage) => stage.kind)).toEqual([
        'bridge',
        'teach',
        'practice',
        'assess',
        'review_choice',
      ])
      expect(session.phase).toBe('diagnose')
      expect(session.currentStageIndex).toBe(1)
    }
  })

  it('builds wen classroom with a fixed five-phase stage sequence', async () => {
    disableAiForTest()

    const response = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解这道阅读理解题，并带我一步步定位依据。',
      sourceText: '第一段交代背景，第二段突出人物情感。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const session = response.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      expect(session.stages.map((stage) => stage.kind)).toEqual([
        'bridge',
        'teach',
        'practice',
        'assess',
        'review_choice',
      ])
      expect(session.phase).toBe('diagnose')
      expect(session.currentStageIndex).toBe(1)
    }
  })

  it('routes different shu classroom prompts to topic-aware mock components', async () => {
    disableAiForTest()

    const geometryResponse = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解三角形辅助线证明，并带我一步步判断图形关系。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    expect(geometryResponse.items.some((item) => item.kind === 'geometry_lab')).toBe(true)
    expect(geometryResponse.items.some((item) => item.kind === 'function_plotter')).toBe(false)

    const equationResponse = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解一元二次方程的解法，并带我验证有没有增根。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    expect(equationResponse.items.some((item) => item.kind === 'formula_input_question')).toBe(true)
    expect(equationResponse.items.some((item) => item.kind === 'function_plotter')).toBe(false)
    expect(equationResponse.items.some((item) => item.kind === 'geometry_lab')).toBe(false)

    const genericResponse = await generateStructuredResponse('shu', {
      question: '请用课堂模式带我分析这道数学应用题的条件和目标。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    expect(genericResponse.items.some((item) => item.kind === 'formula_input_question')).toBe(true)
    expect(genericResponse.items.some((item) => item.kind === 'function_plotter')).toBe(false)
    expect(genericResponse.items.some((item) => item.kind === 'geometry_lab')).toBe(false)
  })

  it('infers polygon geometry labs for rhombus-like examples instead of falling back to triangle', () => {
    expect(
      inferGeometryLabVariant({
        title: '菱形性质实验板',
        config: {
          vertices: [
            { x: -4, y: 0 },
            { x: 0, y: 3 },
            { x: 4, y: 0 },
            { x: 0, y: -3 },
          ],
        },
      }),
    ).toBe('polygon_lab')

    expect(
      inferGeometryLabVariant({
        prompt: '请观察平行四边形和菱形对角线的关系',
        config: {
          polygonType: 'quadrilateral',
          vertices: [
            { x: -3, y: 0 },
            { x: 0, y: 2 },
            { x: 3, y: 0 },
            { x: 0, y: -2 },
          ],
        },
      }),
    ).toBe('polygon_lab')

    expect(
      inferGeometryLabVariant({
        title: '三角形性质实验板',
        config: {
          vertices: [
            { x: -4, y: -1 },
            { x: 0, y: 4 },
            { x: 4, y: -1 },
          ],
        },
      }),
    ).toBe('triangle_lab')
  })

  it('advances classroom stage after a correct structured interaction', async () => {
    disableAiForTest()

    const initialResponse = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解二次函数顶点与对称轴，并带我边学边练。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const initialSession = initialResponse.items.find((item) => item.kind === 'classroom_session')
    const practiceItem = initialResponse.items.find((item) => item.kind === 'single_choice_question')

    expect(initialSession?.kind).toBe('classroom_session')
    expect(practiceItem?.kind).toBe('single_choice_question')
    if (initialSession?.kind === 'classroom_session') {
      expect(initialSession.phase).toBe('diagnose')
      expect(initialSession.currentStageIndex).toBe(1)
    }

    const followupResponse = await generateStructuredResponse('shu', {
      responseId: initialResponse.responseId,
      instruction: '',
      mode: 'followup',
      teachingMode: 'classroom',
      classroomInteraction: {
        id: 'stage-check-correct',
        itemId: practiceItem!.id,
        itemTitle: practiceItem!.title,
        kind: 'single_choice_question',
        outcome: 'correct',
        feedback: '学生答对了当前检查题。',
      },
      context: {
        subject: 'shu',
        items: initialResponse.items,
      },
    })

    const nextSession = followupResponse.items.find((item) => item.kind === 'classroom_session')
    expect(nextSession?.kind).toBe('classroom_session')
    if (initialSession?.kind === 'classroom_session' && nextSession?.kind === 'classroom_session') {
      expect(nextSession.currentStageIndex).toBe(2)
      expect(nextSession.phase).toBe('teach')
    }
  })

  it('falls back to an adjustment phase after an incorrect classroom interaction', async () => {
    disableAiForTest()

    const initialResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解这道阅读理解题，并带我一步步定位依据。',
      sourceText: '第一段交代背景，第二段突出人物情感。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const practiceItem = initialResponse.items.find((item) => item.kind === 'single_choice_question')
    const followupResponse = await generateStructuredResponse('wen', {
      responseId: initialResponse.responseId,
      instruction: '',
      mode: 'followup',
      teachingMode: 'classroom',
      classroomInteraction: {
        id: 'stage-check-incorrect',
        itemId: practiceItem?.id ?? 'missing-item',
        itemTitle: practiceItem?.title ?? '课堂快测',
        kind: 'single_choice_question',
        outcome: 'incorrect',
        feedback: '学生在依据定位上还有偏差。',
      },
      context: {
        subject: 'wen',
        items: initialResponse.items,
      },
    })

    const nextSession = followupResponse.items.find((item) => item.kind === 'classroom_session')
    expect(nextSession?.kind).toBe('classroom_session')
    if (nextSession?.kind === 'classroom_session') {
      expect(nextSession.phase).toBe('teach')
      expect(nextSession.currentStageIndex).toBe(2)
      expect(nextSession.learnerState).toContain('薄弱')
    }
  })

  it('blocks direct cross-stage jumps that violate the fixed classroom order', async () => {
    disableAiForTest()

    const initialResponse = await generateStructuredResponse('shu', {
      question: '请用课堂模式讲解二次函数顶点与对称轴，并带我边学边练。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const followupResponse = await generateStructuredResponse('shu', {
      responseId: initialResponse.responseId,
      instruction: '请直接跳到评估阶段，不用讲解和练习。',
      mode: 'followup',
      teachingMode: 'classroom',
      context: {
        subject: 'shu',
        items: initialResponse.items,
      },
    })

    const session = followupResponse.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      expect(session.phase).toBe('diagnose')
      expect(session.currentStageIndex).toBe(1)
      expect(session.learnerState).toContain('硬校验')
    }
  })

  it('streams SSE events for follow-up friendly wen responses', async () => {
    disableAiForTest()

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
