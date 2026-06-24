import { createFileRoute } from '@tanstack/react-router'

import {
  buildLoginRedirectUrl,
  buildSessionResponse,
  ensureUserProfile,
  readAppSession,
} from '#/server/auth'

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json().catch(() => null)) as {
          redirectTo?: string
        } | null

        const currentSession = await readAppSession(request)
        if (currentSession.authenticated) {
          await ensureUserProfile(currentSession)
          return Response.json({
            redirectUrl: payload?.redirectTo ?? '/app/sessions',
            session: buildSessionResponse(currentSession),
          })
        }

        try {
          return Response.json({
            redirectUrl: buildLoginRedirectUrl(request, payload?.redirectTo),
          })
        } catch (error) {
          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : '当前无法跳转到 CloudBase 登录入口。',
            },
            { status: 503 },
          )
        }
      },
    },
  },
})
