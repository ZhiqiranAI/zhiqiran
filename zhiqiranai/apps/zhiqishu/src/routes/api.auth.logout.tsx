import { createFileRoute } from '@tanstack/react-router'

import {
  buildLogoutRedirectUrl,
  createClearSessionCookieHeader,
} from '#/server/auth'

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const payload = (await request.json().catch(() => null)) as {
          redirectTo?: string
        } | null

        return Response.json(
          {
            authenticated: false,
            redirectUrl: buildLogoutRedirectUrl(request, payload?.redirectTo),
          },
          {
            headers: {
              'set-cookie': createClearSessionCookieHeader(),
            },
          },
        )
      },
    },
  },
})
