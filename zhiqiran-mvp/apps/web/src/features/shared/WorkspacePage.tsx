import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpenText,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  FolderTree,
  GraduationCap,
  LoaderCircle,
  NotebookTabs,
  Settings2,
  Sparkles,
  Trash2,
  WandSparkles,
} from 'lucide-react'
import type {
  AskStreamRequest,
  ClassroomQuestionContext,
  ContentItem,
  FollowupRequest,
  GeoGebraContentItem,
  NoteComponentType,
  OutlineContentItem,
  StructuredResponse,
  Subject,
  WenTaskType,
} from '@zhiqiran/mvp-protocol'
import {
  isClassroomSessionItem,
  isFormulaInputQuestionItem,
  isGeoGebraItem,
  isOutlineItem,
  isSingleChoiceQuestionItem,
} from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import type { ExampleTask } from '@zhiqiran/mvp-subject-config'
import { applyThemeMode } from '../../components/theme-mode'
import { Composer } from './Composer'
import { writeBrowserStorage } from './browser-storage'
import { ClassroomStage, getCurrentStage, getStageItems } from './ClassroomStage'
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
  outlineSourceTurnId?: string
  outlineActionType?: 'confirm' | 'regenerate'
  response: StructuredResponse | null
  status: 'loading' | 'done' | 'error'
  error?: string
  createdAt: number
}

type WorkspaceView = WorkspaceLandingView
type WorkspaceLandingExample = ExampleTask & {
  options?: AskStreamRequest['options']
}

const wenLandingExtraExamples: Partial<Record<WenTaskType, WorkspaceLandingExample[]>> = {
  modern_reading: [
    {
      id: 'wen-modern-reading-teahouse-mindmap',
      title: '《茶馆》结构解读',
      question: '解读老舍先生的《茶馆》，生成思维导图',
      sourceText: '从主题思想、人物形象、戏剧结构与语言特色切入，生成一份带思维导图的结构化解读。',
      taskType: 'modern_reading',
    },
  ],
  classical_chinese: [
    {
      id: 'wen-classical-chinese-chibi-example',
      title: '《赤壁》情感赏析',
      question: '请逐句翻译、梳理手法并概括情感主旨。',
      sourceText:
        '《赤壁》：折戟沉沙铁未销，自将磨洗认前朝。东风不与周郎便，铜雀春深锁二乔。',
      taskType: 'classical_chinese',
    },
  ],
  essay_coaching: [
    {
      id: 'wen-essay-coaching-growth-example',
      title: '记叙文提纲与开头',
      question: '请帮我完成审题、立意、提纲和开头示范。',
      sourceText:
        '作文题：请以“那一次，我真正读懂了你”为题，写一篇记叙文。要求先明确叙事重心，再给出提纲和开头示范。',
      taskType: 'essay_coaching',
    },
  ],
  language_training: [
    {
      id: 'wen-language-training-sentence-example',
      title: '病句修改训练',
      question: '请说明规则，并给出基础版与优化版答案。',
      sourceText:
        '语言运用题：请修改病句“通过这次活动，使我更加明确了自己的目标”，并说明修改理由。',
      taskType: 'language_training',
    },
  ],
}

