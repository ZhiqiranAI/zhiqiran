import type { NoteComponentType, StructuredResponse, Subject } from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import type { ThemeMode } from '../../components/theme-mode'

export type TeachingMode = 'classroom' | 'note' | 'video'

export type WorkspaceSettings = {
  theme: ThemeMode
  sendShortcut: 'enter' | 'mod+enter'
  sidebarDensity: 'comfortable' | 'compact'
  persistSessions: boolean
  preferredModeBySubject: Record<Subject, TeachingMode>
  preferredNoteComponentsBySubject: Record<Subject, NoteComponentType[]>
}

export type StoredConversationTurn = {
  id: string
  userText: string
  sourceText?: string
  response: StructuredResponse | null
  status: 'loading' | 'done' | 'error'
  error?: string
  createdAt: number
}

const SETTINGS_STORAGE_KEY = 'zhiqiran-workspace-settings'
const CONVERSATION_STORAGE_PREFIX = 'zhiqiran-workspace-conversation'

export const DEFAULT_WORKSPACE_SETTINGS: WorkspaceSettings = {
  theme: 'auto',
  sendShortcut: 'enter',
  sidebarDensity: 'comfortable',
  persistSessions: true,
  preferredModeBySubject: {
    shu: 'classroom',
    wen: 'classroom',
  },
  preferredNoteComponentsBySubject: {
    shu: ['teaching_assist'],
    wen: ['teaching_assist'],
  },
}

export type NoteComponentDefinition = {
  id: NoteComponentType
  label: string
  summary: string
  stage: 'stable' | 'math_only'
}

export const noteComponentDefinitions: Record<NoteComponentType, NoteComponentDefinition> = {
  single_choice_question: {
    id: 'single_choice_question',
    label: '单选自测',
    summary: '在讲解后补一题可作答的小测，快速确认是否真的理解关键点。',
    stage: 'stable',
  },
  formula_input_question: {
    id: 'formula_input_question',
    label: '公式作答',
    summary: '要求学生输入表达式或公式，适合代数恒等变形、方程整理等场景。',
    stage: 'math_only',
  },
  function_plotter: {
    id: 'function_plotter',
    label: '函数图板',
    summary: '把函数关系转成图像可视化，适合函数、导数、参数变化讲解。',
    stage: 'math_only',
  },
  geometry_lab: {
    id: 'geometry_lab',
    label: '几何实验',
    summary: '生成三角形、圆或多边形实验板，适合几何性质和构型理解。',
    stage: 'math_only',
  },
  teaching_assist: {
    id: 'teaching_assist',
    label: '教学提示',
    summary: '补充知识卡、步骤条和提示块，帮助学生边学边回看方法。',
    stage: 'stable',
  },
}

export function getRecommendedNoteComponents(subject: Subject): NoteComponentType[] {
  return [...DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject[subject]]
}

export function getAvailableNoteComponents(subject: Subject): NoteComponentType[] {
  return subject === 'wen'
    ? ['single_choice_question', 'teaching_assist']
    : [
        'single_choice_question',
        'teaching_assist',
        'formula_input_question',
        'function_plotter',
        'geometry_lab',
      ]
}

export type TeachingModeDefinition = {
  id: TeachingMode
  label: string
  shortLabel: string
  summary: string
  accent: string
  availability: 'ready' | 'preview'
  stagePill: string
}

export const teachingModeDefinitions: Record<TeachingMode, TeachingModeDefinition> = {
  classroom: {
    id: 'classroom',
    label: '课堂模式',
    shortLabel: '边学边练',
    summary: '围绕诊断、讲解、练习、评估和调整组织互动教学链路。',
    accent: '#9f4d21',
    availability: 'ready',
    stagePill: '互动课堂',
  },
  note: {
    id: 'note',
    label: '笔记模式',
    shortLabel: '整理沉淀',
    summary: '把当前多模态文本讲解整理成结构化、可收藏、可管理的学习笔记。',
    accent: '#1d5a67',
    availability: 'ready',
    stagePill: '结构化笔记',
  },
  video: {
    id: 'video',
    label: '视频模式',
    shortLabel: '过程演示',
    summary: '面向过程演示和片段答疑的动态教学壳层，当前先提供框架预览。',
    accent: '#314a7a',
    availability: 'preview',
    stagePill: '视频预览',
  },
}

export function loadWorkspaceSettings(): WorkspaceSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_WORKSPACE_SETTINGS
  }

  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) {
      return DEFAULT_WORKSPACE_SETTINGS
    }

    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>
    return {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...parsed,
      preferredModeBySubject: {
        ...DEFAULT_WORKSPACE_SETTINGS.preferredModeBySubject,
        ...(parsed.preferredModeBySubject ?? {}),
      },
      preferredNoteComponentsBySubject: {
        ...DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject,
        ...(parsed.preferredNoteComponentsBySubject ?? {}),
      },
    }
  } catch {
    return DEFAULT_WORKSPACE_SETTINGS
  }
}

export function saveWorkspaceSettings(settings: WorkspaceSettings) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
}

export function loadStoredConversation(subject: Subject): StoredConversationTurn[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const raw = window.localStorage.getItem(`${CONVERSATION_STORAGE_PREFIX}:${subject}`)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as StoredConversationTurn[]) : []
  } catch {
    return []
  }
}

export function saveStoredConversation(subject: Subject, turns: StoredConversationTurn[]) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(`${CONVERSATION_STORAGE_PREFIX}:${subject}`, JSON.stringify(turns))
}

export function clearStoredConversation(subject: Subject) {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.removeItem(`${CONVERSATION_STORAGE_PREFIX}:${subject}`)
}

export function getModePlaceholder(subject: Subject, mode: TeachingMode) {
  if (mode === 'note') {
    return subjectConfigs[subject].placeholder
  }

  if (mode === 'classroom') {
    return subject === 'shu'
      ? '输入一道题或一个知识点，我会按课堂节奏组织诊断、讲解、练习与反馈框架。'
      : '输入阅读题、作文题或语文任务，我会按课堂节奏组织讲解、练习与反馈框架。'
  }

  return subject === 'shu'
    ? '输入一个需要过程演示的数学知识点，先建立视频模式脚本和章节框架。'
    : '输入一个需要过程演示的语文/综合知识点，先建立视频模式脚本和章节框架。'
}
