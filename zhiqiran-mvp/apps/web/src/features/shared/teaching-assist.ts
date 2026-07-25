import type { TeachingAssistContentItem } from '@zhiqiran/mvp-protocol'

export function resolveTeachingStepsPanel(
  item: TeachingAssistContentItem,
): NonNullable<TeachingAssistContentItem['stepsPanel']> {
  if (item.stepsPanel?.steps?.length) {
    return item.stepsPanel
  }

  const focusTitle = item.knowledgeCard?.title || item.title || '当前知识点'
  const promptSummary = summarizeTeachingText(item.prompt) || `先明确“${focusTitle}”这一步要解决什么问题。`
  const knowledgeSummary =
    summarizeTeachingText(item.knowledgeCard?.content) || `抓住“${focusTitle}”里的核心概念、依据和关键关系。`
  const exampleSummary = summarizeTeachingText(item.knowledgeCard?.example)

  return {
    steps: [
      {
        id: `${item.id}:fallback-step-1`,
        content: promptSummary,
        status: 'completed',
      },
      {
        id: `${item.id}:fallback-step-2`,
        content: knowledgeSummary,
        status: 'current',
      },
      {
        id: `${item.id}:fallback-step-3`,
        content: exampleSummary
          ? `结合示例复述并迁移：${exampleSummary}`
          : `最后用自己的话总结“${focusTitle}”的关键要点，并迁移到当前题目。`,
        status: 'pending',
      },
    ],
    showNumbers: true,
    collapsible: false,
    highlightCurrentStep: true,
    allowReplay: false,
  }
}

export function summarizeTeachingText(value?: string) {
  const normalized = value?.replace(/\s+/g, ' ').trim()
  if (!normalized) {
    return ''
  }

  return normalized.length > 48 ? `${normalized.slice(0, 48).trim()}...` : normalized
}
