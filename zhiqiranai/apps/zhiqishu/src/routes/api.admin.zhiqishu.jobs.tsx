import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { getAdminMetricSummary, listAdminJobs } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/admin/zhiqishu/jobs')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        if (!identity.isAdmin) {
          return new Response('Forbidden', { status: 403 })
        }

        const [items, metrics] = await Promise.all([
          listAdminJobs(identity),
          getAdminMetricSummary(identity),
        ])

        return Response.json({
          items,
          metrics,
        })
      },
    },
  },
})
