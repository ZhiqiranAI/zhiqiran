// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { StructuredResponse } from '@zhiqiran/mvp-protocol'
import { ClassroomStage } from './ClassroomStage'
import { buildCanonicalClassroomInstruction } from './classroom-action-copy'

vi.mock('./RichStudyComponentCards', () => ({
  MultipleChoiceQuestionCard: ({ item }: { item: { title: string } }) => (
    <div data-testid="multiple-choice-card">{item.title}</div>
  ),
  FreeResponseQuestionCard: ({ item }: { item: { title: string } }) => (
    <div data-testid="free-response-card">{item.title}</div>
  ),
  StepwiseSolutionQuestionCard: ({ item }: { item: { title: string } }) => (
    <div data-testid="stepwise-solution-card">{item.title}</div>
  ),
  FormulaInputQuestionCard: () => null,
  GeometryLabCard: () => null,
  TeachingAssistCard: () => null,
  FunctionPlotterCard: ({ parameterValues }: { parameterValues?: Record<string, number> }) => (
    <div data-testid="plotter-values">{JSON.stringify(parameterValues ?? {})}</div>
  ),
  ParameterSliderGroupCard: ({
    values,
    onValuesChange,
  }: {
    values?: Record<string, number>
    onValuesChange?: (nextValues: Record<string, number>) => void
  }) => (
    <div>
      <div data-testid="slider-values">{JSON.stringify(values ?? {})}</div>
      <button
        type="button"
        onClick={() =>
          onValuesChange?.({
            ...(values ?? {}),
            a: 2,
            h: 3,
            k: -3.5,
          })
        }
      >
        update-sliders
      </button>
    </div>
  ),
}))

vi.mock('./SingleChoiceQuestionCard', () => ({
  SingleChoiceQuestionCard: () => null,
}))

vi.mock('./MarkdownBlock', () => ({
  MarkdownBlock: ({ content }: { content: string }) => <div>{content}</div>,
}))

vi.mock('../wen/WenSourcePanel', () => ({
  WenSourcePanel: () => null,
}))

function createClassroomResponse(): StructuredResponse {
  return {
    responseId: 'resp-classroom-stage',
    subject: 'shu',
    title: '二次函数顶点探究',
    summary: 'summary',
    items: [
      {
        id: 'session1',
        kind: 'classroom_session',
        title: '课堂会话',
        phase: 'teach',
        phaseLabel: '讲解',
        objective: '理解顶点式与参数联动。',
        learnerState: 'unknown',
        teacherDirective: '观察参数变化。',
        mastery: 'developing',
        focusPoints: ['顶点', '开口'],
        suggestedActions: [],
        progressMode: 'sequential',
        currentStageId: 'stage1',
        currentStageIndex: 1,
        stages: [
          {
            id: 'stage1',
            title: '参数探索',
            kind: 'teach',
            order: 1,
            objective: '观察参数变化。',
            teacherScript: '调整参数并观察。',
            itemIds: ['text1', 'func1', 'slider1'],
          },
        ],
      },
      {
        id: 'text1',
        kind: 'text',
        title: '讲解',
        role: 'analysis_explanation',
        content: '请观察参数变化。',
      },
      {
        id: 'func1',
        kind: 'function_plotter',
        title: '二次函数图像',
        config: {
          functions: [
            {
              id: 'f',
              expr: 'a*(x-h)^2 + k',
              color: '#2563eb',
              lineWidth: 3,
              lineStyle: 'solid',
              visible: true,
              label: 'f(x)',
            },
          ],
          xRange: [-5, 5],
          yRange: [-5, 5],
          showGrid: true,
          showLegend: false,
          showIntercepts: false,
          showVertex: true,
          showVertexCoordinates: true,
          showAxisOfSymmetry: false,
          showRoots: false,
          showSamplePoints: false,
          sampleDensity: 12,
          showDomainMask: false,
          showRangeHint: false,
          interactivePoints: [],
          linkedSliders: [
            { sliderId: 'a', targetId: 'a' },
            { sliderId: 'h', targetId: 'h' },
            { sliderId: 'k', targetId: 'k' },
          ],
        },
      },
      {
        id: 'slider1',
        kind: 'parameter_slider_group',
        title: '参数调节',
        config: {
          sliders: [
            { id: 'a', label: '参数 a', value: 1 },
            { id: 'h', label: '参数 h', value: 2 },
            { id: 'k', label: '参数 k', value: -1 },
          ],
          min: -5,
          max: 5,
          step: 0.5,
          defaultValue: 0,
          showValue: true,
          formatValue: '0.0',
          layout: 'horizontal',
          bindTargets: ['f'],
        },
      },
    ],
  }
}

