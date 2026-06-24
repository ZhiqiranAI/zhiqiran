import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { listAnimationTemplates } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/animations/templates')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        await requireRequestIdentity(request)
        return Response.json({
          items: listAnimationTemplates(),
        })
      },
    },
  },
})
