import { createFileRoute } from '@tanstack/react-router'
import { createSseResponse } from '@zhiqiran/mvp-agent-core'
import type { AskStreamRequest } from '@zhiqiran/mvp-protocol'

export const Route = createFileRoute('/api/wen/ask/stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as AskStreamRequest
        return createSseResponse('wen', payload)
      },
    },
  },
})
