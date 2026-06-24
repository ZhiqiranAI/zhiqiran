import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { getAdminMetricSummary } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/admin/zhiqishu/metrics')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        if (!identity.isAdmin) {
          return new Response('Forbidden', { status: 403 })
        }

        return Response.json(await getAdminMetricSummary(identity))
      },
    },
  },
})
