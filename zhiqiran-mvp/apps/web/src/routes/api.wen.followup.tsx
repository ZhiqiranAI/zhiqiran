import { createFileRoute } from '@tanstack/react-router'
import { generateStructuredResponse } from '@zhiqiran/mvp-agent-core'
import type { FollowupRequest } from '@zhiqiran/mvp-protocol'

export const Route = createFileRoute('/api/wen/followup')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json()) as FollowupRequest
        return Response.json(await generateStructuredResponse('wen', payload))
      },
    },
  },
})
