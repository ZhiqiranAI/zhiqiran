import { createFileRoute } from '@tanstack/react-router'
import { createSseResponse } from '@zhiqiran/mvp-agent-core'
import type { FollowupRequest } from '@zhiqiran/mvp-protocol'

export const Route = createFileRoute('/api/wen/followup/stream')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as FollowupRequest
        return createSseResponse('wen', payload)
      },
    },
  },
})
