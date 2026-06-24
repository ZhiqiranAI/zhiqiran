import { randomUUID } from 'node:crypto'
import { createFileRoute } from '@tanstack/react-router'

import { requireRequestIdentity } from '#/server/auth'
import {
  createSessionRecord,
  hasZhiqishuDatabase,
  listUserSessions,
  recordZhiqishuAudit,
} from '#/server/zhiqishu-db'
import { parseSessionCreateRequest } from '#/server/zhiqishu-request'

export const Route = createFileRoute('/api/zhiqishu/sessions')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const items = await listUserSessions(identity.userId)
        return Response.json({
          databaseReady: hasZhiqishuDatabase(),
          items,
        })
      },
      POST: async ({ request }) => {
        const identity = await requireRequestIdentity(request)
        const payload = parseSessionCreateRequest(await request.json())
        const sessionId = payload.sessionId ?? randomUUID()
        const session = await createSessionRecord({
          sessionId,
          userId: identity.userId,
          title: payload.title ?? undefined,
          mode: payload.mode,
          question: payload.question,
        })

        await recordZhiqishuAudit({
          bizModule: 'zhiqishu.session',
          actorUserId: identity.userId,
          action: 'create_session',
          targetType: 'zhiqishu_session',
          targetId: sessionId,
          payload: {
            mode: payload.mode,
            hasDatabase: hasZhiqishuDatabase(),
          },
        })

        return Response.json({
          databaseReady: hasZhiqishuDatabase(),
          sessionId,
          session,
        })
      },
    },
  },
})
