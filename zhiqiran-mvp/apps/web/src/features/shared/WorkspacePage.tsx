import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpenText,
  ChevronDown,
  FolderTree,
  GraduationCap,
  LoaderCircle,
  Map,
  MessagesSquare,
  MoreHorizontal,
  NotebookTabs,
  Plus,
  Settings2,
  Sparkles,
  Trash2,
  WandSparkles,
} from 'lucide-react'
import type {
  AskStreamRequest,
  ContentItem,
  FollowupRequest,
  GeoGebraContentItem,
  NoteComponentType,
  OutlineContentItem,
  StructuredResponse,
  Subject,
  WenTaskType,
} from '@zhiqiran/mvp-protocol'
import { isGeoGebraItem, isOutlineItem } from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import { applyThemeMode } from '../../components/theme-mode'
import { Composer } from './Composer'
import { writeBrowserStorage } from './browser-storage'
import { ClassroomStage } from './ClassroomStage'
import {
  createKnowledgeId,
  ensureKnowledgePath,
  getFolderPath,
  loadStoredKnowledgeBase,
  responseToKnowledgeNote,
  saveStoredKnowledgeBase,
  type KnowledgeBaseData,
  type KnowledgeFolder,
  type KnowledgeNote,
} from './knowledge-base'
import { NotebookLibrary } from './NotebookLibrary'
import { ResultFeed } from './ResultFeed'
import { consumeStructuredStream, consumeSubjectStream } from './stream-client'
import type { ClassroomInteractionEvent } from './classroom-interactions'
import {
  clearStoredConversation,
  DEFAULT_WORKSPACE_SETTINGS,
  getAvailableNoteComponents,
  getModePlaceholder,
  getRecommendedNoteComponents,
  loadStoredConversation,
  loadWorkspaceSettings,
  saveStoredConversation,
  saveWorkspaceSettings,
  teachingModeDefinitions,
  type StoredConversationTurn,
  type TeachingMode,
  type WorkspaceLandingView,
  type WorkspaceSettings,
} from './workspace-preferences'
import { WorkspaceSettingsDrawer } from './WorkspaceSettingsDrawer'
import { useShuWorkspaceStore, useWenWorkspaceStore } from './workspace-store'
import {
  appendWenExportRecord,
  buildWenMarkdownExport,
  clearWenRuntimeConversation,
  loadWenExportRecords,
  loadWenRuntimeConversation,
  loadWenRuntimeKnowledgeBase,
  saveWenRuntimeConversation,
  saveWenRuntimeKnowledgeBase,
} from '../wen/wen-memory-runtime'
import {
  defaultWenTaskType,
  getWenTaskDefinition,
  getWenTaskDescription,
  wenTaskDefinitions,
} from '../wen/wen-task-config'

const DEBUG_SERVER_URL = 'http://127.0.0.1:7777/event'
const DEBUG_SESSION_ID = 'shu-classroom-overflow'
const DEBUG_RUN_ID = 'post-fix'
let canReportWorkspaceDebugEvent = true

const DEFAULT_EXPLAIN_MODE = 'text_plus' as const
const DEFAULT_WORKSPACE_OPTIONS = {
  outlineMode: 'draft_first' as const,
  detailLevel: 'standard' as const,
  preferMindMap: false,
  preferredGeoGebraCount: 1 as const,
}

type ConversationTurn = {
  id: string
  userText: string
  sourceText?: string
  taskType?: WenTaskType
  response: StructuredResponse | null
  status: 'loading' | 'done' | 'error'
  error?: string
  createdAt: number
}

type WorkspaceView = WorkspaceLandingView

function isDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportWorkspaceDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportWorkspaceDebugEvent) {
    return
  }

  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: DEBUG_RUN_ID,
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportWorkspaceDebugEvent = false
  })
}

function getWorkspaceLayoutSnapshot(element: HTMLElement | null) {
  if (!element) {
    return null
  }

  const rect = element.getBoundingClientRect()
  const style = window.getComputedStyle(element)
  return {
    className: element.className,
    childCount: element.childElementCount,
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    rectHeight: Number(rect.height.toFixed(2)),
    minHeight: style.minHeight,
    height: style.height,
    overflowY: style.overflowY,
    display: style.display,
    flex: style.flex,
    isOverflowingY: element.scrollHeight > element.clientHeight + 1,
  }
}

function hasItemChanged(current: ContentItem, next: ContentItem) {
  if (current === next) {
    return false
  }

  return JSON.stringify(current) !== JSON.stringify(next)
}

function isAbortError(error: unknown) {
  return error instanceof DOMException
    ? error.name === 'AbortError'
    : error instanceof Error
      ? error.name === 'AbortError'
      : false
}

