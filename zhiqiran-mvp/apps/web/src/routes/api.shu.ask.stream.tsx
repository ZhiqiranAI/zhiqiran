import { createFileRoute } from '@tanstack/react-router'
import { createSseResponse } from '@zhiqiran/mvp-agent-core'
import type { AskStreamRequest } from '@zhiqiran/mvp-protocol'

export const Route = createFileRoute('/api/shu/ask/stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as AskStreamRequest
        return createSseResponse('shu', payload)
      },
    },
  },
})
