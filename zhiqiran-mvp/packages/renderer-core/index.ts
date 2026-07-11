import type { ContentItem, StreamEvent, StructuredResponse } from '@zhiqiran/mvp-protocol'

export const ITEM_ORDER: Record<string, number> = {
  divider: 0,
  classroom_session: 1,
  outline: 5,
  text: 10,
  steps: 20,
  geogebra: 30,
  interactive: 40,
  source_reference: 50,
  mind_map: 60,
}

export function sortItems<T extends ContentItem>(items: T[]): T[] {
  return [...items].sort((left, right) => {
    return (ITEM_ORDER[left.kind] ?? 999) - (ITEM_ORDER[right.kind] ?? 999)
  })
}

export function streamEventsFromResponse(response: StructuredResponse): StreamEvent[] {
  const events: StreamEvent[] = [
    {
      event: 'response.started',
      data: {
        responseId: response.responseId,
        subject: response.subject,
        title: response.title,
      },
    },
  ]

  for (const item of response.items) {
    const payload = describeItem(item)
    if (payload.trim()) {
      const chunks = chunkText(payload, 72)
      for (const chunk of chunks) {
        events.push({
          event: 'item.delta',
          data: {
            itemId: item.id,
            chunk,
          },
        })
      }
    }

    events.push({
      event: 'item.completed',
      data: {
        item,
      },
    })
  }

  events.push({
    event: 'response.completed',
    data: {
      responseId: response.responseId,
    },
  })

  return events
}

export function chunkText(input: string, size: number): string[] {
  if (!input.trim()) {
    return []
  }

  const chunks: string[] = []
  for (let index = 0; index < input.length; index += size) {
    chunks.push(input.slice(index, index + size))
  }

  return chunks
}

function describeItem(item: ContentItem): string {
  if (item.kind === 'text') {
    return `${item.title ?? item.role}\n${item.content}`
  }

  if (item.kind === 'steps') {
    return item.steps.map((step) => `${step.title}\n${step.content}`).join('\n')
  }

  if (item.kind === 'source_reference') {
    return [
      item.segments.map((segment) => segment.text).join('\n'),
      item.citations?.map((citation) => `${citation.label}\n${citation.analysis}`).join('\n') ?? '',
    ]
      .filter(Boolean)
      .join('\n')
  }

  if (item.kind === 'geogebra') {
    return item.caption ?? item.script
  }

  if (item.kind === 'mind_map') {
    return item.mermaid
  }

  if (item.kind === 'outline') {
    return item.sections.map((section) => `${section.title}\n${section.summary}`).join('\n')
  }

  if (item.kind === 'interactive') {
    return item.script.steps.map((step) => `${step.title}\n${step.explanation}`).join('\n')
  }

  if (item.kind === 'classroom_session') {
    return [
      item.phaseLabel,
      item.objective,
      item.learnerState,
      item.teacherDirective,
      item.focusPoints.join('\n'),
      item.suggestedActions.map((action) => `${action.label}\n${action.instruction}`).join('\n'),
    ]
      .filter(Boolean)
      .join('\n')
  }

  return item.title
}