describe('ClassroomStage', () => {
  it('propagates slider updates from the stage host to the plotter card', async () => {
    render(
      <ClassroomStage
        response={createClassroomResponse()}
        subject="shu"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => createClassroomResponse()}
      />,
    )

    await waitFor(() => {
      expect(screen.getByTestId('slider-values').textContent).toBe('{"a":1,"h":2,"k":-1}')
      expect(screen.getByTestId('plotter-values').textContent).toBe('{"a":1,"h":2,"k":-1}')
    })

    fireEvent.click(screen.getByRole('button', { name: 'update-sliders' }))

    await waitFor(() => {
      expect(screen.getByTestId('slider-values').textContent).toBe('{"a":2,"h":3,"k":-3.5}')
      expect(screen.getByTestId('plotter-values').textContent).toBe('{"a":2,"h":3,"k":-3.5}')
    })
  })

  it('submits classroom questions with current stage context and renders the followup answer', async () => {
    const onClassroomQuestion = vi.fn().mockResolvedValue({
      responseId: 'resp-question-followup',
      subject: 'shu',
      title: '参数探索补充讲解',
      summary: 'summary',
      items: [
        {
          id: 'session-followup',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'teach',
          phaseLabel: '讲解',
          objective: '理解顶点式与参数联动。',
          learnerState: 'unknown',
          teacherDirective: '仍然围绕参数与顶点解释。',
          mastery: 'developing',
          focusPoints: ['顶点', '开口'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'stage1',
          currentStageIndex: 1,
          stages: [
            {
              id: 'stage1',
              title: '参数探索',
              kind: 'teach',
              order: 1,
              objective: '观察参数变化。',
              teacherScript: '调整参数并观察。',
              itemIds: ['text-followup'],
            },
          ],
        },
        {
          id: 'text-followup',
          kind: 'text',
          title: '补充讲解',
          role: 'analysis_explanation',
          content: '参数 a 会改变开口大小，但不会直接改变顶点位置。',
        },
      ],
    } satisfies StructuredResponse)

    render(
      <ClassroomStage
        response={createClassroomResponse()}
        subject="shu"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={onClassroomQuestion}
      />,
    )

    await waitFor(() => {
      expect(screen.getAllByLabelText('课堂疑问对话框').length).toBeGreaterThan(0)
    })
    const dialog = screen.getAllByLabelText('课堂疑问对话框').at(-1)!
    expect(screen.queryByRole('button', { name: '课堂疑问' })).toBeNull()
    expect(dialog.textContent).not.toContain('当前知识焦点')
    expect(dialog.textContent).not.toContain('可以随时针对当前知识点提问')
    expect(dialog.textContent).not.toContain('支持继续追问同一知识点')
    fireEvent.change(within(dialog).getByRole('textbox'), {
      target: { value: '为什么参数 a 改了以后顶点没有变化？' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: '发送疑问' }))

    await waitFor(() => {
      expect(onClassroomQuestion).toHaveBeenCalledTimes(1)
    })

    expect(onClassroomQuestion).toHaveBeenCalledWith(
      expect.objectContaining({
        question: '为什么参数 a 改了以后顶点没有变化？',
        sessionTitle: '课堂会话',
        phase: 'teach',
        phaseLabel: '讲解',
        stageId: 'stage1',
        stageTitle: '参数探索',
        stageObjective: '观察参数变化。',
        teacherDirective: '调整参数并观察。',
        relatedItemTitles: ['讲解', '二次函数图像', '参数调节'],
      }),
    )

    await screen.findByText('参数探索补充讲解')
    expect(dialog.textContent).toContain('参数 a 会改变开口大小，但不会直接改变顶点位置。')
  })

  it('renders the current stage content based on the actual current stage instead of a stale session phase', () => {
    const response = createClassroomResponse()
    const session = response.items.find((item) => item.kind === 'classroom_session')
    if (session?.kind === 'classroom_session') {
      session.phase = 'assess'
      session.phaseLabel = '评估'
      session.currentStageId = 'stage-diagnose'
      session.currentStageIndex = 1
      session.stages = [
        {
          id: 'stage-diagnose',
          title: '诊断定位',
          kind: 'bridge',
          order: 1,
          objective: '先判断是否掌握菱形性质。',
          teacherScript: '先做基础诊断。',
          itemIds: ['text-diagnose'],
        },
        {
          id: 'stage-assess',
          title: '综合评估',
          kind: 'assess',
          order: 2,
          objective: '综合判断掌握度。',
          teacherScript: '进入综合评估。',
          itemIds: ['text-assess'],
        },
      ]
    }
    response.items = [
      session!,
      {
        id: 'text-diagnose',
        kind: 'text',
        title: '诊断说明',
        role: 'problem_understanding',
        content: '这里是诊断内容。',
      },
      {
        id: 'text-assess',
        kind: 'text',
        title: '评估说明',
        role: 'verification',
        content: '这里是评估内容。',
      },
    ]

    render(
      <ClassroomStage
        response={response}
        subject="shu"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => response}
      />,
    )

    expect(screen.queryByLabelText('课堂闭环进度')).toBeNull()
    expect(screen.getAllByText('诊断定位').length).toBeGreaterThan(0)
  })

  it('prefers diagnostic content over teaching visuals for bridge stages', () => {
    const response = createClassroomResponse()
    const session = response.items.find((item) => item.kind === 'classroom_session')
    if (session?.kind === 'classroom_session') {
      session.phase = 'diagnose'
      session.phaseLabel = '诊断'
      session.currentStageId = 'stage-diagnose'
      session.currentStageIndex = 1
      session.stages = [
        {
          id: 'stage-diagnose',
          title: '诊断定位',
          kind: 'bridge',
          order: 1,
          objective: '先判断是否掌握顶点与对称轴关系。',
          teacherScript: '先做一轮基础诊断。',
          itemIds: ['text-diagnose', 'func1', 'slider1'],
        },
      ]
    }
    response.items = [
      session!,
      {
        id: 'text-diagnose',
        kind: 'text',
        title: '课堂诊断',
        role: 'problem_understanding',
        content: '先判断你是否已经建立顶点与对称轴的基本对应。',
      },
      ...response.items.filter((item) => item.id === 'func1' || item.id === 'slider1'),
    ]

    render(
      <ClassroomStage
        response={response}
        subject="shu"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => response}
      />,
    )

    expect(screen.getByText('先判断你是否已经建立顶点与对称轴的基本对应。')).toBeTruthy()
    expect(screen.queryByLabelText('课堂闭环进度')).toBeNull()
  })

  it('renders a meaningful fallback lesson card instead of an empty wen visual placeholder', () => {
    const response: StructuredResponse = {
      responseId: 'resp-wen-empty-stage',
      subject: 'wen',
      title: '诗歌课堂',
      summary: 'summary',
      items: [
        {
          id: 'wen-session',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'teach',
          phaseLabel: '讲解',
          objective: '理解前三句的起兴手法。',
          learnerState: 'unknown',
          teacherDirective: '先回到文本依据，再说明起兴如何引出主旨。',
          mastery: 'developing',
          focusPoints: ['起兴手法', '文本依据', '表达效果'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'wen-stage-teach',
          currentStageIndex: 2,
          stages: [
            {
              id: 'wen-stage-teach',
              title: '讲解起兴手法',
              kind: 'teach',
              order: 2,
              objective: '理解前三句的起兴手法。',
              teacherScript: '先回到前三句，再说明起兴怎样为后文蓄势。',
              itemIds: [],
            },
          ],
        },
      ],
    }

    render(
      <ClassroomStage
        response={response}
        subject="wen"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => response}
      />,
    )

    expect(screen.queryByText('课堂阅读区')).toBeNull()
    expect(screen.getAllByText('讲解起兴手法').length).toBeGreaterThan(0)
    expect(screen.getByText(/阶段目标：理解前三句的起兴手法/)).toBeTruthy()
    expect(screen.getByText(/讲解抓手：先回到前三句，再说明起兴怎样为后文蓄势/)).toBeTruthy()
    expect(screen.getByText(/当前重点：起兴手法；文本依据；表达效果/)).toBeTruthy()
  })

  it('submits canonical classroom instructions even when raw action copy is ambiguous', () => {
    const response: StructuredResponse = {
      responseId: 'resp-wen-action-normalized',
      subject: 'wen',
      title: '比喻赏析课堂',
      summary: 'summary',
      items: [
        {
          id: 'wen-session',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'teach',
          phaseLabel: '讲解',
          objective: '理解比喻表达效果的三步分析法。',
          learnerState: 'unknown',
          teacherDirective: '先完成当前讲解，再进入练习。',
          mastery: 'developing',
          focusPoints: ['三步法', '相似点分析', '表达效果'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'wen-stage-teach',
          currentStageIndex: 2,
          stages: [
            {
              id: 'wen-stage-teach',
              title: '系统讲解',
              kind: 'teach',
              order: 2,
              objective: '理解比喻表达效果的三步分析法。',
              teacherScript: '我们已经学习了三步法，现在来做一组练习。',
              itemIds: ['wen-text'],
              actions: [
                {
                  id: 'raw-practice',
                  label: '进入下一题练习',
                  instruction: '进入下一题练习。',
                },
              ],
            },
          ],
        },
        {
          id: 'wen-text',
          kind: 'text',
          title: '系统讲解',
          role: 'analysis_explanation',
          content: '先判断本体和喻体的相似点，再说明表达效果。',
        },
      ],
    }
    const onClassroomAction = vi.fn()

    render(
      <ClassroomStage
        response={response}
        subject="wen"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={onClassroomAction}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => response}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /开始练习/ }))

    expect(onClassroomAction).toHaveBeenCalledWith(
      buildCanonicalClassroomInstruction('开始练习', 'teach'),
    )
  })

  it('renders practice questions on the classroom stage for wen question components beyond single choice', () => {
    const response: StructuredResponse = {
      responseId: 'resp-wen-practice-question',
      subject: 'wen',
      title: '比喻赏析专项练习',
      summary: 'summary',
      items: [
        {
          id: 'wen-session',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'practice',
          phaseLabel: '练习',
          objective: '用练习题检查即时理解程度。',
          learnerState: 'developing',
          teacherDirective: '现在进入专项练习，检查你是否已经能独立完成这一类题。',
          mastery: 'developing',
          focusPoints: ['多比喻识别', '比喻间关系', '综合表达作用'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'wen-stage-practice',
          currentStageIndex: 3,
          stages: [
            {
              id: 'wen-stage-practice',
              title: '专项练习',
              kind: 'practice',
              order: 3,
              objective: '用练习题检查即时理解程度。',
              teacherScript: '现在进入专项练习，检查你是否已经能独立完成这一类题。',
              itemIds: ['practice-text', 'practice-mcq'],
            },
          ],
        },
        {
          id: 'practice-text',
          kind: 'text',
          title: '专项练习说明',
          role: 'strategy_analysis',
          content: '先审题，再判断多个比喻之间的关系。',
        },
        {
          id: 'practice-mcq',
          kind: 'multiple_choice_question',
          title: '进阶练习题',
          prompt: '请选择所有正确项。',
          definition: {
            id: 'practice-mcq-definition',
            type: 'multiple_choice_question',
            stem: '下列对多重比喻表达作用的分析，哪些是恰当的？',
            question: '下列对多重比喻表达作用的分析，哪些是恰当的？',
            options: [
              { id: 'a', label: 'A', text: '层层推进人物情感' },
              { id: 'b', label: 'B', text: '只是在重复同一个意思' },
            ],
            correctOptionIds: ['a'],
            maxSelections: 2,
            shuffleOptions: false,
            feedback: '多重比喻需要看各喻体如何共同服务表达。',
            maxAttempts: 2,
          },
        },
      ],
    }

    render(
      <ClassroomStage
        response={response}
        subject="wen"
        busy={false}
        voiceEnabled={false}
        canSave={false}
        isFullscreen={false}
        onVoiceToggle={() => undefined}
        onToggleFullscreen={() => undefined}
        onSaveNotebook={() => undefined}
        onClassroomAction={() => undefined}
        onClassroomInteraction={() => undefined}
        onClassroomQuestion={async () => response}
      />,
    )

    expect(screen.getByTestId('multiple-choice-card').textContent).toBe('进阶练习题')
  })
})
