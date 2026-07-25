import { describe, expect, it } from 'vitest'
import type { TeachingAssistContentItem } from '@zhiqiran/mvp-protocol'
import { resolveTeachingStepsPanel, summarizeTeachingText } from './teaching-assist'

describe('teaching-assist helpers', () => {
  it('builds a fallback steps panel when stepsPanel is missing', () => {
    const item: TeachingAssistContentItem = {
      id: 'assist-1',
      kind: 'teaching_assist',
      title: '慢下来的内涵',
      prompt: '请仔细阅读以下知识卡，理解“慢下来”的真正含义。',
      knowledgeCard: {
        title: '“慢下来”的内涵',
        content: '慢下来，不是指速度慢，而是指心态上的从容、专注。',
        type: 'note',
        severity: 'medium',
        showIcon: true,
      },
    }

    const stepsPanel = resolveTeachingStepsPanel(item)

    expect(stepsPanel.steps).toHaveLength(3)
    expect(stepsPanel.steps[0]?.content).toBe('请仔细阅读以下知识卡，理解“慢下来”的真正含义。')
    expect(stepsPanel.steps[1]?.content).toBe('慢下来，不是指速度慢，而是指心态上的从容、专注。')
    expect(stepsPanel.steps[1]?.status).toBe('current')
    expect(stepsPanel.allowReplay).toBe(false)
  })

  it('returns existing steps panel when steps are already provided', () => {
    const item: TeachingAssistContentItem = {
      id: 'assist-2',
      kind: 'teaching_assist',
      title: '已配置步骤条',
      stepsPanel: {
        steps: [
          {
            id: 'step-1',
            content: '先读题。',
            status: 'current',
          },
        ],
        showNumbers: true,
        collapsible: false,
        highlightCurrentStep: true,
        allowReplay: true,
      },
    }

    expect(resolveTeachingStepsPanel(item)).toBe(item.stepsPanel)
  })

  it('normalizes whitespace and truncates long teaching text', () => {
    expect(summarizeTeachingText('  第一行\n 第二行\t第三行  ')).toBe('第一行 第二行 第三行')
    expect(
      summarizeTeachingText(
        '这是一段很长的讲解文本，用来验证在步骤条兜底逻辑里会被截断并补上省略号，避免文案过长撑坏布局，同时也用于确认摘要逻辑会稳定保留前缀并裁掉尾部。',
      ),
    ).toMatch(/\.\.\.$/)
  })
})
