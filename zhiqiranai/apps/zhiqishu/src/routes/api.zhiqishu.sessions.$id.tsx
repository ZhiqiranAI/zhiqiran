import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import {
  deleteSessionRecord,
  getUserSessionDetail,
  hasZhiqishuDatabase,
  recordZhiqishuAudit,
} from '#/server/zhiqishu-db'

export const Route = createFileRoute('/api/zhiqishu/sessions/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const session = await getUserSessionDetail(params.id, identity.userId)

        if (!session) {
          return new Response('Not Found', { status: 404 })
        }

        return Response.json({
          databaseReady: hasZhiqishuDatabase(),
          session,
        })
      },
      DELETE: async ({ request, params }) => {
        const identity = await requireRequestIdentity(request)
        const deleted = await deleteSessionRecord(params.id, identity.userId)

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.session',
          actorUserId: identity.userId,
          action: 'delete_session',
          targetType: 'zhiqishu_session',
          targetId: params.id,
          payload: {
            deleted,
          },
        })

        return Response.json({
          deleted,
          databaseReady: hasZhiqishuDatabase(),
        })
      },
    },
  },
})
