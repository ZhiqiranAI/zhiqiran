import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import { getAnimationJob } from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/animations/jobs/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const job = await getAnimationJob({
          jobId: params.id,
          identity,
        })

        if (!job) {
          return new Response('Not Found', { status: 404 })
        }

        return Response.json(job)
      },
    },
  },
})
