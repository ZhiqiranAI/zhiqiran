import { createFileRoute } from '@tanstack/react-router'

import type { ResourceCategory } from '#/lib/zhiqishu-stage3'
import { requireRequestPermission } from '#/server/auth'
import { listUserResources } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/resources')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        let identity
        try {
          identity = await requireRequestPermission(request, 'resources')
        } catch (error) {
          return Response.json(
            {
              message:
                error instanceof Error
                  ? error.message
                  : '当前账号无权访问资源中心。',
            },
            { status: 403 },
          )
        }

        const url = new URL(request.url)
        const query = url.searchParams.get('query')
        const category = url.searchParams.get(
          'category',
        ) as ResourceCategory | null

        const items = await listUserResources({
          identity,
          query,
          category,
        })

        return Response.json({
          items,
        })
      },
    },
  },
})
