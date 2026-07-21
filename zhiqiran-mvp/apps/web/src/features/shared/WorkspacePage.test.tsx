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
  ClassroomStage: ({ response }: { response: StructuredResponse }) => (
    <div>{`classroom:${response.title}`}</div>
  ),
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

    await screen.findByText('从这节课开始边学边练边调整')
    await waitFor(() => {
      expect(loadWenRuntimeConversation()).toEqual([])
    })
    expect(screen.queryByText('旧语文课堂内容')).toBeNull()
  })
})
