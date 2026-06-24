import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { hasZhiqishuDatabase } from '#/server/zhiqishu-db'

export const Route = createFileRoute('/api/admin/zhiqishu/audit-logs')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        if (!identity.isAdmin) {
          return new Response('Forbidden', { status: 403 })
        }

        if (!hasZhiqishuDatabase()) {
          return Response.json({
            databaseReady: false,
            items: [],
          })
        }

        const { listAuditLogs } =
          await import('@zhiqiran/db/repositories/audit-logs-repository')
        const askLogs = await listAuditLogs({
          bizModule: 'zhiqishu.ask',
          limit: 20,
        })
        const followupLogs = await listAuditLogs({
          bizModule: 'zhiqishu.followup',
          limit: 20,
        })
        const sessionLogs = await listAuditLogs({
          bizModule: 'zhiqishu.session',
          limit: 20,
        })

        return Response.json({
          databaseReady: true,
          items: [...askLogs, ...followupLogs, ...sessionLogs].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          ),
        })
      },
    },
  },
})
