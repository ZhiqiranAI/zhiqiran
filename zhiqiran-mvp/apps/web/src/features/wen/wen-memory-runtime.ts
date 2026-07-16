import type { StructuredResponse, WenTaskType } from '@zhiqiran/mvp-protocol'
import type { KnowledgeBaseData } from '../shared/knowledge-base'
import type { StoredConversationTurn } from '../shared/workspace-preferences'

export type WenExportRecord = {
  id: string
  responseId: string
  title: string
  taskType: WenTaskType
  format: 'markdown'
  createdAt: number
}

type WenRuntimeState = {
  conversation: StoredConversationTurn[]
  knowledgeBase: KnowledgeBaseData
  exportRecords: WenExportRecord[]
}

const wenRuntimeState: WenRuntimeState = {
  conversation: [],
  knowledgeBase: {
    folders: [],
    notes: [],
  },
  exportRecords: [],
}

export function loadWenRuntimeConversation() {
  return cloneConversation(wenRuntimeState.conversation)
}

export function saveWenRuntimeConversation(turns: StoredConversationTurn[]) {
  wenRuntimeState.conversation = cloneConversation(turns)
}

export function clearWenRuntimeConversation() {
  wenRuntimeState.conversation = []
}

export function loadWenRuntimeKnowledgeBase() {
  return cloneKnowledgeBase(wenRuntimeState.knowledgeBase)
}

export function saveWenRuntimeKnowledgeBase(data: KnowledgeBaseData) {
  wenRuntimeState.knowledgeBase = cloneKnowledgeBase(data)
}

export function loadWenExportRecords() {
  return [...wenRuntimeState.exportRecords]
}

export function appendWenExportRecord(record: Omit<WenExportRecord, 'id' | 'createdAt'>) {
  const nextRecord: WenExportRecord = {
    id: `wen-export-${Math.random().toString(36).slice(2, 10)}`,
    createdAt: Date.now(),
    ...record,
  }
  wenRuntimeState.exportRecords = [nextRecord, ...wenRuntimeState.exportRecords].slice(0, 20)
  return nextRecord
}

export function buildWenMarkdownExport(
  response: StructuredResponse,
  taskType: WenTaskType,
  content: string,
) {
  const lines = [
    `# ${response.title}`,
    '',
    `- 任务类型：${taskType}`,
    `- 响应编号：${response.responseId}`,
    `- 导出时间：${new Date().toLocaleString('zh-CN')}`,
    '',
    content.trim(),
  ]

  return lines.join('\n')
}

function cloneConversation(turns: StoredConversationTurn[]) {
  return turns.map((turn) => ({
    ...turn,
    response: turn.response
      ? {
          ...turn.response,
          items: [...turn.response.items],
        }
      : null,
  }))
}

function cloneKnowledgeBase(data: KnowledgeBaseData): KnowledgeBaseData {
  return {
    folders: [...data.folders],
    notes: [...data.notes],
  }
}
