import { createFileRoute } from '@tanstack/react-router'

import { getRequestIdentity } from '#/server/auth'
import { resolveSharePayload } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/share/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const identity = await getRequestIdentity(request).catch(() => null)

        try {
          const payload = await resolveSharePayload({
            shareCode: params.id,
            identity,
          })

          if (!payload) {
            return new Response('Not Found', { status: 404 })
          }

          return Response.json(payload)
        } catch (error) {
          return Response.json(
            {
              message:
                error instanceof Error ? error.message : '当前分享不可访问。',
            },
            { status: 403 },
          )
        }
      },
    },
  },
})
