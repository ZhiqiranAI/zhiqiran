import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { getAdminTemplateSummary } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/admin/zhiqishu/templates')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        if (!identity.isAdmin) {
          return new Response('Forbidden', { status: 403 })
        }

        return Response.json(getAdminTemplateSummary())
      },
    },
  },
})
