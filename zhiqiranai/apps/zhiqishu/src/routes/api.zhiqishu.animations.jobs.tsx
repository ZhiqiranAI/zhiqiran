import { createFileRoute } from '@tanstack/react-router'

import type { AnimationJobRequest } from '#/lib/zhiqishu-stage3'
import { requireRequestIdentity } from '#/server/auth'
import { recordZhiqishuAudit } from '#/server/zhiqishu-db'
import {
  createAnimationJob,
  listUserResources,
} from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/animations/jobs')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const url = new URL(request.url)
        const sessionId = url.searchParams.get('sessionId')
        const items = await listUserResources({
          identity,
          category: 'animation',
        })

        return Response.json({
          items: sessionId
            ? items.filter((item) => item.sessionId === sessionId)
            : items,
        })
      },
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const payload = (await request.json()) as AnimationJobRequest
        const result = await createAnimationJob({
          identity,
          request: payload,
        })

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.animation',
          actorUserId: identity.userId,
          action: 'create_animation_job',
          targetType: 'background_job',
          targetId: result.id,
          payload: {
            sessionId: payload.sessionId,
            responseId: payload.responseId,
            templateId: payload.templateId,
          },
        })

        return Response.json(result)
      },
    },
  },
})