function buildWenLandingExamples(
  examples: ExampleTask[],
  wenTaskType: WenTaskType,
): WorkspaceLandingExample[] {
  const filteredExamples = examples.filter((example) => example.taskType === wenTaskType)
  const extraExamples = wenLandingExtraExamples[wenTaskType] ?? []

  if (filteredExamples.length === 0) {
    return [...extraExamples]
  }

  return [filteredExamples[0], ...extraExamples, ...filteredExamples.slice(1)]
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
  const resetStore = store.reset
  const [followup, setFollowup] = useState('')
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('workspace')
  const [showWorkspaceLanding, setShowWorkspaceLanding] = useState(subject === 'shu')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [classroomVoiceEnabled, setClassroomVoiceEnabled] = useState(false)
  const [classroomFullscreen, setClassroomFullscreen] = useState(false)
  const [workspaceSidebarCollapsed, setWorkspaceSidebarCollapsed] = useState(false)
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
  const wenLandingExamples: WorkspaceLandingExample[] =
    subject === 'wen'
      ? buildWenLandingExamples(config.examples, wenTaskType)
      : []
  const shuNoteLandingExamples: WorkspaceLandingExample[] =
    subject === 'shu'
      ? [
          {
            id: 'shu-note-equation-example',
            title: '一元二次方程解题笔记',
            question: '请把这道一元二次方程题整理成结构化学习笔记。',
            sourceText: '题目：解方程 x^2 - 5x + 6 = 0，并写出判断结构、求解步骤与代回验证。',
          },
          {
            id: 'shu-note-function-outline-example',
            title: '二次函数知识提纲',
            question: '请整理二次函数的核心知识框架，并生成复习提纲。',
            sourceText: '围绕顶点、对称轴、开口方向、最值与式图对应关系，生成一份便于复习的结构化提纲。',
            options: {
              preferMindMap: true,
            },
          },
        ]
      : []
  const shuClassroomLandingExamples: WorkspaceLandingExample[] =
    subject === 'shu'
      ? [
          {
            id: 'shu-classroom-vertex-example',
            title: '二次函数顶点探究',
            question: '请分步讲解这道二次函数题，并说明顶点、对称轴和最值的关系。',
            sourceText: '题目：已知二次函数 y = x^2 - 4x + 3，求它的顶点坐标、对称轴，并判断当 x 取何值时函数值最小。',
            explainMode: 'interactive',
          },
          {
            id: 'shu-classroom-equation-example',
            title: '一元二次方程分步求解',
            question: '请用课堂模式分步讲解一元二次方程的求解思路，并带我完成一轮诊断、讲解和练习。',
            sourceText: '围绕结构识别、因式分解、公式法与代回验证，先诊断基础，再系统讲解核心方法与易错点，并补充针对性练习。',
            options: {
              preferMindMap: true,
            },
          },
        ]
      : []
  const [exportFeedback, setExportFeedback] = useState('')
  const activeRequestRef = useRef<{ id: string; controller: AbortController } | null>(null)
  const classroomQuestionRequestRef = useRef<AbortController | null>(null)
  const classroomViewportRef = useRef<HTMLDivElement | null>(null)
  const classroomFlowRef = useRef<HTMLDivElement | null>(null)
  const classroomShellRef = useRef<HTMLDivElement | null>(null)
  const initializedModeSubjectRef = useRef<Subject | null>(null)

  const clearPersistedSceneConversation = useCallback(() => {
    if (subject === 'wen') {
      clearWenRuntimeConversation()
      return
    }

    clearStoredConversation(subject)
  }, [subject])

  const resetSceneState = useCallback(
    (
      _reason: string,
      options?: {
        showWorkspaceLanding?: boolean
      },
    ) => {
      // Every route re-entry, mode switch, and new-scene start must flow through
      // this reset so transient conversation/cache state never leaks forward.
      activeRequestRef.current?.controller.abort()
      activeRequestRef.current = null
      classroomQuestionRequestRef.current?.abort()
      classroomQuestionRequestRef.current = null
      handledClassroomInteractionsRef.current.clear()
      pendingClassroomInteractionsRef.current = []
      classroomStageKeyRef.current = ''
      setWorkspaceSidebarCollapsed(false)
      setConversation([])
      setFollowup('')
      setExportFeedback('')
      resetStore()
      setStoreResponse(null)
      setClassroomFullscreen(false)
      clearPersistedSceneConversation()
      if (subject === 'shu') {
        setShowWorkspaceLanding(options?.showWorkspaceLanding ?? true)
      } else {
        setShowWorkspaceLanding(false)
      }
    },
    [clearPersistedSceneConversation, resetStore, setStoreResponse, subject],
  )

  useEffect(
    () => () => {
      activeRequestRef.current?.controller.abort()
      classroomQuestionRequestRef.current?.abort()
    },
    [],
  )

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
    setKnowledgeBase(storedKnowledgeBase)
    if (subject === 'wen') {
      const latestTaskTurn = [...storedConversation]
        .reverse()
        .find((turn) => Boolean(turn.taskType))
      setWenTaskType(latestTaskTurn?.taskType ?? defaultWenTaskType)
    }
    setWorkspaceView(subject === 'shu' ? 'workspace' : (settings.defaultViewBySubject[subject] ?? 'workspace'))
    resetSceneState('route-entry', {
      showWorkspaceLanding: subject === 'shu',
    })
  }, [resetSceneState, settings.defaultViewBySubject, settings.persistSessions, storageHydrated, subject])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    if (initializedModeSubjectRef.current !== subject) {
      setActiveMode(subject === 'shu' ? 'note' : (settings.preferredModeBySubject[subject] ?? 'note'))
      initializedModeSubjectRef.current = subject
    }
    setSelectedNoteComponents(
      sanitizeSelectedComponents(subject, settings.preferredNoteComponentsBySubject[subject]),
    )
    setClassroomVoiceEnabled(settings.autoEnableClassroomVoice)
  }, [
    storageHydrated,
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
  }, [activeMode, conversation, settings.persistSessions, storageHydrated, subject])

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
    showWorkspaceLanding
  const isWorkspaceStudyViewport = workspaceView === 'workspace'
  const isFixedClassroomViewport = isWorkspaceStudyViewport && activeMode === 'classroom'
  const isImmersiveWorkspace = isWorkspaceStudyViewport && workspaceSidebarCollapsed
  const handledClassroomInteractionsRef = useRef<Set<string>>(new Set())
  const pendingClassroomInteractionsRef = useRef<ClassroomInteractionEvent[]>([])
  const classroomStageKeyRef = useRef<string>('')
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

  const openWorkspaceHome = useCallback(() => {
    resetSceneState('open-workspace-home', {
      showWorkspaceLanding: subject === 'shu',
    })
    setWorkspaceView('workspace')
    if (subject === 'shu') {
      setActiveMode('note')
    }
  }, [resetSceneState, subject])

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

  useEffect(() => {
    if (workspaceView !== 'workspace') {
      setWorkspaceSidebarCollapsed(false)
    }
  }, [workspaceView])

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
  const pageNavigatorTabs = useMemo(
    () => [
      { id: 'workspace' as const, label: '工作台', icon: <Sparkles size={14} /> },
      { id: 'library' as const, label: '笔记库', icon: <BookOpenText size={14} /> },
      { id: 'modes' as const, label: '模式框架', icon: <FolderTree size={14} /> },
    ],
    [],
  )
  const landingExamples =
    subject === 'shu'
      ? activeMode === 'note'
        ? shuNoteLandingExamples
        : shuClassroomLandingExamples
      : wenLandingExamples
  const landingExamplesBlock = landingExamples.length ? (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {landingExamples.map((example) => (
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
                ...example.options,
              },
            })
          }
        >
          <span className="workspace-quick-action-badge">示例</span>
          <span className="workspace-quick-action-label">{example.title}</span>
          <span className="workspace-quick-action-hint">{example.sourceText}</span>
        </button>
      ))}
    </div>
  ) : null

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
    resetSceneState('submit-ask:new-scene', {
      showWorkspaceLanding: false,
    })
    const turnId = crypto.randomUUID()
    const request = beginRequest(turnId)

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

  async function submitStructuredFollowup(
    promptText: string,
    payload: FollowupRequest,
    options?: {
      outlineSourceTurnId?: string
      outlineActionType?: 'confirm' | 'regenerate'
      cleanupSourceTurnOnSuccess?: boolean
    },
  ) {
    const turnId = crypto.randomUUID()
    const request = beginRequest(turnId)
    setShowWorkspaceLanding(false)
    setConversation((current) => [
      ...current,
      {
        id: turnId,
        userText: activeMode === 'classroom' ? getClassroomPromptLabel(promptText) : promptText,
        taskType: subject === 'wen' ? wenTaskType : undefined,
        outlineSourceTurnId: options?.outlineSourceTurnId,
        outlineActionType: options?.outlineActionType,
        response: null,
        status: 'loading',
        createdAt: Date.now(),
      },
    ])
    store.setLoading(true)
    store.setError(null)
    store.clearStreamLog()

    try {
      // 使用流式端点：非流式 /followup 需等待模型完整生成，会触发网关 60s 超时（504）
      const response = await consumeStructuredStream({
        url: `/api/${subject}/followup/stream`,
        payload: {
          ...payload,
          taskType: subject === 'wen' ? wenTaskType : undefined,
          teachingMode: activeMode,
          preferredComponents: selectedNoteComponents,
        } satisfies FollowupRequest,
        signal: request.controller.signal,
      })
      if (!isActiveRequest(request.id)) {
        return
      }
      store.setResponse(response)
      setConversation((current) => {
        const nextConversation: ConversationTurn[] = current.map((turn) =>
          turn.id === turnId
            ? {
                ...turn,
                response,
                status: 'done' as const,
                error: undefined,
              }
            : turn,
        )

        if (options?.cleanupSourceTurnOnSuccess && options.outlineSourceTurnId) {
          return nextConversation.filter((turn) => turn.id !== options.outlineSourceTurnId)
        }

        return nextConversation
      })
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

  const submitClassroomQuestion = useCallback(
    async (payload: ClassroomQuestionContext) => {
      if (activeMode !== 'classroom' || !latestRenderableClassroomTurn?.response) {
        throw new Error('当前课堂上下文不可用，请先重新进入这节课。')
      }

      classroomQuestionRequestRef.current?.abort()
      const controller = new AbortController()
      classroomQuestionRequestRef.current = controller

      try {
        return await consumeStructuredStream({
          url: `/api/${subject}/followup/stream`,
          payload: {
            responseId: latestRenderableClassroomTurn.response.responseId,
            instruction: payload.question,
            mode: 'followup',
            teachingMode: 'classroom',
            preferredComponents: selectedNoteComponents,
            classroomQuestion: payload,
            context: {
              subject,
              items: latestRenderableClassroomTurn.response.items,
            },
          } satisfies FollowupRequest,
          signal: controller.signal,
        })
      } finally {
        if (classroomQuestionRequestRef.current === controller) {
          classroomQuestionRequestRef.current = null
        }
      }
    },
    [activeMode, latestRenderableClassroomTurn?.response, selectedNoteComponents, subject],
  )

  const handleClassroomInteraction = useCallback(
    (event: ClassroomInteractionEvent) => {
      if (activeMode !== 'classroom' || store.loading || !store.response) {
        return
      }

      if (handledClassroomInteractionsRef.current.has(event.id)) {
        return
      }

      const session = store.response.items.find(isClassroomSessionItem)
      const stage = getCurrentStage(session ?? null)
      const currentStageKey = `${store.response.responseId}:${stage?.id ?? 'none'}`

      // 如果课堂阶段已变化，丢弃上一阶段未提交的交互，重新收集
      if (classroomStageKeyRef.current !== currentStageKey) {
        classroomStageKeyRef.current = currentStageKey
        pendingClassroomInteractionsRef.current = []
      }

      handledClassroomInteractionsRef.current.add(event.id)
      pendingClassroomInteractionsRef.current.push(event)

      // 收集当前课堂阶段的所有「需作答题目」组件。当页面存在多道题目时，
      // 必须等全部题目都提交答案后，再一次性向大模型发送 followup，避免每答一题就请求一次。
      const stageItems = getStageItems(store.response.items, stage ?? null)
      const questionItemIds = new Set(
        stageItems
          .filter(
            (item) => isSingleChoiceQuestionItem(item) || isFormulaInputQuestionItem(item),
          )
          .map((item) => item.id),
      )

      if (questionItemIds.size === 0) {
        // 当前阶段没有需要等待的题目，立即提交已收集的交互
        const events = pendingClassroomInteractionsRef.current
        pendingClassroomInteractionsRef.current = []
        submitClassroomInteractionBatch(events)
        return
      }

      const answeredQuestionIds = new Set(
        pendingClassroomInteractionsRef.current
          .filter((e) => questionItemIds.has(e.itemId))
          .map((e) => e.itemId),
      )

      if (answeredQuestionIds.size === questionItemIds.size) {
        const events = pendingClassroomInteractionsRef.current
        pendingClassroomInteractionsRef.current = []
        submitClassroomInteractionBatch(events)
      }
    },
    [activeMode, store.loading, store.response],
  )

  function submitClassroomInteractionBatch(events: ClassroomInteractionEvent[]) {
    if (events.length === 0 || !store.response) {
      return
    }

    void submitStructuredFollowup(
      events.map((event) => event.itemTitle).join('、'),
      {
        responseId: store.response.responseId,
        instruction: '',
        mode: 'followup',
        classroomInteractions: events,
        context: {
          subject,
          items: store.response.items,
        },
      },
    )
  }

  async function submitOutlineAction(
    sourceTurnId: string,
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
      {
        outlineSourceTurnId: sourceTurnId,
        outlineActionType: action,
        cleanupSourceTurnOnSuccess: action === 'confirm',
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

    resetSceneState('reset-conversation', {
      showWorkspaceLanding: subject === 'shu',
    })
    if (subject === 'shu') {
      setActiveMode('note')
    }
  }

  function deleteConversationTurn(turnId: string) {
    const nextConversation = conversation.filter((turn) => turn.id !== turnId)
    setConversation(nextConversation)
    setFollowup('')
    const latestDoneTurn = [...nextConversation].reverse().find((turn) => turn.status === 'done' && turn.response)
    setStoreResponse(latestDoneTurn?.response ?? null)
    if (!nextConversation.length) {
      resetSceneState('delete-last-turn', {
        showWorkspaceLanding: subject === 'shu',
      })
      if (subject === 'shu') {
        setActiveMode('note')
      }
    }
  }

  function updateActiveMode(mode: TeachingMode) {
    resetSceneState('switch-mode', {
      showWorkspaceLanding: subject === 'shu',
    })
    setActiveMode(mode)
    setSettings((current) => ({
      ...current,
      preferredModeBySubject: {
        ...current.preferredModeBySubject,
        [subject]: mode,
      },
    }))
    setWorkspaceView('workspace')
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
    setExportFeedback(`Markdown 已开始下载：${latestCompletedTurn.response.title}.md`)
  }

  const showUtilityRail =
    !(workspaceView === 'workspace' && activeMode === 'classroom') &&
    settings.showPageNavigator

  if (!clientReady) {
    return (
      <main className="workspace-app-shell workspace-app-shell-spatial min-h-screen p-2.5 text-[var(--text-primary)]">
        <div className="workspace-app-frame flex h-[calc(100vh-1.25rem)] w-full items-center justify-center overflow-hidden rounded-[20px] border">
          <div className="rounded-[24px] border border-[var(--line-soft)] bg-[var(--surface-panel)] px-6 py-5 text-center shadow-[var(--shadow-soft)]">
            <p suppressHydrationWarning className="workspace-kicker">
              {config.name}工作台
            </p>
            <p suppressHydrationWarning className="mt-2 text-sm text-[var(--text-secondary)]">
              正在准备交互式学习空间...
            </p>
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
          className={`workspace-app-frame flex w-full rounded-[20px] border ${
            isFixedClassroomViewport
              ? 'workspace-app-frame-page-scroll'
              : 'h-[calc(100vh-1.25rem)] overflow-hidden'
          } ${
            isImmersiveWorkspace ? 'workspace-app-frame-classroom' : ''
          }`}
        >
          <aside
            data-testid="workspace-sidebar"
            className={[
              'workspace-sidebar hidden h-full w-[296px] shrink-0 md:flex md:flex-col',
              compactSidebar ? 'workspace-sidebar-compact' : '',
              isImmersiveWorkspace ? 'workspace-sidebar-collapsed' : '',
            ].join(' ')}
            aria-hidden={isImmersiveWorkspace}
          >
            <div className="flex items-center justify-between px-3 pb-3 pt-4">
              <div className="flex items-center gap-2">
                {isWorkspaceStudyViewport ? (
                  <button
                    type="button"
                    onClick={() => setWorkspaceSidebarCollapsed(true)}
                    className="workspace-sidebar-toggle-button"
                    title="收拢工作区侧栏"
                    aria-label="收拢工作区侧栏"
                    data-testid="workspace-sidebar-collapse"
                  >
                    <ChevronLeft size={16} />
                    <span>收拢</span>
                  </button>
                ) : null}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="workspace-icon-button"
                  title="打开设置"
                >
                  <Settings2 size={16} />
                </button>
              </div>
            </div>

            <div className="px-3">
              <div className="workspace-surface-panel workspace-subject-dock-shell mb-3 rounded-[14px] p-1">
                <div className="grid grid-cols-2 gap-1">
                  <a
                    href="/workspace/shu"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
                      subject === 'shu'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                    aria-current={subject === 'shu' ? 'page' : undefined}
                  >
                    知其数
                  </a>
                  <a
                    href="/workspace/wen"
                    className={`workspace-subject-dock-link rounded-[10px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
                      subject === 'wen'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                    aria-current={subject === 'wen' ? 'page' : undefined}
                  >
                    知其文
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-1 px-3 text-sm">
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
                          if (subject === 'shu' && workspaceView === 'workspace' && showWorkspaceLanding) {
                            setShowWorkspaceLanding(false)
                            if (activeMode === 'classroom') {
                              openRecentWorkspaceSession()
                              return
                            }

                            setStoreResponse(turn.response ?? latestCompletedTurn?.response ?? null)
                            if (typeof window !== 'undefined') {
                              window.requestAnimationFrame(() => {
                                document
                                  .getElementById(`turn-${turn.id}`)
                                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                              })
                            }
                            return
                          }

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
            data-testid="workspace-main-panel"
            className={`workspace-main-panel flex min-w-0 flex-1 flex-col ${
              isImmersiveWorkspace ? 'workspace-main-panel-classroom workspace-main-panel-expanded' : ''
            } ${isFixedClassroomViewport ? 'workspace-main-panel-page-scroll' : ''}`}
          >
            <div className="workspace-main-topbar workspace-floating-toolbar flex min-h-16 items-center justify-between gap-4 border-b px-6">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  {isImmersiveWorkspace ? (
                    <button
                      type="button"
                      onClick={() => setWorkspaceSidebarCollapsed(false)}
                      className="workspace-sidebar-expand-button"
                      title="展开工作区侧栏"
                      aria-label="展开工作区侧栏"
                      data-testid="workspace-sidebar-expand"
                    >
                      <ChevronRight size={15} />
                      <span>展开侧栏</span>
                    </button>
                  ) : null}
                  <span className="workspace-mode-pill">{currentModeMeta.stagePill}</span>
                  {subject === 'wen' && currentWenTask ? (
                    <span className="workspace-mode-pill">{currentWenTask.label}</span>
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
              data-testid={isFixedClassroomViewport ? 'workspace-classroom-viewport' : undefined}
              className={`flex-1 ${
                isImmersiveWorkspace
                  ? 'workspace-classroom-viewport workspace-classroom-viewport-immersive workspace-classroom-viewport-page px-2 py-2 sm:px-3 sm:py-3'
                  : isFixedClassroomViewport
                    ? 'workspace-classroom-viewport workspace-classroom-viewport-page px-4 py-4 sm:px-5 sm:py-5'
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
                  {conversation.length && !shouldShowWorkspaceLanding ? (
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
                        {conversation.map((turn) => {
                          const outlineConfirmFlowActive =
                            latestTurn?.status === 'loading' &&
                            latestTurn.outlineActionType === 'confirm' &&
                            latestTurn.outlineSourceTurnId === turn.id

                          return (
                            <section
                              key={turn.id}
                              id={`turn-${turn.id}`}
                              className="note-turn-shell"
                            >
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
                                    outlineConfirmFlowActive={outlineConfirmFlowActive}
                                    onStepChange={store.setActiveStepIndex}
                                    onSegmentSelect={store.setActiveSegmentId}
                                    onItemUpdate={(itemId, updater) =>
                                      handleTurnItemUpdate(turn.id, itemId, updater)
                                    }
                                    onClassroomAction={undefined}
                                    onOutlineAction={(itemId, action, payload) =>
                                      void submitOutlineAction(turn.id, turn.response!, itemId, action, payload)
                                    }
                                  />
                                ) : null}
                              </article>
                            </section>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <section className="flex min-h-[68vh] flex-col items-center justify-center px-6 text-center">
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
                        {landingExamplesBlock}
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
                            onClassroomQuestion={submitClassroomQuestion}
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
                        {landingExamplesBlock}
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
