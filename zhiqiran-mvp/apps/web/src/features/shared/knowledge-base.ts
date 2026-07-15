import type { StructuredResponse, Subject } from '@zhiqiran/mvp-protocol'
import { subjectConfigs } from '@zhiqiran/mvp-subject-config'
import { readBrowserStorage, writeBrowserStorage } from './browser-storage'

export type KnowledgeFolder = {
  id: string
  name: string
  parentId: string | null
  createdAt: number
  updatedAt: number
}

export type KnowledgeNote = {
  id: string
  folderId: string | null
  title: string
  summary: string
  content: string
  tags: string[]
  categoryPath: string[]
  subject: Subject
  mode: 'note' | 'classroom' | 'video'
  sourceResponseId?: string | null
  createdAt: number
  updatedAt: number
}

export type KnowledgeBaseData = {
  folders: KnowledgeFolder[]
  notes: KnowledgeNote[]
}

const KNOWLEDGE_STORAGE_KEY = 'zhiqiran-notebook-library'

export function createKnowledgeId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`
}

export function sanitizeKnowledgeData(rawData: unknown): KnowledgeBaseData {
  const source =
    typeof rawData === 'object' && rawData !== null
      ? (rawData as Partial<KnowledgeBaseData>)
      : {}

  return {
    folders: Array.isArray(source.folders)
      ? source.folders
          .filter(
            (folder): folder is KnowledgeFolder =>
              typeof folder === 'object' &&
              folder !== null &&
              typeof (folder as KnowledgeFolder).id === 'string',
          )
          .map((folder) => ({
            id: folder.id,
            name: typeof folder.name === 'string' ? folder.name : '未命名文件夹',
            parentId: typeof folder.parentId === 'string' ? folder.parentId : null,
            createdAt: typeof folder.createdAt === 'number' ? folder.createdAt : Date.now(),
            updatedAt: typeof folder.updatedAt === 'number' ? folder.updatedAt : Date.now(),
          }))
      : [],
    notes: Array.isArray(source.notes)
      ? source.notes
          .filter(
            (note): note is KnowledgeNote =>
              typeof note === 'object' &&
              note !== null &&
              typeof (note as KnowledgeNote).id === 'string',
          )
          .map((note) => ({
            id: note.id,
            folderId: typeof note.folderId === 'string' ? note.folderId : null,
            title: typeof note.title === 'string' ? note.title : '未命名笔记',
            summary: typeof note.summary === 'string' ? note.summary : '',
            content: typeof note.content === 'string' ? note.content : '',
            tags: Array.isArray(note.tags)
              ? note.tags.filter((item): item is string => typeof item === 'string')
              : [],
            categoryPath: Array.isArray(note.categoryPath)
              ? note.categoryPath.filter((item): item is string => typeof item === 'string')
              : [],
            subject: note.subject === 'wen' ? 'wen' : 'shu',
            mode:
              note.mode === 'classroom' || note.mode === 'video' || note.mode === 'note'
                ? note.mode
                : 'note',
            sourceResponseId:
              typeof note.sourceResponseId === 'string' ? note.sourceResponseId : null,
            createdAt: typeof note.createdAt === 'number' ? note.createdAt : Date.now(),
            updatedAt: typeof note.updatedAt === 'number' ? note.updatedAt : Date.now(),
          }))
      : [],
  }
}

export function loadStoredKnowledgeBase(): KnowledgeBaseData {
  if (typeof window === 'undefined') {
    return { folders: [], notes: [] }
  }

  try {
    const raw = readBrowserStorage(KNOWLEDGE_STORAGE_KEY)
    return raw ? sanitizeKnowledgeData(JSON.parse(raw)) : { folders: [], notes: [] }
  } catch {
    return { folders: [], notes: [] }
  }
}

export function saveStoredKnowledgeBase(data: KnowledgeBaseData) {
  if (typeof window === 'undefined') {
    return
  }

  writeBrowserStorage(KNOWLEDGE_STORAGE_KEY, JSON.stringify(data))
}

export function responseToKnowledgeNote(
  response: StructuredResponse,
  subject: Subject,
  mode: 'note' | 'classroom' | 'video',
): Omit<KnowledgeNote, 'id' | 'createdAt' | 'updatedAt'> {
  const placement = inferKnowledgePlacement(response, subject)
  const content = response.items
    .map((item) => {
      switch (item.kind) {
        case 'text':
          return `## ${item.title ?? item.role}\n\n${item.content}`
        case 'steps':
          return `## ${item.title}\n\n${item.steps
            .map((step, index) => `${index + 1}. ${step.title}\n${step.content}`)
            .join('\n\n')}`
        case 'geogebra':
          return `## ${item.title}\n\n${item.caption ?? ''}\n\n\`\`\`geogebra\n${item.script}\n\`\`\``
        case 'single_choice_question':
          return `## ${item.title}\n\n${item.prompt ?? ''}\n\n${item.definition.question}\n\n${item.definition.options
            .map((option) => `- ${option.label}. ${option.text}`)
            .join('\n')}\n\n答案：${item.definition.correctOptionId}\n${item.definition.feedback ?? ''}`
        case 'formula_input_question':
          return `## ${item.title}\n\n${item.prompt ?? ''}\n\n${item.definition.stem}\n\n目标表达式：${item.definition.expectedExpression}\n等价规则：${item.definition.equivalenceRules.join('、')}`
        case 'function_plotter':
          return `## ${item.title}\n\n${item.prompt ?? ''}\n\n${item.config.functions
            .map((fn) => `- ${fn.label ?? fn.id}: ${fn.expr}`)
            .join('\n')}`
        case 'geometry_lab':
          return `## ${item.title}\n\n${item.prompt ?? ''}\n\n几何实验类型：${item.variant}`
        case 'teaching_assist':
          return `## ${item.title}\n\n${item.prompt ?? ''}\n\n${item.knowledgeCard ? `${item.knowledgeCard.title}\n${item.knowledgeCard.content}` : ''}\n\n${item.stepsPanel ? item.stepsPanel.steps.map((step, index) => `${index + 1}. ${step.content}`).join('\n') : ''}`
        case 'classroom_session':
          return `## ${item.title}\n\n阶段：${item.phaseLabel}\n目标：${item.objective}\n学习状态：${item.learnerState}\n教师指令：${item.teacherDirective}\n\n课堂焦点：\n${item.focusPoints.map((point) => `- ${point}`).join('\n')}\n\n下一步：\n${item.suggestedActions.map((action) => `- ${action.label}：${action.instruction}`).join('\n')}`
        case 'mind_map':
          return `## ${item.title}\n\n\`\`\`mermaid\n${item.mermaid}\n\`\`\``
        case 'source_reference':
          return `## ${item.title}\n\n${item.segments.map((segment) => segment.text).join('\n\n')}`
        case 'outline':
          return `## ${item.title}\n\n${item.sections
            .map((section, index) => `${index + 1}. ${section.title}\n${section.summary}`)
            .join('\n\n')}`
        case 'divider':
          return `# ${item.title}`
        default:
          return ''
      }
    })
    .filter(Boolean)
    .join('\n\n')

  return {
    folderId: null,
    title: response.title,
    summary:
      response.summary ??
      `${subjectConfigs[subject].name} · ${
        mode === 'note' ? '笔记模式' : mode === 'classroom' ? '课堂模式' : '视频模式'
      }内容沉淀`,
    content,
    tags: [
      ...placement.tags,
      mode === 'note' ? '笔记模式' : mode === 'classroom' ? '课堂模式' : '视频模式',
    ],
    categoryPath: placement.path,
    subject,
    mode,
    sourceResponseId: response.responseId,
  }
}

