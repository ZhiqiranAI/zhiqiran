import { describe, expect, it } from 'vitest'
import type { StructuredResponse } from '@zhiqiran/mvp-protocol'
import { chunkText, sortItems, streamEventsFromResponse } from './index'

describe('renderer-core', () => {
  it('sorts items by rendering order', () => {
    const response: StructuredResponse = {
      responseId: 'resp-1',
      subject: 'shu',
      title: '分步讲解',
      items: [
        { id: 'interactive', kind: 'interactive', title: '交互', script: { title: '交互', summary: '摘要', steps: [] } },
        { id: 'text', kind: 'text', role: 'problem_understanding', title: '理解', content: '题意' },
        { id: 'outline', kind: 'outline', title: '大纲', status: 'draft', sections: [] },
        { id: 'geo', kind: 'geogebra', title: '图形', script: 'f(x)=x^2' },
      ],
    }

    expect(sortItems(response.items).map((item) => item.id)).toEqual([
      'outline',
      'text',
      'geo',
      'interactive',
    ])
  })

  it('creates streaming events in item order', () => {
    const response: StructuredResponse = {
      responseId: 'resp-2',
      subject: 'wen',
      title: '阅读讲解',
      items: [
        { id: 'task', kind: 'text', role: 'task_understanding', title: '任务理解', content: '先审题' },
        {
          id: 'source',
          kind: 'source_reference',
          title: '原文依据',
          segments: [{ id: 'seg-1', text: '第一段原文' }],
        },
        { id: 'summary', kind: 'text', role: 'method_summary', title: '方法总结', content: '固定节奏' },
      ],
    }

    const events = streamEventsFromResponse(response)

    expect(events[0]).toEqual({
      event: 'response.started',
      data: { responseId: 'resp-2', subject: 'wen', title: '阅读讲解' },
    })
    expect(events.at(-1)).toEqual({
      event: 'response.completed',
      data: { responseId: 'resp-2' },
    })
    expect(
      events
        .filter((event) => event.event === 'item.completed')
        .map((event) => event.data.item.id),
    ).toEqual(['task', 'source', 'summary'])
  })

  it('chunks long text into fixed-size segments', () => {
    expect(chunkText('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij'])
    expect(chunkText('   ', 4)).toEqual([])
  })
})
