import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpenText,
  ChevronDown,
  Clapperboard,
  Clock3,
  FolderOpen,
  FolderTree,
  GraduationCap,
  LoaderCircle,
  Map,
  MessagesSquare,
  MoreHorizontal,
  NotebookTabs,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  WandSparkles,
} from 'lucide-react'
import type {
  AskStreamRequest,
  ContentItem,
  ClassroomSessionContentItem,
  FollowupRequest,
  GeoGebraContentItem,
  NoteComponentType,
  OutlineContentItem,
  StructuredResponse,
  Subject,
} from '@zhiqiran/mvp-protocol'
import { isClassroomSessionItem, isGeoGebraItem, isOutlineItem } from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import { applyThemeMode } from '../../components/theme-mode'
import { Composer } from './Composer'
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
import { NoteComponentSelector } from './NoteComponentSelector'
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
  type WorkspaceSettings,
} from './workspace-preferences'
import { WorkspaceSettingsDrawer } from './WorkspaceSettingsDrawer'
import { useShuWorkspaceStore, useWenWorkspaceStore } from './workspace-store'

const DEBUG_SERVER_URL = 'http://127.0.0.1:7779/event'
const DEBUG_SESSION_ID = 'ai-ask-ui-hang'
let canReportDebugEvent = true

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
  response: StructuredResponse | null
  status: 'loading' | 'done' | 'error'
  error?: string
  createdAt: number
}

type WorkspaceView = 'workspace' | 'library' | 'modes'

function isDebugEnabled() {
  return typeof window !== 'undefined' && window.location.search.includes('__debug_runtime=1')
}

function reportDebugEvent(payload: {
  hypothesisId: string
  location: string
  msg: string
  data?: Record<string, unknown>
}) {
  if (!isDebugEnabled() || !canReportDebugEvent) {
    return
  }

  fetch(DEBUG_SERVER_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId: DEBUG_SESSION_ID,
      runId: 'pre-fix',
      ts: Date.now(),
      ...payload,
    }),
  }).catch(() => {
    canReportDebugEvent = false
  })
}

function hasItemChanged(current: ContentItem, next: ContentItem) {
  if (current === next) {
    return false
  }

  return JSON.stringify(current) !== JSON.stringify(next)
}

