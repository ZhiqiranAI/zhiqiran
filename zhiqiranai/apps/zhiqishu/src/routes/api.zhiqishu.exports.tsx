import { createFileRoute } from '@tanstack/react-router'

import type { ExportTaskRequest } from '#/lib/zhiqishu-stage3'
import { requireRequestIdentity } from '#/server/auth'
import { recordZhiqishuAudit } from '#/server/zhiqishu-db'
import {
  createExportTask,
  listUserResources as listStage3Resources,
} from '#/server/zhiqishu-stage3'

export const Route = createFileRoute('/api/zhiqishu/exports')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const items = await listStage3Resources({
          identity,
          category: 'export',
        })

        return Response.json({
          items,
        })
      },
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const payload = (await request.json()) as ExportTaskRequest
        const result = await createExportTask({
          identity,
          request: payload,
        })

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.export',
          actorUserId: identity.userId,
          action: 'create_export',
          targetType: 'export_product',
          targetId: result.product.id,
          payload: {
            format: payload.format,
            visibility: payload.visibility,
            sessionId: payload.payload.sessionId,
            responseId: payload.payload.responseId,
          },
        })

        return Response.json(result)
      },
    },
  },
})
