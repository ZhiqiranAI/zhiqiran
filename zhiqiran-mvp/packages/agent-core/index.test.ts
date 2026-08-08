import { afterEach, describe, expect, it, vi } from 'vitest'
import * as aiAdapters from '@zhiqiran/mvp-ai-adapters'
import { getAiRuntimeConfig } from '@zhiqiran/mvp-ai-adapters'
import type { ClassroomSessionContentItem, ContentItem } from '@zhiqiran/mvp-protocol'
import {
  createSseResponse,
  generateStructuredResponse,
  inferGeometryLabVariant,
  normalizeClassroomSessionItem,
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

function createMalformedClassroomContextItems(): ContentItem[] {
  return [
    {
      id: 'session-stale',
      kind: 'classroom_session',
      title: '课堂会话',
      phase: 'assess',
      phaseLabel: '评估阶段',
      objective: '围绕菱形性质推进课堂。',
      learnerState: '当前进入评估阶段，要定位真正掌握与仍然含混的地方。',
      teacherDirective: '先完成当前课堂步骤，不要跳节点。',
      mastery: 'developing',
      focusPoints: ['菱形性质', '菱形判定'],
      suggestedActions: [],
      progressMode: 'sequential',
      currentStageId: 'stage1',
      currentStageIndex: 1,
      stages: [
        {
          id: 'stage1',
          title: '综合评估',
          kind: 'assess',
          order: 1,
          objective: '综合判断掌握度。',
          teacherScript: '进入综合评估。',
          itemIds: ['q1', 'q2'],
        },
        {
          id: 'stage2',
          title: '系统讲解',
          kind: 'teach',
          order: 2,
          objective: '系统讲清菱形性质。',
          teacherScript: '先把菱形性质讲透。',
          itemIds: ['text-teach'],
        },
        {
          id: 'stage3',
          title: '专项练习',
          kind: 'practice',
          order: 3,
          objective: '用练习题检查理解。',
          teacherScript: '现在开始专项练习。',
          itemIds: ['q3', 'q4'],
        },
        {
          id: 'stage4',
          title: '综合评估',
          kind: 'assess',
          order: 4,
          objective: '综合判断掌握度。',
          teacherScript: '现在进入综合评估。',
          itemIds: ['q5'],
        },
        {
          id: 'stage5',
          title: '动态调整',
          kind: 'review_choice',
          order: 5,
          objective: '决定进阶或补讲。',
          teacherScript: '根据评估结果决定下一步。',
          itemIds: ['text-adjust'],
        },
      ],
    },
    {
      id: 'q1',
      kind: 'single_choice_question',
      title: '诊断题1：菱形性质',
      prompt: '先用基础诊断题确认是否掌握菱形性质。',
      definition: {
        id: 'q1-definition',
        type: 'single_choice_question',
        stem: '菱形的四条边有什么关系？',
        question: '菱形的四条边有什么关系？',
        options: [
          { id: 'a', label: 'A', text: '四条边都相等' },
          { id: 'b', label: 'B', text: '只有对边相等' },
        ],
        correctOptionId: 'a',
        shuffleOptions: false,
        displayMode: 'list',
        feedback: '菱形四边相等。',
        maxAttempts: 2,
      },
    },
    {
      id: 'q2',
      kind: 'single_choice_question',
      title: '诊断题2：菱形判定',
      prompt: '继续判断你对菱形判定的基础是否稳定。',
      definition: {
        id: 'q2-definition',
        type: 'single_choice_question',
        stem: '下列哪个条件可以判定平行四边形是菱形？',
        question: '下列哪个条件可以判定平行四边形是菱形？',
        options: [
          { id: 'a', label: 'A', text: '两条对角线互相垂直' },
          { id: 'b', label: 'B', text: '四个角都是直角' },
        ],
        correctOptionId: 'a',
        shuffleOptions: false,
        displayMode: 'list',
        feedback: '对角线互相垂直可用于判定菱形。',
        maxAttempts: 2,
      },
    },
    {
      id: 'text-teach',
      kind: 'text',
      title: '菱形性质讲解',
      role: 'analysis_explanation',
      content: '菱形的边、角和对角线之间存在稳定关系。',
    },
    {
      id: 'q3',
      kind: 'single_choice_question',
      title: '练习题1：性质应用',
      prompt: '用一道练习题检验是否会应用菱形性质。',
      definition: {
        id: 'q3-definition',
        type: 'single_choice_question',
        stem: '菱形两条对角线有什么关系？',
        question: '菱形两条对角线有什么关系？',
        options: [
          { id: 'a', label: 'A', text: '互相垂直平分' },
          { id: 'b', label: 'B', text: '一定相等' },
        ],
        correctOptionId: 'a',
        shuffleOptions: false,
        displayMode: 'list',
        feedback: '菱形对角线互相垂直平分。',
        maxAttempts: 2,
      },
    },
    {
      id: 'q4',
      kind: 'single_choice_question',
      title: '练习题2：判定应用',
      prompt: '继续用练习题检验判定方法。',
      definition: {
        id: 'q4-definition',
        type: 'single_choice_question',
        stem: '已知平行四边形两条邻边相等，可以判定为什么图形？',
        question: '已知平行四边形两条邻边相等，可以判定为什么图形？',
        options: [
          { id: 'a', label: 'A', text: '菱形' },
          { id: 'b', label: 'B', text: '矩形' },
        ],
        correctOptionId: 'a',
        shuffleOptions: false,
        displayMode: 'list',
        feedback: '邻边相等的平行四边形是菱形。',
        maxAttempts: 2,
      },
    },
    {
      id: 'q5',
      kind: 'single_choice_question',
      title: '评估题：综合判断',
      prompt: '综合评估你对菱形性质与判定的掌握情况。',
      definition: {
        id: 'q5-definition',
        type: 'single_choice_question',
        stem: '下列关于菱形的说法，正确的是：',
        question: '下列关于菱形的说法，正确的是：',
        options: [
          { id: 'a', label: 'A', text: '对角线互相垂直平分' },
          { id: 'b', label: 'B', text: '对角线一定相等' },
        ],
        correctOptionId: 'a',
        shuffleOptions: false,
        displayMode: 'list',
        feedback: '综合评估题应聚焦完整掌握度。',
        maxAttempts: 2,
      },
    },
    {
      id: 'text-adjust',
      kind: 'text',
      title: '调整建议',
      role: 'summary',
      content: '根据评估结果决定是否补讲或进阶。',
    },
  ]
}

describe('agent-core', () => {
  afterEach(() => {
    process.env.DEEPSEEK_API_KEY = originalDeepseekKey
    vi.restoreAllMocks()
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

  it('falls back to a mock structured response when the model returns malformed json', async () => {
    process.env.DEEPSEEK_API_KEY = 'test-key'
    vi.spyOn(aiAdapters, 'isAiConfigured').mockReturnValue(true)
    vi.spyOn(aiAdapters, 'callTextModel').mockResolvedValue('not-json-at-all')

    const response = await generateStructuredResponse('wen', {
      responseId: 'resp-1',
      instruction: '继续当前课堂讲解',
      teachingMode: 'classroom',
      context: {
        subject: 'wen',
        items: [],
      },
    })

    expect(response.subject).toBe('wen')
    expect(response.items.length).toBeGreaterThan(0)
    expect(response.items.some((item) => item.kind === 'classroom_session')).toBe(true)
  })

  it('rejects image submissions with a clear message when Qwen vision is not configured', async () => {
    process.env.DEEPSEEK_API_KEY = 'test-key'
    vi.spyOn(aiAdapters, 'isAiConfigured').mockReturnValue(true)
    vi.spyOn(aiAdapters, 'isVisionConfigured').mockReturnValue(false)
    const visionSpy = vi.spyOn(aiAdapters, 'callVisionModel')

    await expect(
      generateStructuredResponse('shu', {
        question: '',
        imageDataUrls: ['data:image/png;base64,ZmFrZS1pbWFnZQ=='],
      }),
    ).rejects.toThrow('QWEN_API_KEY')

    expect(visionSpy).not.toHaveBeenCalled()
  })

  it('surfaces the missing-Qwen hint through the SSE failure event', async () => {
    process.env.DEEPSEEK_API_KEY = 'test-key'
    vi.spyOn(aiAdapters, 'isAiConfigured').mockReturnValue(true)
    vi.spyOn(aiAdapters, 'isVisionConfigured').mockReturnValue(false)

    const response = createSseResponse('shu', {
      question: '',
      imageDataUrls: ['data:image/png;base64,ZmFrZS1pbWFnZQ=='],
    })
    const output = await readResponseText(response)

    expect(output).toContain('response.failed')
    expect(output).toContain('QWEN_API_KEY')
    expect(output).toContain('暂时无法识别图片')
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
    const teachingAssist = response.items.find((item) => item.kind === 'teaching_assist')
    expect(teachingAssist?.kind).toBe('teaching_assist')
    if (teachingAssist?.kind === 'teaching_assist') {
      expect(teachingAssist.knowledgeCard?.summary).toBeTruthy()
      expect((teachingAssist.knowledgeCard?.bullets?.length ?? 0) > 0).toBe(true)
      expect(teachingAssist.knowledgeCard?.answerTemplate).toBeTruthy()
    }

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
      expect(session.suggestedActions.map((action) => action.label)).toEqual([
        '开始讲解',
        '先做诊断小测',
        '先抓关键点',
      ])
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
      expect(session.suggestedActions.map((action) => action.label)).toEqual([
        '开始讲解',
        '先做诊断小测',
        '先抓关键点',
      ])
    }
  })

  it('builds topic-specific wen knowledge cards for high-frequency reading question types', async () => {
    disableAiForTest()

    const rhetoricResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解比喻赏析题，带我分析表达效果。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const effectResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解句段作用题，带我判断内容和结构作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const rhetoricEffectResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解修辞作用题，带我分析修辞怎样增强表达效果。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const openingFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解开头作用题，带我分析首段怎样引出下文并奠定基调。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const midParagraphFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解中间段作用题，带我分析这段怎样承上启下并推动内容展开。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const summaryResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解内容概括题，带我概括段意和层意。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const characterResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解人物形象分析题，带我概括人物特点和品质。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const characterEmotionChangeResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解人物情感变化题，带我梳理人物情绪变化过程和原因。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const environmentEffectResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解环境描写作用题，带我分析景物氛围以及对人物和情节的影响。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const keywordMeaningResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解词语含义题，带我分析加点词在语境中的具体含义。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const flashbackFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解插叙作用题，带我分析插入往事对人物和情节的作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const characterImageChangeResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解人物形象变化题，带我分析人物前后变化和变化原因。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const minorCharacterFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解次要人物作用题，带我分析配角怎样衬托人物并推动情节。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const sentenceAppreciationResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解句子赏析题，带我分析这句话的写法和表达效果。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const sentenceMeaningResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解句段含义题，带我理解这句话的深层含义。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const themeEmotionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解主旨情感题，带我归纳文章主旨和思想感情。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const sceneryResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解写景句赏析题，带我分析景物特点和氛围作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const titleMeaningResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解标题含义题，带我分析标题的表层义、深层义和作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const titleFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解标题作用题，带我分析题目怎样概括内容并吸引读者。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const clueFunctionResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解线索作用题，带我判断线索怎样贯穿全文并服务主题。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const writingTechniqueResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解写作手法赏析题，带我分析表现手法和表达效果。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const paragraphStructureResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解段落结构作用题，带我判断中间段在结构上的作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const contrastTechniqueResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解对比手法作用题，带我分析对照双方和表达效果。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })
    const endingMeaningResponse = await generateStructuredResponse('wen', {
      question: '请用课堂模式讲解结尾含义与作用题，带我分析结尾段的深层含义和作用。',
      options: {
        audience: 'student',
        explainMode: 'interactive',
        teachingMode: 'classroom',
      },
    })

    const rhetoricAssist = rhetoricResponse.items.find((item) => item.kind === 'teaching_assist')
    const effectAssist = effectResponse.items.find((item) => item.kind === 'teaching_assist')
    const rhetoricEffectAssist = rhetoricEffectResponse.items.find((item) => item.kind === 'teaching_assist')
    const openingFunctionAssist = openingFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const midParagraphFunctionAssist = midParagraphFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const summaryAssist = summaryResponse.items.find((item) => item.kind === 'teaching_assist')
    const characterAssist = characterResponse.items.find((item) => item.kind === 'teaching_assist')
    const characterEmotionChangeAssist = characterEmotionChangeResponse.items.find((item) => item.kind === 'teaching_assist')
    const environmentEffectAssist = environmentEffectResponse.items.find((item) => item.kind === 'teaching_assist')
    const keywordMeaningAssist = keywordMeaningResponse.items.find((item) => item.kind === 'teaching_assist')
    const flashbackFunctionAssist = flashbackFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const characterImageChangeAssist = characterImageChangeResponse.items.find((item) => item.kind === 'teaching_assist')
    const minorCharacterFunctionAssist = minorCharacterFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const sentenceAppreciationAssist = sentenceAppreciationResponse.items.find((item) => item.kind === 'teaching_assist')
    const sentenceMeaningAssist = sentenceMeaningResponse.items.find((item) => item.kind === 'teaching_assist')
    const themeEmotionAssist = themeEmotionResponse.items.find((item) => item.kind === 'teaching_assist')
    const sceneryAssist = sceneryResponse.items.find((item) => item.kind === 'teaching_assist')
    const titleMeaningAssist = titleMeaningResponse.items.find((item) => item.kind === 'teaching_assist')
    const titleFunctionAssist = titleFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const clueFunctionAssist = clueFunctionResponse.items.find((item) => item.kind === 'teaching_assist')
    const writingTechniqueAssist = writingTechniqueResponse.items.find((item) => item.kind === 'teaching_assist')
    const paragraphStructureAssist = paragraphStructureResponse.items.find((item) => item.kind === 'teaching_assist')
    const contrastTechniqueAssist = contrastTechniqueResponse.items.find((item) => item.kind === 'teaching_assist')
    const endingMeaningAssist = endingMeaningResponse.items.find((item) => item.kind === 'teaching_assist')

    expect(rhetoricAssist?.kind).toBe('teaching_assist')
    expect(effectAssist?.kind).toBe('teaching_assist')
    expect(rhetoricEffectAssist?.kind).toBe('teaching_assist')
    expect(openingFunctionAssist?.kind).toBe('teaching_assist')
    expect(midParagraphFunctionAssist?.kind).toBe('teaching_assist')
    expect(summaryAssist?.kind).toBe('teaching_assist')
    expect(characterAssist?.kind).toBe('teaching_assist')
    expect(characterEmotionChangeAssist?.kind).toBe('teaching_assist')
    expect(environmentEffectAssist?.kind).toBe('teaching_assist')
    expect(keywordMeaningAssist?.kind).toBe('teaching_assist')
    expect(flashbackFunctionAssist?.kind).toBe('teaching_assist')
    expect(characterImageChangeAssist?.kind).toBe('teaching_assist')
    expect(minorCharacterFunctionAssist?.kind).toBe('teaching_assist')
    expect(sentenceAppreciationAssist?.kind).toBe('teaching_assist')
    expect(sentenceMeaningAssist?.kind).toBe('teaching_assist')
    expect(themeEmotionAssist?.kind).toBe('teaching_assist')
    expect(sceneryAssist?.kind).toBe('teaching_assist')
    expect(titleMeaningAssist?.kind).toBe('teaching_assist')
    expect(titleFunctionAssist?.kind).toBe('teaching_assist')
    expect(clueFunctionAssist?.kind).toBe('teaching_assist')
    expect(writingTechniqueAssist?.kind).toBe('teaching_assist')
    expect(paragraphStructureAssist?.kind).toBe('teaching_assist')
    expect(contrastTechniqueAssist?.kind).toBe('teaching_assist')
    expect(endingMeaningAssist?.kind).toBe('teaching_assist')

    if (rhetoricAssist?.kind === 'teaching_assist') {
      expect(rhetoricAssist.knowledgeCard?.title).toBe('修辞赏析四步法')
      expect(rhetoricAssist.knowledgeCard?.answerTemplate).toContain('运用了……修辞')
      expect(rhetoricAssist.knowledgeCard?.bullets?.[1]).toContain('本体和喻体')
    }

    if (effectAssist?.kind === 'teaching_assist') {
      expect(effectAssist.knowledgeCard?.title).toBe('作用题分析路径')
      expect(effectAssist.knowledgeCard?.answerTemplate).toContain('在内容上写出了')
      expect(effectAssist.knowledgeCard?.pitfalls?.[0]).toContain('空泛')
    }

    if (rhetoricEffectAssist?.kind === 'teaching_assist') {
      expect(rhetoricEffectAssist.knowledgeCard?.title).toBe('修辞作用分析路径')
      expect(rhetoricEffectAssist.knowledgeCard?.answerTemplate).toContain('运用了……修辞')
      expect(rhetoricEffectAssist.knowledgeCard?.pitfalls?.[0]).toContain('修辞名称')
    }

    if (openingFunctionAssist?.kind === 'teaching_assist') {
      expect(openingFunctionAssist.knowledgeCard?.title).toBe('开头作用分析路径')
      expect(openingFunctionAssist.knowledgeCard?.answerTemplate).toContain('开头通过写')
      expect(openingFunctionAssist.knowledgeCard?.bullets?.[1]).toContain('引出下文')
    }

    if (midParagraphFunctionAssist?.kind === 'teaching_assist') {
      expect(midParagraphFunctionAssist.knowledgeCard?.title).toBe('中间段作用分析法')
      expect(midParagraphFunctionAssist.knowledgeCard?.answerTemplate).toContain('中间这段既承接了上文')
      expect(midParagraphFunctionAssist.knowledgeCard?.bullets?.[1]).toContain('承接上文')
    }

    if (summaryAssist?.kind === 'teaching_assist') {
      expect(summaryAssist.knowledgeCard?.title).toBe('概括题作答路径')
      expect(summaryAssist.knowledgeCard?.answerTemplate).toContain('文章（语段）主要写了')
      expect(summaryAssist.knowledgeCard?.bullets?.[0]).toContain('按题干要求判断')
    }

    if (characterAssist?.kind === 'teaching_assist') {
      expect(characterAssist.knowledgeCard?.title).toBe('人物形象分析路径')
      expect(characterAssist.knowledgeCard?.answerTemplate).toContain('人物具有……的特点')
      expect(characterAssist.knowledgeCard?.bullets?.[0]).toContain('言行、心理、细节')
    }

    if (characterEmotionChangeAssist?.kind === 'teaching_assist') {
      expect(characterEmotionChangeAssist.knowledgeCard?.title).toBe('人物情感变化梳理法')
      expect(characterEmotionChangeAssist.knowledgeCard?.answerTemplate).toContain('人物情感先是')
      expect(characterEmotionChangeAssist.knowledgeCard?.pitfalls?.[0]).toContain('情绪词')
    }

    if (environmentEffectAssist?.kind === 'teaching_assist') {
      expect(environmentEffectAssist.knowledgeCard?.title).toBe('环境描写作用分析法')
      expect(environmentEffectAssist.knowledgeCard?.answerTemplate).toContain('环境描写通过写')
      expect(environmentEffectAssist.knowledgeCard?.bullets?.[1]).toContain('营造出的氛围')
    }

    if (keywordMeaningAssist?.kind === 'teaching_assist') {
      expect(keywordMeaningAssist.knowledgeCard?.title).toBe('词语含义拆解法')
      expect(keywordMeaningAssist.knowledgeCard?.answerTemplate).toContain('本义是……')
      expect(keywordMeaningAssist.knowledgeCard?.pitfalls?.[0]).toContain('词典义')
    }

    if (flashbackFunctionAssist?.kind === 'teaching_assist') {
      expect(flashbackFunctionAssist.knowledgeCard?.title).toBe('插叙作用分析法')
      expect(flashbackFunctionAssist.knowledgeCard?.answerTemplate).toContain('这里插叙了……内容')
      expect(flashbackFunctionAssist.knowledgeCard?.bullets?.[0]).toContain('插叙部分插入了什么')
    }

    if (characterImageChangeAssist?.kind === 'teaching_assist') {
      expect(characterImageChangeAssist.knowledgeCard?.title).toBe('人物形象变化分析法')
      expect(characterImageChangeAssist.knowledgeCard?.answerTemplate).toContain('人物原来……，后来变得……')
      expect(characterImageChangeAssist.knowledgeCard?.pitfalls?.[0]).toContain('前后差异')
    }

    if (minorCharacterFunctionAssist?.kind === 'teaching_assist') {
      expect(minorCharacterFunctionAssist.knowledgeCard?.title).toBe('次要人物作用分析法')
      expect(minorCharacterFunctionAssist.knowledgeCard?.answerTemplate).toContain('次要人物……，既从侧面突出了主要人物')
      expect(minorCharacterFunctionAssist.knowledgeCard?.pitfalls?.[0]).toContain('衬托主要人物')
    }

    if (sentenceAppreciationAssist?.kind === 'teaching_assist') {
      expect(sentenceAppreciationAssist.knowledgeCard?.title).toBe('句子赏析切入法')
      expect(sentenceAppreciationAssist.knowledgeCard?.answerTemplate).toContain('这句话运用了')
      expect(sentenceAppreciationAssist.knowledgeCard?.pitfalls?.[0]).toContain('生动形象')
    }

    if (sentenceMeaningAssist?.kind === 'teaching_assist') {
      expect(sentenceMeaningAssist.knowledgeCard?.title).toBe('句段含义拆解法')
      expect(sentenceMeaningAssist.knowledgeCard?.answerTemplate).toContain('表面写……，实际写出了……')
      expect(sentenceMeaningAssist.knowledgeCard?.pitfalls?.[0]).toContain('字面意思')
    }

    if (themeEmotionAssist?.kind === 'teaching_assist') {
      expect(themeEmotionAssist.knowledgeCard?.title).toBe('主旨情感归纳路径')
      expect(themeEmotionAssist.knowledgeCard?.answerTemplate).toContain('表达了……的情感')
      expect(themeEmotionAssist.knowledgeCard?.bullets?.[1]).toContain('情感线索')
    }

    if (sceneryAssist?.kind === 'teaching_assist') {
      expect(sceneryAssist.knowledgeCard?.title).toBe('写景句赏析路径')
      expect(sceneryAssist.knowledgeCard?.answerTemplate).toContain('景物描写写出了')
      expect(sceneryAssist.knowledgeCard?.bullets?.[1]).toContain('氛围')
    }

    if (titleMeaningAssist?.kind === 'teaching_assist') {
      expect(titleMeaningAssist.knowledgeCard?.title).toBe('标题含义分析法')
      expect(titleMeaningAssist.knowledgeCard?.answerTemplate).toContain('标题表面指')
      expect(titleMeaningAssist.knowledgeCard?.pitfalls?.[0]).toContain('字面意思')
    }

    if (titleFunctionAssist?.kind === 'teaching_assist') {
      expect(titleFunctionAssist.knowledgeCard?.title).toBe('标题作用分析路径')
      expect(titleFunctionAssist.knowledgeCard?.answerTemplate).toContain('标题点出')
      expect(titleFunctionAssist.knowledgeCard?.bullets?.[1]).toContain('吸引读者')
    }

    if (clueFunctionAssist?.kind === 'teaching_assist') {
      expect(clueFunctionAssist.knowledgeCard?.title).toBe('线索作用分析路径')
      expect(clueFunctionAssist.knowledgeCard?.answerTemplate).toContain('作为线索')
      expect(clueFunctionAssist.knowledgeCard?.bullets?.[1]).toContain('串联全文')
    }

    if (writingTechniqueAssist?.kind === 'teaching_assist') {
      expect(writingTechniqueAssist.knowledgeCard?.title).toBe('写作手法赏析路径')
      expect(writingTechniqueAssist.knowledgeCard?.answerTemplate).toContain('运用了……写作手法')
      expect(writingTechniqueAssist.knowledgeCard?.pitfalls?.[1]).toContain('修辞手法')
    }

    if (paragraphStructureAssist?.kind === 'teaching_assist') {
      expect(paragraphStructureAssist.knowledgeCard?.title).toBe('段落结构作用分析法')
      expect(paragraphStructureAssist.knowledgeCard?.answerTemplate).toContain('该段位于……位置')
      expect(paragraphStructureAssist.knowledgeCard?.bullets?.[0]).toContain('开头、中间还是结尾')
    }

    if (contrastTechniqueAssist?.kind === 'teaching_assist') {
      expect(contrastTechniqueAssist.knowledgeCard?.title).toBe('对比手法作用路径')
      expect(contrastTechniqueAssist.knowledgeCard?.answerTemplate).toContain('作者把……与……进行对比')
      expect(contrastTechniqueAssist.knowledgeCard?.bullets?.[0]).toContain('形成对比的双方')
    }

    if (endingMeaningAssist?.kind === 'teaching_assist') {
      expect(endingMeaningAssist.knowledgeCard?.title).toBe('结尾含义与作用路径')
      expect(endingMeaningAssist.knowledgeCard?.answerTemplate).toContain('结尾表面写……')
      expect(endingMeaningAssist.knowledgeCard?.pitfalls?.[1]).toContain('升华主旨')
    }
  })

  it('backfills a real practice question when a practice stage only carries explanatory text', () => {
    const session: ClassroomSessionContentItem = {
      id: 'wen-session-practice-fallback',
      kind: 'classroom_session',
      title: '课堂会话',
      phase: 'practice',
      phaseLabel: '练习阶段',
      objective: '用练习题检查即时理解程度。',
      learnerState: '正在专项练习。',
      teacherDirective: '现在进入专项练习。',
      mastery: 'developing',
      focusPoints: ['比喻识别', '表达作用'],
      suggestedActions: [],
      progressMode: 'sequential',
      currentStageId: 'wen-stage-practice',
      currentStageIndex: 3,
      stages: [
        {
          id: 'wen-stage-diagnose',
          title: '诊断定位',
          kind: 'bridge',
          order: 1,
          objective: '先做诊断。',
          teacherScript: '先做诊断。',
          itemIds: ['diagnose-question'],
        },
        {
          id: 'wen-stage-teach',
          title: '系统讲解',
          kind: 'teach',
          order: 2,
          objective: '系统讲解。',
          teacherScript: '先讲解。',
          itemIds: ['teach-text'],
        },
        {
          id: 'wen-stage-practice',
          title: '专项练习',
          kind: 'practice',
          order: 3,
          objective: '专项练习。',
          teacherScript: '进入专项练习。',
          itemIds: ['practice-text'],
        },
        {
          id: 'wen-stage-assess',
          title: '综合评估',
          kind: 'assess',
          order: 4,
          objective: '综合评估。',
          teacherScript: '进入综合评估。',
          itemIds: ['assess-text'],
        },
        {
          id: 'wen-stage-adjust',
          title: '动态调整',
          kind: 'review_choice',
          order: 5,
          objective: '动态调整。',
          teacherScript: '进入动态调整。',
          itemIds: ['adjust-text'],
        },
      ],
    }

    const items: ContentItem[] = [
      session,
      {
        id: 'diagnose-question',
        kind: 'single_choice_question',
        title: '诊断题',
        prompt: '先判断基础。',
        definition: {
          id: 'diagnose-question-definition',
          type: 'single_choice_question',
          stem: '哪一项是比喻？',
          question: '哪一项是比喻？',
          options: [
            { id: 'a', label: 'A', text: '像火一样热烈' },
            { id: 'b', label: 'B', text: '今天下雨了' },
          ],
          correctOptionId: 'a',
          shuffleOptions: false,
          displayMode: 'list',
          feedback: '抓住喻词和相似点。',
          maxAttempts: 2,
        },
      },
      {
        id: 'teach-text',
        kind: 'text',
        title: '系统讲解',
        role: 'analysis_explanation',
        content: '先讲清比喻的本体、喻体和相似点。',
      },
      {
        id: 'practice-text',
        kind: 'text',
        title: '专项练习说明',
        role: 'strategy_analysis',
        content: '这一步用于检查即时理解程度。',
      },
      {
        id: 'practice-question',
        kind: 'free_response_question',
        title: '练习题',
        prompt: '请说明这处比喻的表达作用。',
        definition: {
          id: 'practice-question-definition',
          type: 'free_response_question',
          stem: '请说明这处比喻的表达作用。',
          prompt: '请说明这处比喻的表达作用。',
          placeholder: '先说本体和喻体，再说明表达效果。',
          maxLength: 180,
          useMathTokens: false,
          expectedKeywords: ['本体', '喻体', '表达作用'],
          rubric: ['说清相似点', '说明表达效果'],
          autosave: true,
          maxAttempts: 2,
        },
      },
      {
        id: 'assess-text',
        kind: 'text',
        title: '综合评估依据',
        role: 'verification',
        content: '综合评估当前掌握情况。',
      },
      {
        id: 'adjust-text',
        kind: 'text',
        title: '动态调整策略',
        role: 'method_summary',
        content: '根据评估决定补讲或进阶。',
      },
    ]

    const normalized = normalizeClassroomSessionItem('wen', items, session)
    const practiceStage = normalized.stages.find((stage) => stage.kind === 'practice')

    expect(practiceStage?.itemIds).toContain('practice-question')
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

  it('normalizes malformed classroom session stages before exposing the current phase', () => {
    const items = createMalformedClassroomContextItems()
    const session = items[0] as ClassroomSessionContentItem
    const normalized = normalizeClassroomSessionItem('shu', items, session)
    const currentStage = normalized.stages.find((stage) => stage.id === normalized.currentStageId)
    const assessStage = normalized.stages.find((stage) => stage.kind === 'assess')

    expect(normalized.phase).toBe('diagnose')
    expect(normalized.currentStageIndex).toBe(1)
    expect(currentStage?.kind).toBe('bridge')
    expect(currentStage?.itemIds).toEqual(['q1', 'q2'])
    expect(assessStage?.itemIds).toEqual(['q5'])
  })

  it('normalizes stale classroom context before resolving passive followup transitions', async () => {
    disableAiForTest()

    const response = await generateStructuredResponse('shu', {
      responseId: 'resp-stale-followup',
      instruction: '请继续这节课。',
      mode: 'followup',
      teachingMode: 'classroom',
      context: {
        subject: 'shu',
        items: createMalformedClassroomContextItems(),
      },
    })

    const session = response.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      const currentStage = session.stages.find((stage) => stage.id === session.currentStageId)
      expect(session.phase).toBe('diagnose')
      expect(session.currentStageIndex).toBe(1)
      expect(currentStage?.kind).toBe('bridge')
    }
  })

  it('advances from the normalized diagnose stage instead of a stale assess stage after a correct interaction', async () => {
    disableAiForTest()

    const response = await generateStructuredResponse('shu', {
      responseId: 'resp-stale-correct',
      instruction: '',
      mode: 'followup',
      teachingMode: 'classroom',
      classroomInteraction: {
        id: 'stale-stage-correct',
        itemId: 'q1',
        itemTitle: '诊断题1：菱形性质',
        kind: 'single_choice_question',
        outcome: 'correct',
        feedback: '学生答对了诊断题。',
      },
      context: {
        subject: 'shu',
        items: createMalformedClassroomContextItems(),
      },
    })

    const session = response.items.find((item) => item.kind === 'classroom_session')
    expect(session?.kind).toBe('classroom_session')
    if (session?.kind === 'classroom_session') {
      const currentStage = session.stages.find((stage) => stage.id === session.currentStageId)
      expect(session.phase).toBe('teach')
      expect(session.currentStageIndex).toBe(2)
      expect(currentStage?.kind).toBe('teach')
    }
  })

  it('rebuilds diagnose stage content when a stale bridge stage incorrectly points to teaching visuals', () => {
    const items = createMalformedClassroomContextItems()
    const session = items[0] as ClassroomSessionContentItem
    session.phase = 'diagnose'
    session.phaseLabel = '诊断阶段'
    session.stages[0] = {
      ...session.stages[0]!,
      kind: 'bridge',
      title: '诊断定位',
      itemIds: ['text-teach'],
    }

    const normalized = normalizeClassroomSessionItem('shu', items, session)
    const currentStage = normalized.stages.find((stage) => stage.id === normalized.currentStageId)

    expect(normalized.phase).toBe('diagnose')
    expect(currentStage?.kind).toBe('bridge')
    expect(currentStage?.itemIds).toEqual(['q1', 'q2'])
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
