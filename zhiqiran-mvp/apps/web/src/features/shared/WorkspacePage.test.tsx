// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StructuredResponse } from '@zhiqiran/mvp-protocol'
import { WorkspacePage } from './WorkspacePage'
import {
  clearWenRuntimeConversation,
  loadWenRuntimeConversation,
  saveWenRuntimeConversation,
} from '../wen/wen-memory-runtime'

const consumeSubjectStreamMock = vi.fn()
const consumeStructuredStreamMock = vi.fn()
const classroomStagePropsSpy = vi.fn()

vi.mock('./stream-client', () => ({
  consumeSubjectStream: (...args: unknown[]) => consumeSubjectStreamMock(...args),
  consumeStructuredStream: (...args: unknown[]) => consumeStructuredStreamMock(...args),
}))

vi.mock('./ResultFeed', () => ({
  ResultFeed: ({ response }: { response: StructuredResponse }) => (
    <div>{`result:${response.title}`}</div>
  ),
}))

vi.mock('./ClassroomStage', () => ({
  ClassroomStage: ({
    response,
    onClassroomQuestion,
  }: {
    response: StructuredResponse
    onClassroomQuestion: (payload: {
      question: string
      stageTitle?: string
      teacherDirective?: string
      narrative?: string
    }) => Promise<StructuredResponse>
  }) => {
    classroomStagePropsSpy({ response, onClassroomQuestion })
    return (
      <div>
        <div>{`classroom:${response.title}`}</div>
        <button
          type="button"
          onClick={() =>
            void onClassroomQuestion({
              question: '为什么这里先看顶点？',
              stageTitle: '参数探索',
              teacherDirective: '先看顶点与对称轴。',
              narrative: '当前先围绕顶点和开口理解函数图像。',
            })
          }
        >
          ask-classroom-question
        </button>
      </div>
    )
  },
}))

vi.mock('./NotebookLibrary', () => ({
  NotebookLibrary: () => <div>NotebookLibrary</div>,
}))

vi.mock('./WorkspaceSettingsDrawer', () => ({
  WorkspaceSettingsDrawer: () => null,
}))

vi.mock('./Composer', () => ({
  Composer: () => <div>Composer</div>,
}))

vi.mock('../../components/theme-mode', () => ({
  applyThemeMode: () => undefined,
}))

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

function createStoredTurn(overrides?: Partial<{
  id: string
  title: string
  question: string
  status: 'loading' | 'done' | 'error'
  response: StructuredResponse | null
}>) {
  const response =
    overrides?.response === undefined
      ? ({
          responseId: `${overrides?.id ?? 'resp'}-id`,
          subject: 'shu',
          title: overrides?.title ?? '旧课堂内容',
          summary: '旧内容摘要',
          items: [],
        } satisfies StructuredResponse)
      : overrides.response

  return {
    id: overrides?.id ?? 'turn-old',
    userText: overrides?.question ?? '旧的一元二次方程内容',
    response,
    status: overrides?.status ?? 'done',
    createdAt: Date.now() - 1000,
  }
}

