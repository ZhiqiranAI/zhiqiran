import type { NoteComponentType, StructuredResponse, Subject, WenTaskType } from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import type { ThemeMode } from '../../components/theme-mode'
import { readBrowserStorage, removeBrowserStorage, writeBrowserStorage } from './browser-storage'
import { getWenTaskPlaceholder } from '../wen/wen-task-config'

export type TeachingMode = 'classroom' | 'note'
export type WorkspaceLandingView = 'workspace' | 'library' | 'modes'

export type WorkspaceSettings = {
  theme: ThemeMode
  sendShortcut: 'enter' | 'mod+enter'
  sidebarDensity: 'comfortable' | 'compact'
  persistSessions: boolean
  defaultViewBySubject: Record<Subject, WorkspaceLandingView>
  autoCollapseSidebarInClassroom: boolean
  autoEnableClassroomVoice: boolean
  showPageNavigator: boolean
  showWorkspaceInsights: boolean
  showQuickActions: boolean
  preferredModeBySubject: Record<Subject, TeachingMode>
  preferredNoteComponentsBySubject: Record<Subject, NoteComponentType[]>
}

export type StoredConversationTurn = {
  id: string
  userText: string
  sourceText?: string
  taskType?: WenTaskType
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
  defaultViewBySubject: {
    shu: 'workspace',
    wen: 'workspace',
  },
  autoCollapseSidebarInClassroom: true,
  autoEnableClassroomVoice: false,
  showPageNavigator: true,
  showWorkspaceInsights: true,
  showQuickActions: true,
  preferredModeBySubject: {
    shu: 'classroom',
    wen: 'classroom',
  },
  preferredNoteComponentsBySubject: {
    shu: [
      'single_choice_question',
      'multiple_choice_question',
      'numeric_input_question',
      'formula_input_question',
      'drag_order_question',
      'equation_building_question',
      'fraction_building_question',
      'number_line_question',
      'graph_plotting_question',
      'geometry_construction_question',
      'free_response_question',
      'stepwise_solution_question',
      'function_plotter',
      'parameter_slider_group',
      'geometry_lab',
      'teaching_assist',
    ],
    wen: [
      'single_choice_question',
      'multiple_choice_question',
      'drag_order_question',
      'free_response_question',
      'stepwise_solution_question',
      'teaching_assist',
    ],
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
  multiple_choice_question: {
    id: 'multiple_choice_question',
    label: '多选辨析',
    summary: '适合检查多个条件是否同时成立，避免学生只记住一个表层结论。',
    stage: 'stable',
  },
  numeric_input_question: {
    id: 'numeric_input_question',
    label: '数字填空',
    summary: '适合检验计算结果、关键数值关系和中间量是否真正算对。',
    stage: 'math_only',
  },
  formula_input_question: {
    id: 'formula_input_question',
    label: '公式作答',
    summary: '要求学生输入表达式或公式，适合代数恒等变形、方程整理等场景。',
    stage: 'math_only',
  },
  drag_order_question: {
    id: 'drag_order_question',
    label: '步骤排序',
    summary: '把步骤顺序打乱后让学生重新排列，适合流程型题目和方法复盘。',
    stage: 'stable',
  },
  equation_building_question: {
    id: 'equation_building_question',
    label: '方程拼装',
    summary: '把数字、符号和结构块拼成完整方程，适合训练方程结构理解。',
    stage: 'math_only',
  },
  fraction_building_question: {
    id: 'fraction_building_question',
    label: '分数拼装',
    summary: '用分子分母素材拼出目标分数，适合分数意义、约分和等值分数理解。',
    stage: 'math_only',
  },
  number_line_question: {
    id: 'number_line_question',
    label: '数轴作答',
    summary: '适合区间、不等式、点的位置关系和范围理解。',
    stage: 'math_only',
  },
  graph_plotting_question: {
    id: 'graph_plotting_question',
    label: '图像作答',
    summary: '适合把点、线、图形或函数关系直接画出来验证理解。',
    stage: 'math_only',
  },
  geometry_construction_question: {
    id: 'geometry_construction_question',
    label: '几何作图',
    summary: '要求学生按目标完成几何构造，适合尺规作图和构型关系训练。',
    stage: 'math_only',
  },
  free_response_question: {
    id: 'free_response_question',
    label: '简答追问',
    summary: '适合让学生用一句到几句话解释理由、方法或文本依据。',
    stage: 'stable',
  },
  stepwise_solution_question: {
    id: 'stepwise_solution_question',
    label: '分步作答',
    summary: '把完整解题过程拆成多步，适合检查思路是否连贯。',
    stage: 'stable',
  },
  function_plotter: {
    id: 'function_plotter',
    label: '函数图板',
    summary: '把函数关系转成图像可视化，适合函数、导数、参数变化讲解。',
    stage: 'math_only',
  },
  parameter_slider_group: {
    id: 'parameter_slider_group',
    label: '参数滑块',
    summary: '通过滑块调节参数，帮助观察表达式或图像如何连续变化。',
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
    ? [
        'single_choice_question',
        'multiple_choice_question',
        'drag_order_question',
        'free_response_question',
        'stepwise_solution_question',
        'teaching_assist',
      ]
    : [
        'single_choice_question',
        'multiple_choice_question',
        'numeric_input_question',
        'teaching_assist',
        'formula_input_question',
        'drag_order_question',
        'equation_building_question',
        'fraction_building_question',
        'number_line_question',
        'graph_plotting_question',
        'geometry_construction_question',
        'free_response_question',
        'stepwise_solution_question',
        'function_plotter',
        'parameter_slider_group',
        'geometry_lab',
      ]
}

export type TeachingModeDefinition = {
  id: TeachingMode
  label: string
  shortLabel: string
  summary: string
  accent: string
  stagePill: string
}

export const teachingModeDefinitions: Record<TeachingMode, TeachingModeDefinition> = {
  classroom: {
    id: 'classroom',
    label: '课堂模式',
    shortLabel: '边学边练',
    summary: '围绕诊断、讲解、练习、评估和调整组织互动教学链路。',
    accent: '#9f4d21',
    stagePill: '互动课堂',
  },
  note: {
    id: 'note',
    label: '笔记模式',
    shortLabel: '整理沉淀',
    summary: '把当前多模态文本讲解整理成结构化、可收藏、可管理的学习笔记。',
    accent: '#1d5a67',
    stagePill: '结构化笔记',
  },
}

export function loadWorkspaceSettings(): WorkspaceSettings {
  if (typeof window === 'undefined') {
    return DEFAULT_WORKSPACE_SETTINGS
  }

  try {
    const raw = readBrowserStorage(SETTINGS_STORAGE_KEY)
    if (!raw) {
      return DEFAULT_WORKSPACE_SETTINGS
    }

    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>
    return {
      ...DEFAULT_WORKSPACE_SETTINGS,
      ...parsed,
      defaultViewBySubject: {
        ...DEFAULT_WORKSPACE_SETTINGS.defaultViewBySubject,
        ...(parsed.defaultViewBySubject ?? {}),
      },
      preferredModeBySubject: normalizeStoredPreferredModes(parsed.preferredModeBySubject),
      preferredNoteComponentsBySubject: {
        ...DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject,
        ...normalizeStoredPreferredComponents(parsed.preferredNoteComponentsBySubject),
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

  writeBrowserStorage(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
}

export function loadStoredConversation(subject: Subject): StoredConversationTurn[] {
  if (typeof window === 'undefined') {
    return []
  }

  try {
    const raw = readBrowserStorage(`${CONVERSATION_STORAGE_PREFIX}:${subject}`)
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

  writeBrowserStorage(`${CONVERSATION_STORAGE_PREFIX}:${subject}`, JSON.stringify(turns))
}

export function clearStoredConversation(subject: Subject) {
  if (typeof window === 'undefined') {
    return
  }

  removeBrowserStorage(`${CONVERSATION_STORAGE_PREFIX}:${subject}`)
}

export function getModePlaceholder(
  subject: Subject,
  mode: TeachingMode,
  taskType?: WenTaskType | string,
) {
  if (subject === 'wen') {
    return getWenTaskPlaceholder(taskType, mode)
  }

  if (mode === 'note') {
    return subjectConfigs[subject].placeholder
  }

  if (mode === 'classroom') {
    return subject === 'shu'
      ? '输入一道题或一个知识点，我会按课堂节奏组织诊断、讲解、练习与反馈框架。'
      : '输入阅读题、作文题或语文任务，我会按课堂节奏组织讲解、练习与反馈框架。'
  }

  return subjectConfigs[subject].placeholder
}

function normalizeStoredPreferredModes(
  stored?: Partial<Record<Subject, TeachingMode | string>>,
): Record<Subject, TeachingMode> {
  return {
    shu: stored?.shu === 'note' || stored?.shu === 'classroom'
      ? stored.shu
      : DEFAULT_WORKSPACE_SETTINGS.preferredModeBySubject.shu,
    wen: stored?.wen === 'note' || stored?.wen === 'classroom'
      ? stored.wen
      : DEFAULT_WORKSPACE_SETTINGS.preferredModeBySubject.wen,
  }
}

function normalizeStoredPreferredComponents(
  stored?: Partial<Record<Subject, NoteComponentType[]>>,
): Partial<Record<Subject, NoteComponentType[]>> {
  if (!stored) {
    return {}
  }

  return {
    shu: shouldUpgradeLegacyComponentSelection(stored.shu)
      ? DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject.shu
      : stored.shu,
    wen: shouldUpgradeLegacyComponentSelection(stored.wen)
      ? DEFAULT_WORKSPACE_SETTINGS.preferredNoteComponentsBySubject.wen
      : stored.wen,
  }
}

function shouldUpgradeLegacyComponentSelection(value: unknown): value is NoteComponentType[] {
  return Array.isArray(value) && value.length === 1 && value[0] === 'teaching_assist'
}