export function inferKnowledgePlacement(
  response: StructuredResponse,
  subject: Subject,
): { path: string[]; tags: string[] } {
  const text = `${response.title}\n${response.summary ?? ''}\n${response.items
    .map((item) => ('content' in item && typeof item.content === 'string' ? item.content : item.title ?? ''))
    .join('\n')}`.toLowerCase()

  if (subject === 'shu') {
    const topicRules: Array<{ match: RegExp; grade: string; topic: string; tags: string[] }> = [
      { match: /三角|正弦|余弦|正切|锐角/, grade: '9年级', topic: '三角函数', tags: ['数学', '9年级', '三角函数'] },
      { match: /二次函数|抛物线|顶点|对称轴|配方法/, grade: '9年级', topic: '二次函数', tags: ['数学', '9年级', '二次函数'] },
      { match: /一元二次方程/, grade: '9年级', topic: '一元二次方程', tags: ['数学', '9年级', '一元二次方程'] },
      { match: /一次函数|正比例|反比例/, grade: '8年级', topic: '函数', tags: ['数学', '8年级', '函数'] },
      { match: /全等|相似|三角形|圆|辅助线|几何/, grade: '8年级', topic: '几何', tags: ['数学', '8年级', '几何'] },
    ]
    const matched = topicRules.find((rule) => rule.match.test(text))
    return matched
      ? { path: ['数学', matched.grade, matched.topic], tags: matched.tags }
      : { path: ['数学', '综合', cleanKnowledgeTitle(response.title)], tags: ['数学', '综合'] }
  }

  const wenRules: Array<{ match: RegExp; path: string[]; tags: string[] }> = [
    { match: /现代文|阅读|表达效果|依据/, path: ['语文', '阅读理解', '现代文阅读'], tags: ['语文', '阅读理解', '现代文阅读'] },
    { match: /古诗|文言|古文|诗歌/, path: ['语文', '阅读理解', '古诗文'], tags: ['语文', '阅读理解', '古诗文'] },
    { match: /作文|立意|审题|提纲/, path: ['语文', '写作', '作文'], tags: ['语文', '写作', '作文'] },
  ]
  const matched = wenRules.find((rule) => rule.match.test(text))
  return matched
    ? matched
    : { path: ['语文', '综合', cleanKnowledgeTitle(response.title)], tags: ['语文', '综合'] }
}

export function ensureKnowledgePath(
  data: KnowledgeBaseData,
  path: string[],
): { data: KnowledgeBaseData; folderId: string | null } {
  if (!path.length) {
    return { data, folderId: null }
  }

  const folders = [...data.folders]
  let parentId: string | null = null
  let folderId: string | null = null

  for (const name of path) {
    const existing = folders.find((folder) => folder.name === name && folder.parentId === parentId)
    if (existing) {
      folderId = existing.id
      parentId = existing.id
      continue
    }

    const now = Date.now()
    const nextFolder: KnowledgeFolder = {
      id: createKnowledgeId('folder'),
      name,
      parentId,
      createdAt: now,
      updatedAt: now,
    }
    folders.push(nextFolder)
    folderId = nextFolder.id
    parentId = nextFolder.id
  }

  return {
    data: {
      ...data,
      folders,
    },
    folderId,
  }
}

export function getFolderPath(folders: KnowledgeFolder[], folderId: string | null) {
  if (!folderId) {
    return []
  }

  const path: string[] = []
  let current = folders.find((folder) => folder.id === folderId) ?? null
  while (current) {
    path.unshift(current.name)
    current = current.parentId ? folders.find((folder) => folder.id === current?.parentId) ?? null : null
  }

  return path
}

function cleanKnowledgeTitle(title: string) {
  return title.replace(/^知其[数文]\s*·\s*/, '').trim() || '未分类主题'
}