describe('WorkspacePage scene cache reset', () => {
  beforeEach(() => {
    cleanup()
    localStorage.clear()
    clearWenRuntimeConversation()
    consumeSubjectStreamMock.mockReset()
    consumeStructuredStreamMock.mockReset()
    classroomStagePropsSpy.mockReset()
    window.history.pushState({}, '', '/workspace/shu?__debug_runtime=1')
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    localStorage.clear()
    clearWenRuntimeConversation()
  })

  it('clears persisted conversation when re-entering the workspace route', async () => {
    localStorage.setItem(
      'zhiqiran-workspace-conversation:shu',
      JSON.stringify([
        createStoredTurn({
          title: '旧的一元二次方程课堂',
          status: 'loading',
          response: null,
        }),
      ]),
    )

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')

    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('zhiqiran-workspace-conversation:shu') ?? '[]')).toEqual([])
    })
    expect(screen.queryByText('旧的一元二次方程课堂')).toBeNull()
    expect(screen.queryByText(/课堂正在调整：/)).toBeNull()
  })

  it('clears previous note session before starting a new note scene', async () => {
    localStorage.setItem(
      'zhiqiran-workspace-conversation:shu',
      JSON.stringify([createStoredTurn({ title: '旧笔记内容' })]),
    )

    const deferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(deferred.promise)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.click(screen.getByRole('button', { name: /整理二次函数知识框架/ }))

    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem('zhiqiran-workspace-conversation:shu') ?? '[]')
      expect(stored).toHaveLength(1)
      expect(stored[0]?.userText).toContain('整理二次函数的核心知识框架')
      expect(stored[0]?.status).toBe('loading')
    })
    expect(screen.queryByText('旧笔记内容')).toBeNull()

    deferred.resolve({
      responseId: 'resp-note-new',
      subject: 'shu',
      title: '新的二次函数笔记',
      summary: 'summary',
      items: [],
    })

    await screen.findByText('result:新的二次函数笔记')
  })

  it('clears previous classroom session and closes loading prompt after the new scene initializes', async () => {
    localStorage.setItem(
      'zhiqiran-workspace-conversation:shu',
      JSON.stringify([createStoredTurn({ title: '旧课堂内容' })]),
    )

    const deferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(deferred.promise)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'classroom' } })
    await screen.findByText('从这节课开始边学边练边调整')

    fireEvent.click(screen.getByRole('button', { name: /二次函数与顶点/ }))

    await screen.findByText(/课堂正在调整：/)
    expect(screen.queryByText('旧课堂内容')).toBeNull()

    deferred.resolve({
      responseId: 'resp-classroom-new',
      subject: 'shu',
      title: '新的二次函数课堂',
      summary: 'summary',
      items: [],
    })

    await screen.findByText('classroom:新的二次函数课堂')
    await waitFor(() => {
      expect(screen.queryByText(/课堂正在调整：/)).toBeNull()
    })
  })

  it('clears previous scene state when switching from note mode to classroom mode', async () => {
    const deferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(deferred.promise)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.click(screen.getByRole('button', { name: /整理二次函数知识框架/ }))

    deferred.resolve({
      responseId: 'resp-note-switch',
      subject: 'shu',
      title: '切换前的二次函数笔记',
      summary: 'summary',
      items: [],
    })

    await screen.findByText('result:切换前的二次函数笔记')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'classroom' } })

    await screen.findByText('从这节课开始边学边练边调整')
    expect(screen.queryByText('result:切换前的二次函数笔记')).toBeNull()
    expect(JSON.parse(localStorage.getItem('zhiqiran-workspace-conversation:shu') ?? '[]')).toEqual([])
  })

  it('clears persisted classroom cache after a browser-style remount', async () => {
    const deferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(deferred.promise)

    const view = render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'classroom' } })
    await screen.findByText('从这节课开始边学边练边调整')
    fireEvent.click(screen.getByRole('button', { name: /二次函数与顶点/ }))

    deferred.resolve({
      responseId: 'resp-classroom-refresh',
      subject: 'shu',
      title: '刷新前的课堂内容',
      summary: 'summary',
      items: [],
    })

    await screen.findByText('classroom:刷新前的课堂内容')
    expect(JSON.parse(localStorage.getItem('zhiqiran-workspace-conversation:shu') ?? '[]')).toHaveLength(1)

    view.unmount()
    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem('zhiqiran-workspace-conversation:shu') ?? '[]')).toEqual([])
    })
    expect(screen.queryByText('classroom:刷新前的课堂内容')).toBeNull()
  })

  it('clears wen runtime conversation when re-entering the workspace route', async () => {
    saveWenRuntimeConversation([
      {
        ...createStoredTurn({
          id: 'wen-old-turn',
          title: '旧语文课堂内容',
          question: '旧语文问题',
          status: 'loading',
          response: null,
        }),
        taskType: 'modern_reading',
      },
    ])

    render(<WorkspacePage subject="wen" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    await waitFor(() => {
      expect(loadWenRuntimeConversation()).toEqual([])
    })
    expect(screen.queryByText('旧语文课堂内容')).toBeNull()
  })

  it('submits classroom questions through the side channel without replacing the main classroom response', async () => {
    const classroomDeferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(classroomDeferred.promise)
    consumeStructuredStreamMock.mockResolvedValueOnce({
      responseId: 'resp-classroom-question',
      subject: 'shu',
      title: '课堂补充讲解',
      summary: 'summary',
      items: [],
    } satisfies StructuredResponse)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'classroom' } })
    await screen.findByText('从这节课开始边学边练边调整')
    fireEvent.click(screen.getByRole('button', { name: /二次函数与顶点/ }))

    classroomDeferred.resolve({
      responseId: 'resp-classroom-main',
      subject: 'shu',
      title: '新的二次函数课堂',
      summary: 'summary',
      items: [
        {
          id: 'session-main',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'teach',
          phaseLabel: '讲解',
          objective: '理解顶点、对称轴和最值。',
          learnerState: 'developing',
          teacherDirective: '先围绕顶点和对称轴建立图像直觉。',
          mastery: 'developing',
          focusPoints: ['顶点', '对称轴'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'stage-main',
          currentStageIndex: 1,
          stages: [
            {
              id: 'stage-main',
              title: '参数探索',
              kind: 'teach',
              order: 1,
              objective: '理解顶点、对称轴和最值。',
              teacherScript: '先围绕顶点和对称轴建立图像直觉。',
              itemIds: [],
            },
          ],
        },
      ],
    })

    await screen.findByText('classroom:新的二次函数课堂')
    fireEvent.click(screen.getByRole('button', { name: 'ask-classroom-question' }))

    await waitFor(() => {
      expect(consumeStructuredStreamMock).toHaveBeenCalledTimes(1)
    })

    expect(consumeStructuredStreamMock).toHaveBeenCalledWith(
      expect.objectContaining({
        url: '/api/shu/followup/stream',
        payload: expect.objectContaining({
          responseId: 'resp-classroom-main',
          instruction: '为什么这里先看顶点？',
          mode: 'followup',
          teachingMode: 'classroom',
          classroomQuestion: expect.objectContaining({
            question: '为什么这里先看顶点？',
            stageTitle: '参数探索',
            teacherDirective: '先看顶点与对称轴。',
            narrative: '当前先围绕顶点和开口理解函数图像。',
          }),
          context: {
            subject: 'shu',
            items: expect.any(Array),
          },
        }),
        signal: expect.any(AbortSignal),
      }),
    )
    expect(screen.getByText('classroom:新的二次函数课堂')).toBeTruthy()
    expect(consumeSubjectStreamMock).toHaveBeenCalledTimes(1)
  })

  it('collapses and re-expands the classroom sidebar from the new control buttons', async () => {
    const classroomDeferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(classroomDeferred.promise)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'classroom' } })
    await screen.findByText('从这节课开始边学边练边调整')
    fireEvent.click(screen.getByRole('button', { name: /二次函数与顶点/ }))

    classroomDeferred.resolve({
      responseId: 'resp-classroom-layout',
      subject: 'shu',
      title: '课堂布局测试',
      summary: 'summary',
      items: [
        {
          id: 'session-layout',
          kind: 'classroom_session',
          title: '课堂会话',
          phase: 'teach',
          phaseLabel: '讲解',
          objective: '验证布局切换。',
          learnerState: 'developing',
          teacherDirective: '围绕课堂布局完成验证。',
          mastery: 'developing',
          focusPoints: ['布局切换'],
          suggestedActions: [],
          progressMode: 'sequential',
          currentStageId: 'stage-layout',
          currentStageIndex: 1,
          stages: [
            {
              id: 'stage-layout',
              title: '课堂布局测试',
              kind: 'teach',
              order: 1,
              objective: '验证布局切换。',
              teacherScript: '围绕课堂布局完成验证。',
              itemIds: [],
            },
          ],
        },
      ],
    })

    await screen.findByText('classroom:课堂布局测试')
    const sidebar = screen.getByTestId('workspace-sidebar')
    const mainPanel = screen.getByTestId('workspace-main-panel')
    const classroomViewport = screen.getByTestId('workspace-classroom-viewport')
    expect(sidebar.className).not.toContain('workspace-sidebar-collapsed')
    expect(classroomViewport.className).toContain('workspace-classroom-viewport-page')
    expect(classroomViewport.className).not.toContain('overflow-y-auto')

    fireEvent.click(screen.getByTestId('workspace-sidebar-collapse'))

    await waitFor(() => {
      expect(screen.getByTestId('workspace-sidebar').className).toContain('workspace-sidebar-collapsed')
    })
    expect(mainPanel.className).toContain('workspace-main-panel-expanded')

    fireEvent.click(screen.getByTestId('workspace-sidebar-expand'))

    await waitFor(() => {
      expect(screen.getByTestId('workspace-sidebar').className).not.toContain('workspace-sidebar-collapsed')
    })
  })

  it('collapses and re-expands the sidebar in note mode', async () => {
    const noteDeferred = createDeferred<StructuredResponse>()
    consumeSubjectStreamMock.mockReturnValueOnce(noteDeferred.promise)

    render(<WorkspacePage subject="shu" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    fireEvent.click(screen.getByRole('button', { name: /整理二次函数知识框架/ }))

    noteDeferred.resolve({
      responseId: 'resp-note-layout',
      subject: 'shu',
      title: '笔记布局测试',
      summary: 'summary',
      items: [],
    })

    await screen.findByText('result:笔记布局测试')
    const sidebar = screen.getByTestId('workspace-sidebar')
    const mainPanel = screen.getByTestId('workspace-main-panel')

    fireEvent.click(screen.getByTestId('workspace-sidebar-collapse'))

    await waitFor(() => {
      expect(sidebar.className).toContain('workspace-sidebar-collapsed')
    })
    expect(mainPanel.className).toContain('workspace-main-panel-expanded')

    fireEvent.click(screen.getByTestId('workspace-sidebar-expand'))

    await waitFor(() => {
      expect(sidebar.className).not.toContain('workspace-sidebar-collapsed')
    })
  })

  it('keeps the sidebar collapse controls available in wen classroom and note modes', async () => {
    render(<WorkspacePage subject="wen" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    expect((screen.getAllByRole('combobox')[0] as HTMLSelectElement).value).toBe('note')
    expect(screen.getByTestId('workspace-sidebar-collapse')).toBeTruthy()

    fireEvent.change(screen.getAllByRole('combobox')[0]!, { target: { value: 'classroom' } })

    await screen.findByText('从这节课开始边学边练边调整')
    expect(screen.getByTestId('workspace-sidebar-collapse')).toBeTruthy()

    fireEvent.change(screen.getAllByRole('combobox')[0]!, { target: { value: 'note' } })

    await screen.findByText('有什么需要整理成学习笔记？')
    expect(screen.getByTestId('workspace-sidebar-collapse')).toBeTruthy()
  })

  it('shows two landing examples for each wen task type', async () => {
    render(<WorkspacePage subject="wen" />)

    await screen.findByText('有什么需要整理成学习笔记？')
    expect(screen.getByRole('button', { name: /散文句子赏析/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /《茶馆》结构解读/ })).toBeTruthy()

    fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 'classical_chinese' } })
    expect(screen.getByRole('button', { name: /《陋室铭》逐句讲解/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /《赤壁》情感赏析/ })).toBeTruthy()

    fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 'essay_coaching' } })
    expect(screen.getByRole('button', { name: /命题作文审题立意/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /记叙文提纲与开头/ })).toBeTruthy()

    fireEvent.change(screen.getAllByRole('combobox')[1]!, { target: { value: 'language_training' } })
    expect(screen.getByRole('button', { name: /扩写句子训练/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /病句修改训练/ })).toBeTruthy()
  })
})