export function WorkspacePage({ subject }: { subject: Subject }) {
  const config = subjectConfigs[subject]
  const store = subject === 'shu' ? useShuWorkspaceStore() : useWenWorkspaceStore()
  const setStoreResponse = store.setResponse
  const [followup, setFollowup] = useState('')
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('workspace')
  const [showWorkspaceLanding, setShowWorkspaceLanding] = useState(subject === 'shu')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [classroomVoiceEnabled, setClassroomVoiceEnabled] = useState(false)
  const [classroomFullscreen, setClassroomFullscreen] = useState(false)
  const [clientReady, setClientReady] = useState(false)
  const [storageHydrated, setStorageHydrated] = useState(false)
  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_WORKSPACE_SETTINGS)
  const [knowledgeBase, setKnowledgeBase] = useState<KnowledgeBaseData>({ folders: [], notes: [] })
  const [activeMode, setActiveMode] = useState<TeachingMode>(
    DEFAULT_WORKSPACE_SETTINGS.preferredModeBySubject[subject] ?? 'classroom',
  )
  const [selectedNoteComponents, setSelectedNoteComponents] = useState<NoteComponentType[]>(
    sanitizeSelectedComponents(subject, DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject[subject]),
  )
  const [conversation, setConversation] = useState<ConversationTurn[]>([])
  const [wenTaskType, setWenTaskType] = useState<WenTaskType>(defaultWenTaskType)
  const [wenExportCount, setWenExportCount] = useState(0)
  const [exportFeedback, setExportFeedback] = useState('')
  const activeRequestRef = useRef<{ id: string; controller: AbortController } | null>(null)
  const classroomViewportRef = useRef<HTMLDivElement | null>(null)
  const classroomFlowRef = useRef<HTMLDivElement | null>(null)
  const classroomShellRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => () => activeRequestRef.current?.controller.abort(), [])

  useEffect(() => {
    setClientReady(true)
    setSettings(loadWorkspaceSettings())
    setStorageHydrated(true)
  }, [])

  useEffect(() => {
    if (!exportFeedback) {
      return
    }

    const timer = window.setTimeout(() => setExportFeedback(''), 2400)
    return () => window.clearTimeout(timer)
  }, [exportFeedback])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    const storedConversation = normalizeStoredConversation(
      (subject === 'wen'
        ? loadWenRuntimeConversation()
        : loadStoredConversation(subject)) as ConversationTurn[],
    )
    const storedKnowledgeBase =
      subject === 'wen' ? loadWenRuntimeKnowledgeBase() : loadStoredKnowledgeBase()
    setConversation(storedConversation)
    setKnowledgeBase(storedKnowledgeBase)
    setWenExportCount(subject === 'wen' ? loadWenExportRecords().length : 0)
    if (subject === 'wen') {
      const latestTaskTurn = [...storedConversation]
        .reverse()
        .find((turn) => Boolean(turn.taskType))
      setWenTaskType(latestTaskTurn?.taskType ?? defaultWenTaskType)
    }
    setWorkspaceView(subject === 'shu' ? 'workspace' : (settings.defaultViewBySubject[subject] ?? 'workspace'))
    setShowWorkspaceLanding(subject === 'shu')
    setFollowup('')
    const latestTurn = [...storedConversation]
      .reverse()
      .find((turn) => turn.status === 'done' && turn.response)
    setStoreResponse(subject === 'shu' ? null : (latestTurn?.response ?? null))
  }, [setStoreResponse, storageHydrated, subject])

  useEffect(() => {
    setActiveMode(settings.preferredModeBySubject[subject] ?? 'note')
    setSelectedNoteComponents(
      sanitizeSelectedComponents(subject, settings.preferredNoteComponentsBySubject[subject]),
    )
    setClassroomVoiceEnabled(settings.autoEnableClassroomVoice)
  }, [
    settings.autoEnableClassroomVoice,
    settings.preferredModeBySubject,
    settings.preferredNoteComponentsBySubject,
    subject,
  ])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    saveWorkspaceSettings(settings)
    if (typeof window !== 'undefined') {
      writeBrowserStorage('theme', settings.theme)
    }
    applyThemeMode(settings.theme)
  }, [settings, storageHydrated])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    if (subject === 'wen') {
      saveWenRuntimeConversation(conversation as StoredConversationTurn[])
      return
    }

    if (!settings.persistSessions) {
      clearStoredConversation(subject)
      return
    }

    saveStoredConversation(subject, conversation as StoredConversationTurn[])
  }, [conversation, settings.persistSessions, storageHydrated, subject])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    if (subject === 'wen') {
      saveWenRuntimeKnowledgeBase(knowledgeBase)
      return
    }

    saveStoredKnowledgeBase(knowledgeBase)
  }, [knowledgeBase, storageHydrated, subject])

  const recentLogs = useMemo(() => conversation.slice(-10).reverse(), [conversation])
  const draftOutline = useMemo(() => findDraftOutline(store.response), [store.response])
  const latestCompletedTurn = useMemo(
    () => [...conversation].reverse().find((turn) => turn.status === 'done' && turn.response),
    [conversation],
  )
  const latestTurn = useMemo(() => conversation[conversation.length - 1] ?? null, [conversation])
  const latestRenderableClassroomTurn = useMemo(() => {
    if (latestTurn?.response) {
      return latestTurn
    }

    return [...conversation].reverse().find((turn) => Boolean(turn.response)) ?? latestTurn
  }, [conversation, latestTurn])
  const shouldShowWorkspaceLanding =
    subject === 'shu' &&
    workspaceView === 'workspace' &&
    activeMode === 'classroom' &&
    showWorkspaceLanding
  const isFixedClassroomViewport = workspaceView === 'workspace' && activeMode === 'classroom'
  const isImmersiveClassroom =
    settings.autoCollapseSidebarInClassroom &&
    isFixedClassroomViewport &&
    (conversation.length > 0 || latestTurn?.status === 'loading')
  const handledClassroomInteractionsRef = useRef<Set<string>>(new Set())
  const classroomFullscreenRef = useRef<HTMLDivElement | null>(null)
  const noteTurnCount = useMemo(
    () => conversation.filter((turn) => turn.status === 'done' || turn.status === 'loading').length,
    [conversation],
  )
  const currentModeMeta = teachingModeDefinitions[activeMode]
  const currentWenTask = useMemo(
    () => (subject === 'wen' ? getWenTaskDefinition(wenTaskType) : null),
    [subject, wenTaskType],
  )
  useEffect(() => {
    if (
      subject !== 'shu' ||
      activeMode !== 'classroom' ||
      workspaceView !== 'workspace' ||
      typeof window === 'undefined'
    ) {
      return
    }

    const emitLayoutSnapshot = (reason: string) => {
      // #region debug-point H2:workspace-classroom-layout
      reportWorkspaceDebugEvent({
        hypothesisId: 'H2',
        location: 'WorkspacePage.tsx:classroom-layout',
        msg: '[DEBUG] shu workspace classroom wrapper snapshot',
        data: {
          reason,
          conversationLength: conversation.length,
          latestRenderableResponseId: latestRenderableClassroomTurn?.response?.responseId ?? null,
          viewport: {
            innerWidth: window.innerWidth,
            innerHeight: window.innerHeight,
          },
          classroomViewport: getWorkspaceLayoutSnapshot(classroomViewportRef.current),
          classroomFlow: getWorkspaceLayoutSnapshot(classroomFlowRef.current),
          classroomShell: getWorkspaceLayoutSnapshot(classroomShellRef.current),
        },
      })
      // #endregion
    }

    const frameId = window.requestAnimationFrame(() => emitLayoutSnapshot('raf-after-render'))
    const timeoutId = window.setTimeout(() => emitLayoutSnapshot('timeout-after-render'), 300)
    const resizeObserver = new ResizeObserver(() => emitLayoutSnapshot('resize-observer'))
    ;[classroomViewportRef.current, classroomFlowRef.current, classroomShellRef.current]
      .filter((element): element is HTMLDivElement => element !== null)
      .forEach((element) => resizeObserver.observe(element))
    const handleResize = () => emitLayoutSnapshot('window-resize')
    window.addEventListener('resize', handleResize)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timeoutId)
      window.removeEventListener('resize', handleResize)
      resizeObserver.disconnect()
    }
  }, [
    activeMode,
    conversation.length,
    latestRenderableClassroomTurn?.response?.responseId,
    subject,
    workspaceView,
  ])

  const openWorkspaceHome = useCallback(() => {
    setWorkspaceView('workspace')
    if (subject === 'shu') {
      setShowWorkspaceLanding(true)
      setStoreResponse(null)
    }
  }, [setStoreResponse, subject])

  const openRecentWorkspaceSession = useCallback(() => {
    if (subject !== 'shu' || activeMode !== 'classroom' || workspaceView !== 'workspace') {
      return
    }

    setShowWorkspaceLanding(false)
    setStoreResponse(latestRenderableClassroomTurn?.response ?? latestCompletedTurn?.response ?? null)

    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        classroomViewportRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
      })
    }
  }, [
    activeMode,
    latestCompletedTurn,
    latestRenderableClassroomTurn,
    setStoreResponse,
    subject,
    workspaceView,
  ])
  const compactSidebar = settings.sidebarDensity === 'compact'
  const wenTaskSwitcher =
    subject === 'wen' ? (
      <div className="workspace-inline-mode-picker rounded-[24px] px-4 py-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="workspace-kicker">语文任务</p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {currentWenTask?.description}
            </p>
          </div>
          <span className="workspace-mode-pill">{currentWenTask?.shortLabel}</span>
        </div>
        <label className="workspace-mode-select-wrap">
          <span className="sr-only">选择语文任务类型</span>
          <select
            value={wenTaskType}
            onChange={(event) => setWenTaskType(event.target.value as WenTaskType)}
            className="workspace-mode-select"
          >
            {Object.values(wenTaskDefinitions).map((task) => (
              <option key={task.id} value={task.id}>
                {task.label} · {task.shortLabel}
              </option>
            ))}
          </select>
          <ChevronDown size={16} className="workspace-mode-select-icon" />
        </label>
      </div>
    ) : null
  const inlineModeSwitcher = (
    <div className="workspace-inline-mode-picker rounded-[24px] px-4 py-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="workspace-kicker">教学模式</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            在输入区直接切换模式，不再占用左侧会话空间。
          </p>
        </div>
        <span className="workspace-mode-pill">{currentModeMeta.label}</span>
      </div>
      <label className="workspace-mode-select-wrap">
        <span className="sr-only">选择教学模式</span>
        <select
          value={activeMode}
          onChange={(event) => updateActiveMode(event.target.value as TeachingMode)}
          className="workspace-mode-select"
        >
          {Object.values(teachingModeDefinitions).map((mode) => (
            <option key={mode.id} value={mode.id}>
              {mode.label} · {mode.shortLabel}
            </option>
          ))}
        </select>
        <ChevronDown size={16} className="workspace-mode-select-icon" />
      </label>
    </div>
  )

  const modeOverviewCards = useMemo(
    () => [
      {
        id: 'classroom' as const,
        icon: <GraduationCap size={18} />,
        title: '课堂模式',
        subtitle: '个性化、交互式、闭环化',
        points: [
          '默认主教学入口，适合边学边练边调整的互动式学习。',
          '会按诊断、讲解、练习、评估与调整组织完整课堂闭环。',
          '系统会依据你的作答、追问和掌握状态决定下一步讲什么、练什么、补什么。',
        ],
      },
      {
        id: 'note' as const,
        icon: <NotebookTabs size={18} />,
        title: '笔记模式',
        subtitle: '结构化、富媒体、可收藏',
        points: [
          '适合把知识结构整理成可复习、可收藏、可导出的学习笔记。',
          '支持按内容特点嵌入图示、脑图、公式、提示卡等富媒体组件。',
          '可把追问补充继续沉淀进笔记库，形成长期学习资产。',
        ],
      },
    ],
    [],
  )
  const subjectNoteCount = useMemo(
    () => knowledgeBase.notes.filter((note) => note.subject === subject).length,
    [knowledgeBase.notes, subject],
  )
  const subjectFolderCount = useMemo(
    () => knowledgeBase.folders.length,
    [knowledgeBase.folders.length],
  )
  const latestNoteUpdatedAt = useMemo(() => {
    const notes = knowledgeBase.notes
      .filter((note) => note.subject === subject)
      .sort((left, right) => right.updatedAt - left.updatedAt)
    return notes[0]?.updatedAt ?? null
  }, [knowledgeBase.notes, subject])
  const pageNavigatorTabs = useMemo(
    () => [
      { id: 'workspace' as const, label: '工作台', icon: <Sparkles size={14} /> },
      { id: 'library' as const, label: '笔记库', icon: <BookOpenText size={14} /> },
      { id: 'modes' as const, label: '模式框架', icon: <FolderTree size={14} /> },
    ],
    [],
  )
  const pageInsightCards = useMemo(() => {
    if (workspaceView === 'library') {
      return [
        { label: '当前学科笔记', value: String(subjectNoteCount), hint: '已沉淀的学习笔记' },
        { label: '文件夹', value: String(subjectFolderCount), hint: '跨学科共用目录' },
        ...(subject === 'wen'
          ? [{ label: '导出记录', value: String(wenExportCount), hint: '当前会话内的导出次数' }]
          : []),
        {
          label: '最近更新',
          value: latestNoteUpdatedAt ? formatSidebarTime(latestNoteUpdatedAt) : '--',
          hint: latestNoteUpdatedAt ? '最近一次笔记变更' : '还没有笔记记录',
        },
      ]
    }

    if (workspaceView === 'modes') {
      return [
        { label: '当前模式', value: currentModeMeta.label, hint: currentModeMeta.shortLabel },
        { label: '推荐入口', value: settings.defaultViewBySubject[subject] === 'workspace' ? '工作台' : settings.defaultViewBySubject[subject] === 'library' ? '笔记库' : '模式框架', hint: '当前学科默认打开页' },
        { label: '组件策略', value: `${selectedNoteComponents.length} 项`, hint: '当前允许的教学组件范围' },
      ]
    }

    if (activeMode === 'classroom') {
      return [
        { label: '课堂回合', value: String(conversation.length), hint: '当前学科累计课堂轮次' },
        {
          label: '自动行为',
          value: settings.autoCollapseSidebarInClassroom ? '沉浸开启' : '保持工作台',
          hint: settings.autoEnableClassroomVoice ? '进入课堂自动讲解' : '进入课堂手动讲解',
        },
        {
          label: '最近结果',
          value: latestCompletedTurn?.response?.title ?? '待开始',
          hint: latestCompletedTurn ? '已完成的最近一轮课堂' : '还没有课堂内容',
        },
      ]
    }

    return [
      { label: '笔记回合', value: String(noteTurnCount), hint: '当前学科已生成的笔记轮次' },
      ...(subject === 'wen'
        ? [{ label: '当前任务', value: currentWenTask?.label ?? '现代文阅读', hint: '知其文当前入口' }]
        : []),
      { label: '允许组件', value: `${selectedNoteComponents.length} 项`, hint: 'AI 在当前学科可调用的教学组件' },
      {
        label: '默认落地页',
        value:
          settings.defaultViewBySubject[subject] === 'workspace'
            ? '工作台'
            : settings.defaultViewBySubject[subject] === 'library'
              ? '笔记库'
              : '模式框架',
        hint: '当前学科下次进入时的首页',
      },
    ]
  }, [
    activeMode,
    conversation.length,
    currentModeMeta.label,
    currentModeMeta.shortLabel,
    latestCompletedTurn,
    latestNoteUpdatedAt,
    noteTurnCount,
    currentWenTask,
    selectedNoteComponents.length,
    settings.autoCollapseSidebarInClassroom,
    settings.autoEnableClassroomVoice,
    settings.defaultViewBySubject,
    subject,
    subjectFolderCount,
    subjectNoteCount,
    wenExportCount,
    workspaceView,
  ])

  const quickActionButtons =
    workspaceView === 'library'
      ? [
          {
            id: 'create-note',
            label: '新建空白笔记',
            hint: '直接开始整理',
            onClick: () => createNote(null),
          },
          {
            id: 'create-folder',
            label: '新建文件夹',
            hint: '整理笔记结构',
            onClick: () => createFolder(`新文件夹 ${knowledgeBase.folders.length + 1}`),
          },
          {
            id: 'back-workspace',
            label: '回到工作台',
            hint: '继续提问或讲解',
            onClick: () => setWorkspaceView('workspace'),
          },
        ]
      : workspaceView === 'modes'
        ? [
            {
              id: 'mode-classroom',
              label: '切到课堂模式',
              hint: '讲解、练习、评估一体',
              onClick: () => updateActiveMode('classroom'),
            },
            {
              id: 'mode-note',
              label: '切到笔记模式',
              hint: '结构化整理内容',
              onClick: () => updateActiveMode('note'),
            },
            {
              id: 'open-settings',
              label: '打开设置',
              hint: '修改默认入口和页面增强',
              onClick: () => setSettingsOpen(true),
            },
          ]
        : (
            conversation.length
              ? (activeMode === 'classroom'
                  ? [
                      '继续讲下一步',
                      '再出一道练习题',
                      '总结这节课重点',
                    ]
                  : [
                      ...(subject === 'wen'
                        ? currentWenTask?.quickActions ?? config.quickActions
                        : ['压缩成考前复习版', '补一张更适合理解的图', '把结论改写成提纲']),
                    ])
              : (subject === 'wen'
                  ? currentWenTask?.quickActions ?? config.quickActions
                  : config.quickActions
                ).slice(0, 3)
          ).map((action) => ({
            id: action,
            label: action,
            hint: conversation.length ? '直接基于当前内容继续' : '用这个主题直接开始',
            onClick: () => {
              if (conversation.length) {
                void submitFollowup(action)
                return
              }
              void submitAsk({
                question: action,
                taskType: subject === 'wen' ? wenTaskType : undefined,
              })
            },
          }))

  function mergeAskPayload(payload: AskStreamRequest): AskStreamRequest {
    return {
      ...payload,
      taskType: payload.taskType ?? (subject === 'wen' ? wenTaskType : undefined),
      options: {
        teachingMode: activeMode,
        preferredComponents: selectedNoteComponents,
        audience: 'student',
        explainMode: DEFAULT_EXPLAIN_MODE,
        outlineMode: activeMode === 'note' ? 'draft_first' : 'direct',
        detailLevel: DEFAULT_WORKSPACE_OPTIONS.detailLevel,
        preferMindMap: DEFAULT_WORKSPACE_OPTIONS.preferMindMap,
        preferredGeoGebraCount:
          subject === 'shu' ? DEFAULT_WORKSPACE_OPTIONS.preferredGeoGebraCount : undefined,
        ...payload.options,
      },
    }
  }

  async function submitAsk(payload: AskStreamRequest) {
    const mergedPayload = mergeAskPayload(payload)
    const turnId = crypto.randomUUID()
    const request = beginRequest(turnId)
    setShowWorkspaceLanding(false)

    setConversation((current) => [
      ...current,
      {
        id: turnId,
        userText: mergedPayload.question,
        sourceText: mergedPayload.sourceText,
        taskType: subject === 'wen' ? (mergedPayload.taskType as WenTaskType | undefined) : undefined,
        response: null,
        status: 'loading',
        createdAt: Date.now(),
      },
    ])
    store.setLoading(true)
    store.setError(null)
    store.clearStreamLog()
    store.setResponse(null)
    store.setActiveStepIndex(0)
    store.setActiveSegmentId(null)

    try {
      const response = await consumeSubjectStream({
        subject,
        payload: mergedPayload,
        signal: request.controller.signal,
        onEvent: (event) => {
          if (event.event === 'item.delta') {
            store.pushStreamLog(event.data.chunk)
          }
        },
      })

      if (!isActiveRequest(request.id)) {
        return
      }
      store.setResponse(response)
      setConversation((current) =>
        current.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                response,
                status: 'done',
                error: undefined,
              }
            : turn,
        ),
      )
    } catch (error) {
      if (!isActiveRequest(request.id) || isAbortError(error)) {
        return
      }
      const message = error instanceof Error ? error.message : '生成失败。'
      store.setError(message)
      setConversation((current) =>
        current.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                status: 'error',
                error: message,
              }
            : turn,
        ),
      )
    } finally {
      finishRequest(request.id)
    }
  }

  async function submitStructuredFollowup(promptText: string, payload: FollowupRequest) {
    const turnId = crypto.randomUUID()
    const request = beginRequest(turnId)
    setShowWorkspaceLanding(false)
    setConversation((current) => [
      ...current,
      {
        id: turnId,
        userText: activeMode === 'classroom' ? getClassroomPromptLabel(promptText) : promptText,
        taskType: subject === 'wen' ? wenTaskType : undefined,
        response: null,
        status: 'loading',
        createdAt: Date.now(),
      },
    ])
    store.setLoading(true)
    store.setError(null)
    store.clearStreamLog()

    try {
      const response = await consumeStructuredStream({
        url: `/api/${subject}/followup/stream`,
        payload: {
          ...payload,
          taskType: subject === 'wen' ? wenTaskType : undefined,
          teachingMode: activeMode,
          preferredComponents: selectedNoteComponents,
        } satisfies FollowupRequest,
        signal: request.controller.signal,
        onEvent: (event) => {
          if (event.event === 'item.delta') {
            store.pushStreamLog(event.data.chunk)
          }
        },
      })
      if (!isActiveRequest(request.id)) {
        return
      }
      store.setResponse(response)
      setConversation((current) =>
        current.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                response,
                status: 'done',
                error: undefined,
              }
            : turn,
        ),
      )
    } catch (error) {
      if (!isActiveRequest(request.id) || isAbortError(error)) {
        return
      }
      const message = error instanceof Error ? error.message : '追问失败。'
      store.setError(message)
      setConversation((current) =>
        current.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                status: 'error',
                error: message,
              }
            : turn,
        ),
      )
    } finally {
      finishRequest(request.id)
    }
  }

  function beginRequest(id: string) {
    activeRequestRef.current?.controller.abort()
    const request = { id, controller: new AbortController() }
    activeRequestRef.current = request
    return request
  }

  function isActiveRequest(id: string) {
    return activeRequestRef.current?.id === id
  }

  function finishRequest(id: string) {
    if (!isActiveRequest(id)) {
      return
    }

    activeRequestRef.current = null
    store.setLoading(false)
  }

  async function submitFollowup(instruction: string) {
    if (!store.response) {
      return
    }

    const nextInstruction = instruction.trim()
    if (!nextInstruction) {
      return
    }

    setFollowup('')

    if (draftOutline) {
      await submitStructuredFollowup(nextInstruction, {
        responseId: store.response.responseId,
        instruction: nextInstruction || '请根据我的意见重生成大纲',
        mode: 'outline_regenerate',
        outlineAction: {
          outlineItemId: draftOutline.id,
          editedOutline: serializeOutline(draftOutline),
          feedback: nextInstruction,
        },
        context: {
          subject,
          items: store.response.items,
        },
      })
      return
    }

    await submitStructuredFollowup(nextInstruction, {
      responseId: store.response.responseId,
      instruction: nextInstruction,
      mode: 'followup',
      context: {
        subject,
        items: store.response.items,
      },
    })
  }

  const handleClassroomInteraction = useCallback(
    (event: ClassroomInteractionEvent) => {
      if (activeMode !== 'classroom' || store.loading || !store.response) {
        return
      }

      if (handledClassroomInteractionsRef.current.has(event.id)) {
        return
      }

      handledClassroomInteractionsRef.current.add(event.id)

      void submitStructuredFollowup(event.itemTitle, {
        responseId: store.response.responseId,
        instruction: '',
        mode: 'followup',
        classroomInteraction: event,
        context: {
          subject,
          items: store.response.items,
        },
      })
    },
    [activeMode, store.loading, store.response],
  )

  async function submitOutlineAction(
    response: StructuredResponse,
    itemId: string,
    action: 'confirm' | 'regenerate',
    payload: { editedOutline: string; feedback?: string },
  ) {
    await submitStructuredFollowup(
      action === 'confirm'
        ? '我已确认大纲，请按这份大纲生成正式讲解。'
        : payload.feedback?.trim() || '请根据我的意见重生成大纲。',
      {
        responseId: response.responseId,
        instruction:
          action === 'confirm'
            ? '请按确认后的大纲生成正式讲解。'
            : payload.feedback?.trim() || '请根据意见重生成大纲。',
        mode: action === 'confirm' ? 'outline_confirm' : 'outline_regenerate',
        outlineAction: {
          outlineItemId: itemId,
          editedOutline: payload.editedOutline,
          feedback: payload.feedback,
        },
        context: {
          subject,
          items: response.items,
        },
      },
    )
  }

  const handleTurnItemUpdate = useCallback(
    function handleTurnItemUpdate(
      turnId: string,
      itemId: string,
      updater: (item: ContentItem) => ContentItem,
    ) {
      setConversation((current) =>
        current.map((turn) => {
          if (turn.id !== turnId || !turn.response) {
            return turn
          }

          let changed = false
          const items = turn.response.items.map((item) => {
            if (item.id !== itemId) {
              return item
            }

            const nextItem = updater(item)
            if (!hasItemChanged(item, nextItem)) {
              return item
            }

            changed = true
            return nextItem
          })

          if (!changed) {
            return turn
          }

          return {
            ...turn,
            response: {
              ...turn.response,
              items,
            },
          }
        }),
      )

      store.updateItem(itemId, updater)
    },
    [store],
  )

  function resetConversation() {
    if (store.loading) {
      return
    }

    setConversation([])
    setFollowup('')
    setShowWorkspaceLanding(subject === 'shu')
    handledClassroomInteractionsRef.current.clear()
    store.reset()
    if (subject === 'wen') {
      clearWenRuntimeConversation()
      return
    }
    clearStoredConversation(subject)
  }

  function deleteConversationTurn(turnId: string) {
    const nextConversation = conversation.filter((turn) => turn.id !== turnId)
    setConversation(nextConversation)
    setFollowup('')
    const latestDoneTurn = [...nextConversation].reverse().find((turn) => turn.status === 'done' && turn.response)
    setStoreResponse(latestDoneTurn?.response ?? null)
    if (!nextConversation.length) {
      setShowWorkspaceLanding(subject === 'shu')
      handledClassroomInteractionsRef.current.clear()
      store.reset()
      if (subject === 'wen') {
        clearWenRuntimeConversation()
        return
      }
      clearStoredConversation(subject)
    }
  }

  function updateActiveMode(mode: TeachingMode) {
    setActiveMode(mode)
    setSettings((current) => ({
      ...current,
      preferredModeBySubject: {
        ...current.preferredModeBySubject,
        [subject]: mode,
      },
    }))
    setWorkspaceView('workspace')
    if (subject === 'shu') {
      setShowWorkspaceLanding(mode === 'classroom')
      if (mode === 'classroom') {
        setStoreResponse(null)
      }
    }
  }

  useEffect(() => {
    if (typeof document === 'undefined') {
      return
    }

    const handleFullscreenChange = () => {
      setClassroomFullscreen(document.fullscreenElement === classroomFullscreenRef.current)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
    }
  }, [])

  async function toggleClassroomFullscreen() {
    if (typeof document === 'undefined') {
      return
    }

    const element = classroomFullscreenRef.current
    if (!element) {
      return
    }

    if (document.fullscreenElement === element) {
      await document.exitFullscreen().catch(() => undefined)
      return
    }

    await element
      .requestFullscreen({ navigationUI: 'hide' })
      .catch(() => element.requestFullscreen().catch(() => undefined))
  }

  function updateSelectedNoteComponents(nextComponents: NoteComponentType[]) {
    const sanitized = sanitizeSelectedComponents(subject, nextComponents)
    setSelectedNoteComponents(sanitized)
    setSettings((current) => ({
      ...current,
      preferredNoteComponentsBySubject: {
        ...current.preferredNoteComponentsBySubject,
        [subject]: sanitized,
      },
    }))
  }

  function toggleNoteComponent(component: NoteComponentType) {
    updateSelectedNoteComponents(
      selectedNoteComponents.includes(component)
        ? selectedNoteComponents.filter((item) => item !== component)
        : [...selectedNoteComponents, component],
    )
  }

  function selectAllNoteComponents() {
    updateSelectedNoteComponents(getAvailableNoteComponents(subject))
  }

  function resetRecommendedNoteComponents() {
    updateSelectedNoteComponents(getRecommendedNoteComponents(subject))
  }

  function createFolder(name: string, parentId?: string | null) {
    const now = Date.now()
    const folderId = createKnowledgeId('folder')
    const folder: KnowledgeFolder = {
      id: folderId,
      name,
      parentId: parentId ?? null,
      createdAt: now,
      updatedAt: now,
    }

    setKnowledgeBase((current) => ({
      ...current,
      folders: [folder, ...current.folders],
    }))

    return folderId
  }

  function deleteFolder(folderId: string) {
    const descendantIds = new Set<string>([folderId])
    let changed = true
    while (changed) {
      changed = false
      knowledgeBase.folders.forEach((folder) => {
        if (folder.parentId && descendantIds.has(folder.parentId) && !descendantIds.has(folder.id)) {
          descendantIds.add(folder.id)
          changed = true
        }
      })
    }

    setKnowledgeBase((current) => ({
      folders: current.folders.filter((folder) => !descendantIds.has(folder.id)),
      notes: current.notes.map((note) =>
        note.folderId && descendantIds.has(note.folderId)
          ? { ...note, folderId: null, categoryPath: [], updatedAt: Date.now() }
          : note,
      ),
    }))
  }

  function renameFolder(folderId: string, name: string) {
    setKnowledgeBase((current) => ({
      ...current,
      folders: current.folders.map((folder) =>
        folder.id === folderId ? { ...folder, name, updatedAt: Date.now() } : folder,
      ),
    }))
  }

  function createNote(folderId?: string | null) {
    const now = Date.now()
    const noteId = createKnowledgeId('note')
    const note: KnowledgeNote = {
      id: noteId,
      folderId: folderId ?? null,
      title: '未命名笔记',
      summary: '',
      content: '',
      tags: [config.name, currentModeMeta.label],
      categoryPath: folderId ? getFolderPath(knowledgeBase.folders, folderId) : [],
      subject,
      mode: activeMode,
      sourceResponseId: null,
      createdAt: now,
      updatedAt: now,
    }

    setKnowledgeBase((current) => ({
      ...current,
      notes: [note, ...current.notes],
    }))

    return noteId
  }

  function updateNote(noteId: string, patch: Partial<KnowledgeNote>) {
    setKnowledgeBase((current) => ({
      ...current,
      notes: current.notes.map((note) =>
        note.id === noteId ? { ...note, ...patch, updatedAt: Date.now() } : note,
      ),
    }))
  }

  function deleteNote(noteId: string) {
    setKnowledgeBase((current) => ({
      ...current,
      notes: current.notes.filter((note) => note.id !== noteId),
    }))
  }

  function replaceKnowledgeData(data: KnowledgeBaseData) {
    setKnowledgeBase(data)
  }

  function saveLatestResponseToNotebook() {
    if (!latestCompletedTurn?.response) {
      return
    }

    const now = Date.now()
    const next = responseToKnowledgeNote(latestCompletedTurn.response, subject, activeMode)
    setKnowledgeBase((current) => {
      const placement = ensureKnowledgePath(current, next.categoryPath)
      const note: KnowledgeNote = {
        id: createKnowledgeId('note'),
        ...next,
        folderId: placement.folderId,
        createdAt: now,
        updatedAt: now,
      }

      return {
        ...placement.data,
        notes: [note, ...placement.data.notes],
      }
    })
    setWorkspaceView('library')
  }

  function exportLatestWenResponse() {
    if (subject !== 'wen' || !latestCompletedTurn?.response) {
      return
    }

    const task = latestCompletedTurn.taskType ?? wenTaskType
    const note = responseToKnowledgeNote(latestCompletedTurn.response, subject, activeMode)
    const markdown = buildWenMarkdownExport(latestCompletedTurn.response, task, note.content)
    downloadTextFile(
      `${sanitizeDownloadName(latestCompletedTurn.response.title)}.md`,
      markdown,
      'text/markdown;charset=utf-8',
    )
    appendWenExportRecord({
      responseId: latestCompletedTurn.response.responseId,
      title: latestCompletedTurn.response.title,
      taskType: task,
      format: 'markdown',
    })
    setWenExportCount(loadWenExportRecords().length)
    setExportFeedback(`Markdown 已开始下载：${latestCompletedTurn.response.title}.md`)
  }

  const showUtilityRail =
    !(workspaceView === 'workspace' && activeMode === 'classroom') &&
    (settings.showPageNavigator || settings.showWorkspaceInsights || settings.showQuickActions)

  if (!clientReady) {
    return (
      <main className="workspace-app-shell workspace-app-shell-spatial min-h-screen p-2.5 text-[var(--text-primary)]">
        <div className="workspace-app-frame flex h-[calc(100vh-1.25rem)] w-full items-center justify-center overflow-hidden rounded-[20px] border">
          <div className="rounded-[24px] border border-[var(--line-soft)] bg-[var(--surface-panel)] px-6 py-5 text-center shadow-[var(--shadow-soft)]">
            <p className="workspace-kicker">{config.name}工作台</p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">正在准备交互式学习空间...</p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <>
      <main className="workspace-app-shell workspace-app-shell-spatial min-h-screen p-2.5 text-[var(--text-primary)]">
        <div className="workspace-spacefield" aria-hidden="true">
          <span className="workspace-space-glow workspace-space-glow-a" />
          <span className="workspace-space-glow workspace-space-glow-b" />
          <span className="workspace-space-grid" />
        </div>
        <div
          className={`workspace-app-frame flex h-[calc(100vh-1.25rem)] w-full overflow-hidden rounded-[20px] border ${
            isImmersiveClassroom ? 'workspace-app-frame-classroom' : ''
          }`}
        >
          <aside
            className={[
              'workspace-sidebar hidden h-full w-[296px] shrink-0 lg:flex lg:flex-col',
              compactSidebar ? 'workspace-sidebar-compact' : '',
              isImmersiveClassroom ? 'workspace-sidebar-hidden' : '',
            ].join(' ')}
          >
            <div className="flex items-center justify-between px-3 pb-3 pt-4">
              <div className="workspace-brand-badge flex h-9 w-9 items-center justify-center rounded-[10px] bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[var(--shadow-soft)]">
                <MessagesSquare size={16} />
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="workspace-icon-button"
                title="打开设置"
              >
                <Settings2 size={16} />
              </button>
            </div>

            <div className="px-3">
              <div className="workspace-surface-panel workspace-subject-dock-shell mb-3 rounded-[14px] p-1">
                <div className="grid grid-cols-2 gap-1">
                  <Link
                    to="/workspace/shu"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
                      subject === 'shu'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其数
                  </Link>
                  <Link
                    to="/workspace/wen"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
                      subject === 'wen'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其文
                  </Link>
                </div>
              </div>

              <button
                type="button"
                onClick={resetConversation}
                disabled={store.loading}
                className="workspace-secondary-button workspace-command-button mt-3 flex w-full items-center gap-2 rounded-[12px] px-3 py-2.5 text-sm font-medium disabled:opacity-50"
                title={store.loading ? '生成中，暂不可清空当前会话' : '新建一轮会话'}
              >
                <Plus size={15} />
                新聊天
              </button>
            </div>

            <div className="mt-4 space-y-1 px-3 text-sm">
              <SidebarAction
                icon={<Sparkles size={15} />}
                label="当前工作台"
                active={workspaceView === 'workspace'}
                onClick={openWorkspaceHome}
              />
              <SidebarAction
                icon={<BookOpenText size={15} />}
                label="笔记库"
                active={workspaceView === 'library'}
                onClick={() => setWorkspaceView('library')}
              />
              <SidebarAction
                icon={<FolderTree size={15} />}
                label="模式框架"
                active={workspaceView === 'modes'}
                onClick={() => setWorkspaceView('modes')}
              />
              <SidebarAction
                icon={<Map size={15} />}
                label="大纲与导图"
                onClick={() => {
                  const target = store.response?.items.find((item) => isOutlineItem(item))
                  if (target) {
                    document
                      .getElementById(`outline-panel-${target.id}`)
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    return
                  }

                  document
                    .getElementById('main-composer')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }}
              />
              <SidebarAction icon={<MoreHorizontal size={15} />} label="更多" />
            </div>

            <section className="workspace-recent-log-panel workspace-surface-panel mx-3 mt-5 flex min-h-0 flex-1 flex-col rounded-[16px] p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-semibold tracking-[0.12em] text-[var(--text-tertiary)]">
                  最近会话
                </p>
                <span className="workspace-log-count text-[11px] font-semibold">
                  {recentLogs.length} 条日志
                </span>
              </div>

              <div className="mt-3 flex-1 space-y-2 overflow-y-auto">
                {recentLogs.length ? (
                  recentLogs.map((turn, index) => (
                    <div key={turn.id} className="workspace-recent-log-card group flex items-start gap-2 rounded-[12px] p-1 transition">
                      <button
                        type="button"
                        onClick={() => {
                          if (subject === 'shu' && activeMode === 'classroom' && workspaceView === 'workspace') {
                            openRecentWorkspaceSession()
                            return
                          }

                          document
                            .getElementById(`turn-${turn.id}`)
                            ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }}
                        className="workspace-recent-log-main block min-w-0 flex-1 rounded-[10px] px-3 py-2.5 text-left"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[11px] font-semibold tracking-[0.16em] text-[var(--text-tertiary)] uppercase">
                            Log {String(Math.min(recentLogs.length - index, 10)).padStart(2, '0')}
                          </span>
                          <span className="text-[11px] text-[var(--text-tertiary)]">
                            {formatSidebarTime(turn.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm leading-6 text-[var(--text-primary)]">
                          {turn.userText}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-secondary)]">
                          {turn.response?.title ??
                            (turn.status === 'loading' ? '正在生成回答...' : turn.error ?? '等待回答')}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteConversationTurn(turn.id)}
                        className="workspace-icon-button mt-2 h-8 w-8 shrink-0 opacity-0 transition group-hover:opacity-100"
                        title="删除这条会话"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                ) : (
                  <div className="workspace-recent-log-empty px-3 py-4 text-sm leading-7 text-[var(--text-secondary)]">
                    还没有聊天记录。开始一次提问后，这里会保留最近 10 条日志。
                  </div>
                )}
              </div>
            </section>

            <div className="border-t border-[var(--line-soft)] px-4 py-3">
              <div className="workspace-surface-panel rounded-[14px] px-3 py-3">
                <p className="text-xs font-semibold tracking-[0.16em] text-[var(--text-tertiary)] uppercase">
                  当前模式
                </p>
                <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                  {currentModeMeta.label}
                </p>
                <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
                  {currentModeMeta.summary}
                </p>
              </div>
            </div>
          </aside>

          <section
            className={`workspace-main-panel flex min-w-0 flex-1 flex-col ${
              isImmersiveClassroom ? 'workspace-main-panel-classroom' : ''
            }`}
          >
            <div className="workspace-main-topbar workspace-floating-toolbar flex min-h-16 items-center justify-between gap-4 border-b px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="workspace-subject-dock inline-flex items-center gap-1 rounded-[14px] border border-[var(--line-soft)] bg-[var(--surface-primary)] p-1">
                  <Link
                    to="/workspace/shu"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-1.5 text-sm font-medium no-underline transition ${
                      subject === 'shu'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其数
                  </Link>
                  <Link
                    to="/workspace/wen"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-1.5 text-sm font-medium no-underline transition ${
                      subject === 'wen'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其文
                  </Link>
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                    <span className="workspace-mode-pill">{currentModeMeta.stagePill}</span>
                    {subject === 'wen' && currentWenTask ? (
                      <span className="workspace-mode-pill">{currentWenTask.label}</span>
                    ) : null}
                  </div>
                  {!(workspaceView === 'workspace' && activeMode === 'classroom') ? (
                    <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                      {subject === 'wen' && currentWenTask
                        ? `${config.slogan} · ${getWenTaskDescription(wenTaskType, activeMode)}`
                        : `${config.slogan} · ${currentModeMeta.summary}`}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="workspace-secondary-button workspace-command-button inline-flex items-center gap-2 rounded-[12px] px-3 py-1.5 text-sm"
                >
                  <Settings2 size={14} />
                  设置
                </button>
              </div>
            </div>

            <div
              className={`flex-1 ${
                isImmersiveClassroom
                  ? 'workspace-classroom-viewport workspace-classroom-viewport-immersive overflow-y-auto overflow-x-hidden px-2 py-2 sm:px-3 sm:py-3'
                  : isFixedClassroomViewport
                    ? 'workspace-classroom-viewport overflow-y-auto overflow-x-hidden px-4 py-4 sm:px-5 sm:py-5'
                    : 'overflow-y-auto px-4 py-6 sm:px-8'
              }`}
            >
              {showUtilityRail ? (
                <section className="workspace-utility-rail mx-auto mb-5 grid w-full max-w-[1360px] gap-4">
                  {settings.showPageNavigator ? (
                    <div className="workspace-page-switcher">
                      {pageNavigatorTabs.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => (tab.id === 'workspace' ? openWorkspaceHome() : setWorkspaceView(tab.id))}
                          className={`workspace-page-switcher-button ${
                            workspaceView === tab.id ? 'workspace-page-switcher-button-active' : ''
                          }`}
                        >
                          {tab.icon}
                          <span>{tab.label}</span>
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {settings.showWorkspaceInsights ? (
                    <div className="workspace-overview-strip">
                      {pageInsightCards.map((card) => (
                        <article key={card.label} className="workspace-overview-card">
                          <p className="workspace-overview-label">{card.label}</p>
                          <h3 className="workspace-overview-value">{card.value}</h3>
                          <p className="workspace-overview-hint">{card.hint}</p>
                        </article>
                      ))}
                    </div>
                  ) : null}

                  {settings.showQuickActions ? (
                    <div className="workspace-quick-action-strip">
                      {quickActionButtons.map((action) => {
                        const disabled =
                          workspaceView === 'workspace' && conversation.length > 0
                            ? store.loading || !store.response
                            : workspaceView === 'workspace'
                              ? store.loading
                              : false

                        return (
                          <button
                            key={action.id}
                            type="button"
                            onClick={action.onClick}
                            disabled={disabled}
                            className="workspace-quick-action-card"
                          >
                            <span className="workspace-quick-action-label">{action.label}</span>
                            <span className="workspace-quick-action-hint">{action.hint}</span>
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </section>
              ) : null}

              {workspaceView === 'library' ? (
                <div className="mx-auto w-full max-w-[1180px]">
                  <NotebookLibrary
                    data={knowledgeBase}
                    onCreateFolder={createFolder}
                    onRenameFolder={renameFolder}
                    onDeleteFolder={deleteFolder}
                    onCreateNote={createNote}
                    onUpdateNote={updateNote}
                    onDeleteNote={deleteNote}
                    onReplaceData={replaceKnowledgeData}
                  />
                </div>
              ) : null}

              {workspaceView === 'modes' ? (
                <div className="mx-auto grid w-full max-w-[1180px] gap-6">
                  <section className="workspace-surface-panel workspace-hero-panel workspace-fade-enter rounded-[28px] p-7">
                    <p className="workspace-kicker">两种核心教学方式</p>
                    <h1 className="workspace-title mt-3">
                      把工作台聚焦成课堂与笔记两种稳定教学模式
                    </h1>
                    <p className="workspace-description mt-4 max-w-4xl">
                      当前多模态文本对话能力聚焦在“课堂模式”和“笔记模式”。课堂模式负责互动教学闭环，笔记模式负责结构化沉淀，两条主链路共用统一工作台与内容协议。
                    </p>
                  </section>
                  <section className="grid gap-4 xl:grid-cols-3">
                    {modeOverviewCards.map((card, index) => (
                      <article
                        key={card.id}
                        className="workspace-mode-card workspace-fade-enter rounded-[28px] p-5"
                        style={{ animationDelay: `${index * 90}ms` }}
                      >
                        <div className="workspace-mode-card-icon">{card.icon}</div>
                        <p className="workspace-kicker mt-4">{card.title}</p>
                        <h2 className="mt-2 text-xl font-semibold text-[var(--text-primary)]">
                          {card.subtitle}
                        </h2>
                        <div className="mt-4 space-y-3">
                          {card.points.map((point) => (
                            <div key={point} className="workspace-mode-point">
                              {point}
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          className="workspace-secondary-button mt-5 inline-flex rounded-full px-4 py-2 text-sm"
                          onClick={() => updateActiveMode(card.id)}
                        >
                          切换到{card.title}
                        </button>
                      </article>
                    ))}
                  </section>
                </div>
              ) : null}

              {workspaceView === 'workspace' && activeMode === 'note' ? (
                <div className="note-mode-pane mx-auto flex w-full max-w-[1360px] flex-col gap-6">
                  {conversation.length ? (
                    <div className="grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)]">
                      <aside className="space-y-4 xl:sticky xl:top-0 xl:self-start">
                        {inlineModeSwitcher}
                        {wenTaskSwitcher}
                        <section className="workspace-composer-card note-side-panel rounded-[28px] p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <p className="workspace-kicker">笔记工作流</p>
                              <h2 className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
                                {draftOutline ? '先确认大纲，再生成正文' : '继续压实当前这份笔记'}
                              </h2>
                              <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">
                                {draftOutline
                                  ? '当前只允许改大纲或确认大纲，正式内容会在确认后再流式展开。'
                                  : '这里保留最小操作面板，让正文区尽量大，适合持续阅读与整理。组件偏好已移到设置里，由 AI 自主判断是否真的需要添加。'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={saveLatestResponseToNotebook}
                              disabled={!latestCompletedTurn?.response}
                              className="workspace-secondary-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:opacity-50"
                            >
                              <NotebookTabs size={16} />
                              存入笔记库
                            </button>
                            {subject === 'wen' ? (
                              <button
                                type="button"
                                onClick={exportLatestWenResponse}
                                disabled={!latestCompletedTurn?.response}
                                className="workspace-secondary-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm disabled:opacity-50"
                              >
                                <BookOpenText size={16} />
                                导出 Markdown
                              </button>
                            ) : null}
                          </div>
                          {exportFeedback ? (
                            <p className="mt-3 text-sm text-[var(--text-secondary)]">{exportFeedback}</p>
                          ) : null}

                            <div className="workspace-followup-panel mt-4 rounded-[22px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-4">
                            <p className="text-sm font-semibold text-[var(--text-primary)]">继续补充</p>
                            <p className="mt-1 text-sm leading-7 text-[var(--text-secondary)]">
                              {draftOutline
                                ? '例如指出哪一节需要更细、是否需要图示、是否要补验证环节。'
                                : '例如要求换一种讲法、压缩成答题点，或补一张真正有用的图。'}
                            </p>
                            <div className="workspace-followup-input mt-3 flex items-center gap-3 rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)] px-4 py-3">
                              <input
                                value={followup}
                                onChange={(event) => setFollowup(event.target.value)}
                                onKeyDown={(event) => {
                                  const shouldSubmit =
                                    settings.sendShortcut === 'enter'
                                      ? event.key === 'Enter' && !event.shiftKey
                                      : event.key === 'Enter' && (event.metaKey || event.ctrlKey)

                                  if (shouldSubmit) {
                                    event.preventDefault()
                                    void submitFollowup(followup)
                                  }
                                }}
                                placeholder={
                                  draftOutline
                                    ? '例如：第 2 部分太粗，请细化'
                                    : '例如：压缩成考前复习版'
                                }
                                className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-tertiary)]"
                              />
                              <button
                                type="button"
                                onClick={() => void submitFollowup(followup)}
                                disabled={!store.response || store.loading || !followup.trim()}
                                  className="app-primary-button workspace-primary-command inline-flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-50"
                              >
                                {store.loading ? (
                                  <LoaderCircle className="animate-spin" size={16} />
                                ) : (
                                  <WandSparkles size={16} />
                                )}
                              </button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-2">
                              {(draftOutline
                                ? [
                                    '把图形计划写细一点',
                                    '把导图分支再展开',
                                    '增加验证环节',
                                    '重写成更适合学生的结构',
                                  ]
                                : config.quickActions
                              ).map((action) => (
                                <button
                                  key={action}
                                  type="button"
                                  className="workspace-quick-pill rounded-full px-4 py-2 text-sm"
                                  onClick={() => void submitFollowup(action)}
                                  disabled={!store.response || store.loading}
                                >
                                  {action}
                                </button>
                              ))}
                            </div>
                          </div>

                          {store.error ? (
                            <section className="mt-4 rounded-[20px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                              {store.error}
                            </section>
                          ) : null}
                        </section>
                      </aside>

                      <div className="min-w-0 space-y-6">
                        {conversation.map((turn) => (
                          <section
                            key={turn.id}
                            id={`turn-${turn.id}`}
                            className="note-turn-shell grid gap-4 xl:grid-cols-[220px_minmax(0,1fr)]"
                          >
                            <aside className="note-turn-query rounded-[24px] px-4 py-4">
                              <p className="text-xs font-semibold tracking-[0.18em] text-[var(--text-tertiary)] uppercase">
                                提问 {formatSidebarTime(turn.createdAt)}
                              </p>
                              <p className="mt-3 text-sm leading-7 text-[var(--text-primary)]">
                                {turn.userText}
                              </p>
                              {turn.sourceText ? (
                                <div className="mt-3 rounded-[18px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-3 py-3 text-sm leading-7 text-[var(--text-secondary)]">
                                  {turn.sourceText}
                                </div>
                              ) : null}
                              {subject === 'wen' && turn.taskType ? (
                                <div className="mt-3 inline-flex rounded-full border border-[var(--line-soft)] bg-[var(--surface-primary)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                                  {getWenTaskDefinition(turn.taskType).label}
                                </div>
                              ) : null}
                            </aside>

                            <article className="note-turn-response min-w-0 rounded-[24px] px-1 py-1">
                              {turn.status === 'loading' ? (
                                <div className="rounded-[22px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-5 py-4">
                                  <div className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)]">
                                    <LoaderCircle className="animate-spin" size={16} />
                                    {draftOutline && turn.id === latestTurn?.id
                                      ? '正在根据你确认后的骨架继续展开正文...'
                                      : '正在流式生成教学内容...'}
                                  </div>
                                  {turn.id === latestTurn?.id && store.streamLog.length ? (
                                    <div className="note-stream-preview mt-4 rounded-[18px] px-4 py-4 text-sm leading-7 text-[var(--text-secondary)]">
                                      {getStreamPreview(store.streamLog)}
                                    </div>
                                  ) : null}
                                </div>
                              ) : null}

                              {turn.status === 'error' ? (
                                <div className="rounded-[24px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                  {turn.error ?? '生成失败。'}
                                </div>
                              ) : null}

                              {turn.response ? (
                                <ResultFeed
                                  response={turn.response}
                                  question={turn.userText}
                                  subject={subject}
                                  activeStepIndex={store.activeStepIndex}
                                  activeSegmentId={store.activeSegmentId}
                                  busy={store.loading}
                                  onStepChange={store.setActiveStepIndex}
                                  onSegmentSelect={store.setActiveSegmentId}
                                  onItemUpdate={(itemId, updater) =>
                                    handleTurnItemUpdate(turn.id, itemId, updater)
                                  }
                                  onClassroomAction={undefined}
                                  onOutlineAction={(itemId, action, payload) =>
                                    void submitOutlineAction(turn.response!, itemId, action, payload)
                                  }
                                />
                              ) : null}
                            </article>
                          </section>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <section className="flex min-h-[68vh] flex-col items-center justify-center px-6 text-center">
                      <div className="workspace-empty-badge">笔记模式</div>
                      <h1 className="text-[2rem] font-semibold tracking-tight text-[var(--text-primary)]">
                        有什么需要整理成学习笔记？
                      </h1>
                      <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
                        {subject === 'shu'
                          ? '当前工作台会把多模态讲解、图形说明、分步推导与验证整合成结构化笔记流，并支持沉淀到笔记库。'
                          : '当前工作台会把原文依据、分析过程、规范答案与思维导图整合成结构化笔记流，并支持沉淀到笔记库。'}
                      </p>

                      <div className="mt-6 w-full max-w-[760px] text-left">
                        {inlineModeSwitcher}
                        {wenTaskSwitcher}
                        {subject === 'wen' ? (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {config.examples
                              .filter((example) => example.taskType === wenTaskType)
                              .map((example) => (
                                <button
                                  key={example.id}
                                  type="button"
                                  className="workspace-quick-action-card text-left"
                                  onClick={() =>
                                    void submitAsk({
                                      question: example.question,
                                      sourceText: example.sourceText,
                                      taskType: example.taskType,
                                      options: {
                                        explainMode: example.explainMode,
                                      },
                                    })
                                  }
                                >
                                  <span className="workspace-quick-action-label">{example.title}</span>
                                  <span className="workspace-quick-action-hint">{example.sourceText}</span>
                                </button>
                              ))}
                          </div>
                        ) : null}
                        <div className="mt-4">
                          <Composer
                            composerId="main-composer"
                            placeholder={getModePlaceholder(subject, activeMode, wenTaskType)}
                            loading={store.loading}
                            sendShortcut={settings.sendShortcut}
                            title="笔记模式"
                            description={
                              subject === 'wen'
                                ? `${getWenTaskDescription(wenTaskType, activeMode)} 第一轮会先给你一份可确认的大纲。`
                                : '第一轮只先给你一份可确认的大纲。确认后，再按需要补正文、图示和必要组件。是否添加组件由 AI 自主判断。'
                            }
                            submitLabel="开始整理"
                            onSubmit={submitAsk}
                          />
                        </div>
                      </div>
                    </section>
                  )}

                  {noteTurnCount >= 5 ? (
                    <section className="workspace-mode-suggestion rounded-[24px] px-5 py-4">
                      <div>
                        <p className="workspace-kicker">模式建议</p>
                        <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">
                          你已经围绕这个问题进行了多次追问，建议切换到课堂模式，边讲边练，系统后续可以根据作答情况继续调整教学路径。
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => updateActiveMode('classroom')}
                        className="workspace-secondary-button inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm"
                      >
                        切换到课堂模式
                      </button>
                    </section>
                  ) : null}
                </div>
              ) : null}

              {workspaceView === 'workspace' && activeMode === 'classroom' ? (
                <div
                  ref={classroomViewportRef}
                  className={`mx-auto flex w-full max-w-[1680px] flex-col gap-4 ${
                    isFixedClassroomViewport ? 'min-h-full' : ''
                  }`}
                >
                  {conversation.length && !shouldShowWorkspaceLanding ? (
                    <div ref={classroomFlowRef} className="flex min-h-0 flex-1 flex-col gap-3">
                      {latestTurn?.status === 'loading' ? (
                        <div className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-2 text-sm text-[var(--text-secondary)] shadow-sm">
                          <LoaderCircle className="animate-spin" size={16} />
                          {`课堂正在调整：${getClassroomPromptLabel(latestTurn.userText)}`}
                        </div>
                      ) : null}

                      {latestTurn?.status === 'error' ? (
                        <div className="shrink-0 rounded-[24px] border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                          {latestTurn.error ?? '生成失败。'}
                        </div>
                      ) : null}

                      {latestRenderableClassroomTurn?.response ? (
                        <div
                          ref={(node) => {
                            classroomFullscreenRef.current = node
                            classroomShellRef.current = node
                          }}
                          className="classroom-fullscreen-shell min-h-0 flex-1"
                        >
                          <ClassroomStage
                            response={latestRenderableClassroomTurn.response}
                            subject={subject}
                            busy={store.loading}
                            voiceEnabled={classroomVoiceEnabled}
                            canSave={Boolean(latestCompletedTurn?.response)}
                            isFullscreen={classroomFullscreen}
                            onVoiceToggle={() => setClassroomVoiceEnabled((current) => !current)}
                            onToggleFullscreen={() => void toggleClassroomFullscreen()}
                            onSaveNotebook={saveLatestResponseToNotebook}
                            onClassroomAction={(instruction) => void submitFollowup(instruction)}
                            onClassroomInteraction={handleClassroomInteraction}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <section className="flex min-h-[68vh] flex-col items-center justify-center gap-4 px-6 py-8 text-center">
                      <div className="workspace-empty-badge">课堂模式</div>
                      <h1 className="max-w-3xl text-[2rem] font-semibold tracking-tight text-[var(--text-primary)]">
                        从这节课开始边学边练边调整
                      </h1>
                      <p className="max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
                        {subject === 'shu'
                          ? '输入一道题、一个知识点或一段题干后，系统会先判断你的理解状态，再围绕诊断、讲解、练习、评估和调整组织互动课堂。'
                          : '输入阅读题、作文题或语文学习主题后，系统会先判断你的理解状态，再围绕诊断、讲解、练习、评估和调整组织互动课堂。'}
                      </p>

                      <div className="workspace-empty-content-block">
                        {inlineModeSwitcher}
                        {wenTaskSwitcher}
                        {subject === 'wen' ? (
                          <div className="mt-4 grid gap-3 sm:grid-cols-2">
                            {config.examples
                              .filter((example) => example.taskType === wenTaskType)
                              .map((example) => (
                                <button
                                  key={example.id}
                                  type="button"
                                  className="workspace-quick-action-card text-left"
                                  onClick={() =>
                                    void submitAsk({
                                      question: example.question,
                                      sourceText: example.sourceText,
                                      taskType: example.taskType,
                                      options: {
                                        explainMode: example.explainMode,
                                      },
                                    })
                                  }
                                >
                                  <span className="workspace-quick-action-label">{example.title}</span>
                                  <span className="workspace-quick-action-hint">{example.sourceText}</span>
                                </button>
                              ))}
                          </div>
                        ) : null}
                        <div className="mt-4">
                          <Composer
                            composerId="main-composer"
                            placeholder={getModePlaceholder(subject, activeMode, wenTaskType)}
                            loading={store.loading}
                            sendShortcut={settings.sendShortcut}
                            title="课堂模式"
                            description={
                              subject === 'wen'
                                ? `${getWenTaskDescription(wenTaskType, activeMode)} 课堂会根据你的追问和作答继续调整讲解路径。`
                                : '课堂模式会根据你的实时作答和提问继续调整讲解路径，形成真正的互动教学闭环。'
                            }
                            submitLabel="开始课堂"
                            onSubmit={submitAsk}
                          />
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              ) : null}
            </div>

          </section>
        </div>
      </main>

      <WorkspaceSettingsDrawer
        open={settingsOpen}
        subject={subject}
        settings={settings}
        selectedNoteComponents={selectedNoteComponents}
        onClose={() => setSettingsOpen(false)}
        onChange={setSettings}
        onClearConversation={resetConversation}
        onToggleNoteComponent={toggleNoteComponent}
        onSelectAllNoteComponents={selectAllNoteComponents}
        onResetRecommendedNoteComponents={resetRecommendedNoteComponents}
      />
    </>
  )
}

function formatSidebarTime(timestamp: number) {
  const date = new Date(timestamp)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(
    2,
    '0',
  )}`
}

function getStreamPreview(chunks: string[]) {
  const preview = chunks.join('').replace(/\s+/g, ' ').trim()
  if (!preview) {
    return 'AI 正在整理结构和讲解顺序...'
  }

  return preview
}

function SidebarAction({
  icon,
  label,
  onClick,
  active,
}: {
  icon: ReactNode
  label: string
  onClick?: () => void
  active?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left transition',
        active
          ? 'bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[var(--shadow-soft)]'
          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)]',
      ].join(' ')}
    >
      <span className="inline-flex h-4 w-4 items-center justify-center">{icon}</span>
      <span>{label}</span>
    </button>
  )
}

function findDraftOutline(response: StructuredResponse | null) {
  if (!response) {
    return null
  }

  return (
    response.items.find(
      (item): item is OutlineContentItem => isOutlineItem(item) && item.status === 'draft',
    ) ?? null
  )
}

function serializeOutline(item: OutlineContentItem) {
  return item.sections
    .map((section, index) => `${index + 1}. ${section.title}\n${section.summary}`)
    .join('\n\n')
}

function getClassroomPromptLabel(promptText: string) {
  const text = promptText.trim()
  if (!text) {
    return '继续课堂'
  }

  return text.length > 28 ? `${text.slice(0, 28)}...` : text
}

function sanitizeSelectedComponents(
  subject: Subject,
  components: NoteComponentType[] | undefined,
): NoteComponentType[] {
  const available = getAvailableNoteComponents(subject)
  const next = Array.isArray(components)
    ? components.filter(
        (component, index): component is NoteComponentType =>
          available.includes(component) && components.indexOf(component) === index,
      )
    : []

  return next.length > 0 ? next : getRecommendedNoteComponents(subject)
}

function normalizeStoredConversation(turns: ConversationTurn[]): ConversationTurn[] {
  return turns.map((turn) => {
    if (!turn.response) {
      return turn
    }

    if (!Array.isArray(turn.response.items)) {
      return {
        ...turn,
        response: null,
        status: 'error',
        error: turn.error ?? '检测到旧版课堂缓存，已自动忽略，请重新开始当前课堂。',
      }
    }

    return {
      ...turn,
      response: {
        ...turn.response,
        items: turn.response.items.map((item) =>
          isGeoGebraItem(item) ? resetGeoGebraValidation(item) : item,
        ),
      },
    }
  })
}

function sanitizeDownloadName(input: string) {
  return input.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'zhiqiran-wen-export'
}

function downloadTextFile(fileName: string, content: string, mimeType: string) {
  if (typeof document === 'undefined') {
    return
  }

  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  window.setTimeout(() => {
    URL.revokeObjectURL(url)
    link.remove()
  }, 1000)
}

function resetGeoGebraValidation(item: GeoGebraContentItem): GeoGebraContentItem {
  return {
    ...item,
    validation: {
      status: 'pending',
      attempts: 0,
      message: '已恢复历史图形内容，点击后重新进行真实 GeoGebra 校验。',
      failedCommand: undefined,
      errors: [],
    },
  }
}