export function WorkspacePage({ subject }: { subject: Subject }) {
  const config = subjectConfigs[subject]
  const store = subject === 'shu' ? useShuWorkspaceStore() : useWenWorkspaceStore()
  const taskType = subject === 'wen' ? 'modern_reading' : undefined
  const setStoreResponse = store.setResponse
  const [followup, setFollowup] = useState('')
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('workspace')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [classroomVoiceEnabled, setClassroomVoiceEnabled] = useState(true)
  const [classroomFullscreen, setClassroomFullscreen] = useState(false)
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

  useEffect(() => {
    reportDebugEvent({
      hypothesisId: 'H4',
      location: 'WorkspacePage.tsx:mounted',
      msg: '[DEBUG] workspace page mounted',
      data: { subject },
    })

    return () => {
      reportDebugEvent({
        hypothesisId: 'H4',
        location: 'WorkspacePage.tsx:unmounted',
        msg: '[DEBUG] workspace page unmounted',
        data: { subject },
      })
    }
  }, [subject])

  useEffect(() => {
    setSettings(loadWorkspaceSettings())
    setKnowledgeBase(loadStoredKnowledgeBase())
    setStorageHydrated(true)
  }, [])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    const storedConversation = normalizeStoredConversation(
      loadStoredConversation(subject) as ConversationTurn[],
    )
    setConversation(storedConversation)
    setWorkspaceView('workspace')
    setFollowup('')
    const latestTurn = [...storedConversation]
      .reverse()
      .find((turn) => turn.status === 'done' && turn.response)
    setStoreResponse(latestTurn?.response ?? null)
  }, [setStoreResponse, storageHydrated, subject])

  useEffect(() => {
    setActiveMode(settings.preferredModeBySubject[subject] ?? 'note')
    setSelectedNoteComponents(
      sanitizeSelectedComponents(subject, settings.preferredNoteComponentsBySubject[subject]),
    )
  }, [settings.preferredModeBySubject, settings.preferredNoteComponentsBySubject, subject])

  useEffect(() => {
    if (!storageHydrated) {
      return
    }

    saveWorkspaceSettings(settings)
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('theme', settings.theme)
    }
    applyThemeMode(settings.theme)
  }, [settings, storageHydrated])

  useEffect(() => {
    if (!storageHydrated) {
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

    saveStoredKnowledgeBase(knowledgeBase)
  }, [knowledgeBase, storageHydrated])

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
  const isFixedClassroomViewport = workspaceView === 'workspace' && activeMode === 'classroom'
  const handledClassroomInteractionsRef = useRef<Set<string>>(new Set())
  const classroomFullscreenRef = useRef<HTMLDivElement | null>(null)
  const noteTurnCount = useMemo(
    () => conversation.filter((turn) => turn.status === 'done' || turn.status === 'loading').length,
    [conversation],
  )
  const currentModeMeta = teachingModeDefinitions[activeMode]
  const compactSidebar = settings.sidebarDensity === 'compact'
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
        subtitle: '讲解 - 提问 - 练习 - 评估 - 调整',
        points: [
          '默认主教学入口，强调边学边练边调整。',
          '会按诊断、讲解、练习、评估与调整组织真实课堂链路。',
          '课堂中优先调用自研题目、图板和教学提示组件，不再依赖 GeoGebra。',
        ],
      },
      {
        id: 'note' as const,
        icon: <NotebookTabs size={18} />,
        title: '笔记模式',
        subtitle: '结构化沉淀、富媒体讲解、可收藏管理',
        points: [
          '当前多模态文本对话链路已映射为笔记模式。',
          '支持从回答中沉淀到笔记库，按文件夹与标签管理。',
          '作为当前 MVP 的主可用功能继续承载实际生成能力。',
        ],
      },
      {
        id: 'video' as const,
        icon: <Clapperboard size={18} />,
        title: '视频模式',
        subtitle: '过程演示、片段答疑、资源复用',
        points: [
          '当前先建立播放器式信息架构与章节骨架。',
          '后续可接入动画脚本、关键帧和片段问答。',
          '现阶段不接真实视频渲染，只保留框架与入口。',
        ],
      },
    ],
    [],
  )

  function mergeAskPayload(payload: AskStreamRequest): AskStreamRequest {
    return {
      ...payload,
      taskType: payload.taskType ?? (subject === 'wen' ? taskType : undefined),
      options: {
        teachingMode: activeMode,
        preferredComponents: activeMode === 'note' ? selectedNoteComponents : undefined,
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
    if (activeMode === 'video') {
      return
    }

    const mergedPayload = mergeAskPayload(payload)
    const turnId = crypto.randomUUID()
    reportDebugEvent({
      hypothesisId: 'H2',
      location: 'WorkspacePage.tsx:submitAsk',
      msg: '[DEBUG] submitAsk start',
      data: {
        subject,
        turnId,
        conversationLength: conversation.length,
      },
    })

    setConversation((current) => [
      ...current,
      {
        id: turnId,
        userText: mergedPayload.question,
        sourceText: mergedPayload.sourceText,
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
        onEvent: (event) => {
          if (event.event === 'item.delta') {
            store.pushStreamLog(event.data.chunk)
          }
        },
      })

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
      store.setLoading(false)
    }
  }

  async function submitStructuredFollowup(promptText: string, payload: FollowupRequest) {
    const turnId = crypto.randomUUID()
    setConversation((current) => [
      ...current,
      {
        id: turnId,
        userText: activeMode === 'classroom' ? getClassroomPromptLabel(promptText) : promptText,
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
          teachingMode: activeMode,
          preferredComponents: activeMode === 'note' ? selectedNoteComponents : undefined,
        } satisfies FollowupRequest,
        onEvent: (event) => {
          if (event.event === 'item.delta') {
            store.pushStreamLog(event.data.chunk)
          }
        },
      })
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
      store.setLoading(false)
    }
  }

  async function submitFollowup(instruction: string) {
    if (!store.response) {
      return
    }

    if (draftOutline) {
      await submitStructuredFollowup(instruction, {
        responseId: store.response.responseId,
        instruction: instruction || '请根据我的意见重生成大纲',
        mode: 'outline_regenerate',
        outlineAction: {
          outlineItemId: draftOutline.id,
          editedOutline: serializeOutline(draftOutline),
          feedback: instruction,
        },
        context: {
          subject,
          items: store.response.items,
        },
      })
      return
    }

    await submitStructuredFollowup(instruction, {
      responseId: store.response.responseId,
      instruction,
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

      const instruction = buildClassroomAutoInstruction(event)
      if (!instruction) {
        return
      }

      setFollowup(instruction)
      void submitFollowup(instruction)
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
    reportDebugEvent({
      hypothesisId: 'H4',
      location: 'WorkspacePage.tsx:reset',
      msg: '[DEBUG] resetConversation invoked',
      data: {
        subject,
        conversationLength: conversation.length,
      },
    })
    setConversation([])
    setFollowup('')
    handledClassroomInteractionsRef.current.clear()
    store.reset()
    clearStoredConversation(subject)
  }

  function deleteConversationTurn(turnId: string) {
    const nextConversation = conversation.filter((turn) => turn.id !== turnId)
    setConversation(nextConversation)
    setFollowup('')
    const latestDoneTurn = [...nextConversation].reverse().find((turn) => turn.status === 'done' && turn.response)
    setStoreResponse(latestDoneTurn?.response ?? null)
    if (!nextConversation.length) {
      handledClassroomInteractionsRef.current.clear()
      store.reset()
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

    await element.requestFullscreen().catch(() => undefined)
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

  return (
    <>
      <main className="workspace-app-shell min-h-screen p-2.5 text-[var(--text-primary)]">
        <div className="workspace-app-frame flex h-[calc(100vh-1.25rem)] w-full overflow-hidden rounded-[28px] border">
          <aside
            className={[
              'workspace-sidebar hidden h-full w-[296px] shrink-0 lg:flex lg:flex-col',
              compactSidebar ? 'workspace-sidebar-compact' : '',
            ].join(' ')}
          >
            <div className="flex items-center justify-between px-3 pb-3 pt-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--surface-primary)] text-[var(--text-primary)] shadow-[var(--shadow-soft)]">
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
              <div className="workspace-surface-panel mb-3 rounded-[18px] p-1">
                <div className="grid grid-cols-2 gap-1">
                  <Link
                    to="/workspace/shu"
                    className={`rounded-[14px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
                      subject === 'shu'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其数
                  </Link>
                  <Link
                    to="/workspace/wen"
                    className={`rounded-[14px] px-3 py-2 text-center text-sm font-medium no-underline transition ${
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
                className="workspace-secondary-button mt-3 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium"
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
                onClick={() => setWorkspaceView('workspace')}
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
              <SidebarAction icon={<Search size={15} />} label="搜索课堂" />
              <SidebarAction icon={<FolderOpen size={15} />} label="项目" />
              <SidebarAction icon={<Clock3 size={15} />} label="已安排" />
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

            <div className="mt-5 px-4">
              <p className="text-xs font-semibold tracking-[0.12em] text-[var(--text-tertiary)]">
                最近会话
              </p>
            </div>

            <div className="mt-2 flex-1 space-y-1 overflow-y-auto px-2 pb-3">
              {recentLogs.length ? (
                recentLogs.map((turn, index) => (
                  <div key={turn.id} className="group flex items-start gap-2 rounded-xl px-2 py-1 transition hover:bg-[var(--surface-secondary)]">
                    <button
                      type="button"
                      onClick={() =>
                        document
                          .getElementById(`turn-${turn.id}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                      }
                      className="block min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left"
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
                <div className="px-3 py-4 text-sm leading-7 text-[var(--text-secondary)]">
                  还没有聊天记录。开始一次提问后，这里会保留最近 10 条日志。
                </div>
              )}
            </div>

            <div className="border-t border-[var(--line-soft)] px-4 py-3">
              <div className="rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-3 py-3">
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

          <section className="workspace-main-panel flex min-w-0 flex-1 flex-col">
            <div className="workspace-main-topbar flex min-h-16 items-center justify-between gap-4 border-b px-6">
              <div className="flex min-w-0 items-center gap-3">
                <div className="inline-flex items-center gap-1 rounded-full border border-[var(--line-soft)] bg-[var(--surface-primary)] p-1">
                  <Link
                    to="/workspace/shu"
                    className={`rounded-full px-3 py-1.5 text-sm font-medium no-underline transition ${
                      subject === 'shu'
                        ? 'app-segment-active'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-secondary)]'
                    }`}
                  >
                    知其数
                  </Link>
                  <Link
                    to="/workspace/wen"
                    className={`rounded-full px-3 py-1.5 text-sm font-medium no-underline transition ${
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
                    <span>{config.name}</span>
                    <ChevronDown size={14} className="text-[var(--text-tertiary)]" />
                    <span className="workspace-mode-pill">{currentModeMeta.stagePill}</span>
                  </div>
                  <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                    {config.slogan} · {currentModeMeta.summary}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[var(--text-secondary)]">
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="workspace-secondary-button inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm"
                >
                  <Settings2 size={14} />
                  设置
                </button>
              </div>
            </div>

            <div
              className={`flex-1 px-4 py-6 sm:px-8 ${
                isFixedClassroomViewport ? 'workspace-classroom-viewport overflow-hidden' : 'overflow-y-auto'
              }`}
            >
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
                    <p className="workspace-kicker">三种核心教学方式</p>
                    <h1 className="workspace-title mt-3">
                      把工作台先搭成课堂、笔记、视频三种模式的统一壳层
                    </h1>
                    <p className="workspace-description mt-4 max-w-4xl">
                      当前多模态文本对话能力已分别落在“课堂模式”和“笔记模式”。课堂模式负责互动教学闭环，笔记模式负责结构化沉淀，视频模式暂时保留框架预览。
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
                                  : '这里保留最小操作面板，让正文区尽量大，适合持续阅读与整理。'}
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
                          </div>

                          <div className="mt-4">
                            <NoteComponentSelector
                              subject={subject}
                              selectedComponents={selectedNoteComponents}
                              onToggle={toggleNoteComponent}
                              onSelectAll={selectAllNoteComponents}
                              onResetRecommended={resetRecommendedNoteComponents}
                              variant="compact"
                            />
                          </div>

                          <div className="mt-4 rounded-[22px] border border-[var(--line-soft)] bg-[var(--surface-primary)] px-4 py-4">
                            <p className="text-sm font-semibold text-[var(--text-primary)]">继续补充</p>
                            <p className="mt-1 text-sm leading-7 text-[var(--text-secondary)]">
                              {draftOutline
                                ? '例如指出哪一节需要更细、是否需要图示、是否要补验证环节。'
                                : '例如要求换一种讲法、压缩成答题点，或补一张真正有用的图。'}
                            </p>
                            <div className="mt-3 flex items-center gap-3 rounded-[20px] border border-[var(--line-soft)] bg-[var(--surface-secondary)] px-4 py-3">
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
                                className="app-primary-button inline-flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-50"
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
                                  onClick={() => {
                                    setFollowup(action)
                                    void submitFollowup(action)
                                  }}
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
                        <NoteComponentSelector
                          subject={subject}
                          selectedComponents={selectedNoteComponents}
                          onToggle={toggleNoteComponent}
                          onSelectAll={selectAllNoteComponents}
                          onResetRecommended={resetRecommendedNoteComponents}
                        />

                        <div className="mt-4">
                          <Composer
                            composerId="main-composer"
                            placeholder={getModePlaceholder(subject, activeMode)}
                            loading={store.loading}
                            sendShortcut={settings.sendShortcut}
                            title="笔记模式"
                            description="第一轮只先给你一份可确认的大纲。确认后，再按需要补正文、图示和少量增强组件。"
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
                  className={`mx-auto flex w-full max-w-[1480px] flex-col gap-4 ${
                    isFixedClassroomViewport ? 'h-full' : ''
                  }`}
                >
                  {conversation.length ? (
                    <div className="flex min-h-0 flex-1 flex-col gap-3">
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
                        <div ref={classroomFullscreenRef} className="classroom-fullscreen-shell min-h-0 flex-1">
                          <ClassroomStage
                            response={latestRenderableClassroomTurn.response}
                            subject={subject}
                            busy={store.loading}
                            voiceEnabled={classroomVoiceEnabled}
                            canSave={Boolean(latestCompletedTurn?.response)}
                            quickActions={getClassroomQuickActions(
                              subject,
                              findLatestClassroomSession(latestRenderableClassroomTurn.response),
                            )}
                            isFullscreen={classroomFullscreen}
                            onVoiceToggle={() => setClassroomVoiceEnabled((current) => !current)}
                            onFollowupSubmit={(instruction) => {
                              const nextInstruction = instruction.trim()
                              if (!nextInstruction) {
                                return
                              }
                              setFollowup(nextInstruction)
                              void submitFollowup(nextInstruction)
                            }}
                            onToggleFullscreen={() => void toggleClassroomFullscreen()}
                            onSaveNotebook={saveLatestResponseToNotebook}
                            onClassroomAction={(instruction) => void submitFollowup(instruction)}
                            onClassroomInteraction={handleClassroomInteraction}
                          />
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <section className="flex min-h-[68vh] flex-col items-center justify-center px-6 text-center">
                      <div className="workspace-empty-badge">课堂模式</div>
                      <h1 className="text-[2rem] font-semibold tracking-tight text-[var(--text-primary)]">
                        想先上哪一节互动课堂？
                      </h1>
                      <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
                        {subject === 'shu'
                          ? '输入你要学习的知识点后，系统会按课堂逻辑自动组织讲解、提问、练习和评估，但进入前界面先保持和笔记模式一样简洁。'
                          : '输入你要学习的主题后，系统会按课堂逻辑自动组织讲解、提问、练习和评估，但进入前界面先保持和笔记模式一样简洁。'}
                      </p>

                      <div className="mt-6 w-full max-w-[760px] text-left">
                        {inlineModeSwitcher}
                        <div className="mt-4">
                          <Composer
                            composerId="main-composer"
                            placeholder={getModePlaceholder(subject, activeMode)}
                            loading={store.loading}
                            sendShortcut={settings.sendShortcut}
                            title="课堂模式"
                            description="先在这里选择模式，再输入你想学的内容；进入后仍然按课堂模式原有逻辑推进。"
                            submitLabel="进入课堂"
                            onSubmit={submitAsk}
                          />
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              ) : null}

              {workspaceView === 'workspace' && activeMode === 'video' ? (
                <div className="mx-auto grid w-full max-w-[1120px] gap-6">
                  {inlineModeSwitcher}
                  <section className="workspace-surface-panel workspace-mode-preview rounded-[30px] p-7">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="workspace-kicker">{currentModeMeta.label}</p>
                        <h1 className="workspace-title mt-3">
                          先把视频演示区、章节目录与片段问答入口搭好
                        </h1>
                        <p className="workspace-description mt-4 max-w-3xl">
                          视频模式会承接过程演示与片段答疑。当前先完成播放器式骨架、章节目录、片段说明与资源沉淀入口，真实视频渲染后续补。
                        </p>
                      </div>
                      <button
                        type="button"
                        className="app-primary-button inline-flex rounded-full px-5 py-3 text-sm font-semibold"
                        onClick={() => updateActiveMode('note')}
                      >
                        先回到笔记模式开始使用
                      </button>
                    </div>
                  </section>

                  <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
                    <article className="workspace-surface-panel rounded-[30px] p-6">
                      <div className="flex items-center gap-3">
                        <div className="workspace-stage-icon">
                          <Clapperboard size={18} />
                        </div>
                        <div>
                          <p className="workspace-kicker">视频主画布</p>
                          <h2 className="mt-1 text-xl font-semibold text-[var(--text-primary)]">
                            播放器、关键帧与片段问答会放在这里
                          </h2>
                        </div>
                      </div>
                      <div className="mt-5 grid gap-3">
                        {[
                          '章节 1 · 内容概览',
                          '章节 2 · 脚本分镜',
                          '章节 3 · 关键帧说明',
                          '章节 4 · 片段问答与资源沉淀',
                        ].map((label, index) => (
                          <div
                            key={label}
                            className="workspace-preview-lane"
                            style={{ animationDelay: `${index * 70}ms` }}
                          >
                            {label}
                          </div>
                        ))}
                      </div>
                    </article>

                    <article className="workspace-surface-panel rounded-[30px] p-6">
                      <p className="workspace-kicker">后续接入点</p>
                      <div className="mt-4 space-y-3">
                        {[
                          '片段目录：承接视频章节与跳转',
                          '脚本区：承接教学脚本与镜头安排',
                          '沉淀区：承接可复用资源与视频 FAQ',
                        ].map((item) => (
                          <div key={item} className="workspace-preview-note">
                            {item}
                          </div>
                        ))}
                      </div>
                    </article>
                  </section>
                </div>
              ) : null}
            </div>

          </section>
        </div>
      </main>

      <WorkspaceSettingsDrawer
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onChange={setSettings}
        onClearConversation={resetConversation}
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

function findLatestClassroomSession(response: StructuredResponse | null) {
  if (!response) {
    return null
  }

  return (
    response.items.find(
      (item): item is ClassroomSessionContentItem => isClassroomSessionItem(item),
    ) ?? null
  )
}

function getClassroomQuickActions(
  subject: Subject,
  session: ClassroomSessionContentItem | null,
): string[] {
  const currentStage =
    session?.stages.find((stage) => stage.id === session.currentStageId) ??
    (typeof session?.currentStageIndex === 'number' ? session.stages[session.currentStageIndex - 1] : undefined)

  if (currentStage?.actions?.length) {
    return currentStage.actions.map((action) => action.instruction)
  }

  if (session?.suggestedActions.length) {
    return session.suggestedActions.map((action) => action.instruction)
  }

  return subject === 'shu'
    ? ['先帮我做课堂诊断', '继续讲解这一步', '给我一道练习题', '开始评估我的掌握情况']
    : ['先帮我判断薄弱点', '继续讲解文本依据', '给我一道小测', '开始评估我的掌握情况']
}

function getClassroomPromptLabel(promptText: string) {
  const text = promptText.trim()
  if (!text) {
    return '继续课堂'
  }

  const incorrectMatch = text.match(/课堂里学生刚刚在「(.+?)」这一步答错了/)
  if (incorrectMatch) {
    return `回到「${incorrectMatch[1]}」重讲`
  }

  const correctMatch = text.match(/课堂里学生刚刚在「(.+?)」这一步答对了/)
  if (correctMatch) {
    return `完成「${correctMatch[1]}」，进入下一步`
  }

  if (text.includes('学生已经主动操作了当前函数图板')) {
    return '根据图板观察继续讲解'
  }

  if (text.includes('学生刚刚主动回放或固定了教学提示')) {
    return '围绕当前步骤继续讲解'
  }

  return text.length > 28 ? `${text.slice(0, 28)}...` : text
}

function buildClassroomAutoInstruction(event: ClassroomInteractionEvent) {
  if (event.kind === 'single_choice_question' || event.kind === 'formula_input_question') {
    if (event.outcome === 'incorrect') {
      return `课堂里学生刚刚在「${event.itemTitle}」这一步答错了。请不要把整节课重新摊开，也不要直接只给答案。请由你自行决定下一阶段：如果需要回到前置知识，就先生成一个 review_choice 阶段，明确询问学生是否要回顾前置知识，并给出“是/否”两个课堂动作；如果不需要回到前置知识，就把当前这一步重新讲清楚，再给一道更小一步的检查题。反馈：${event.feedback ?? '本题作答存在偏差。'}`
    }

    if (event.outcome === 'correct') {
      return `课堂里学生刚刚在「${event.itemTitle}」这一步答对了。请简短肯定，并由你自行推进到下一个课堂阶段；新阶段要隐藏当前阶段主体内容，只保留必要的阶段进度信息，再展示下一步讲解或稍微进阶一点的新练习。`
    }
  }

  if (event.kind === 'function_plotter' && event.outcome === 'progress') {
    return `学生已经主动操作了当前函数图板。请基于他刚才的观察动作，用一句教师讲解指出应重点观察的图像关系，并继续推动课堂。`
  }

  if (event.kind === 'teaching_assist' && event.outcome === 'progress') {
    return `学生刚刚主动回放或固定了教学提示，说明他还在关注当前步骤。请继续围绕这一步补一句更清楚的教师讲解，并维持当前课堂节奏。`
  }

  return ''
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
