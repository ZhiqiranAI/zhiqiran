import { createFileRoute } from '@tanstack/react-router'

import { getViewerProfile } from '#/server/auth'

export const Route = createFileRoute('/api/users/me')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        try {
          const profile = await getViewerProfile(request)
          return Response.json(profile)
        } catch (error) {
          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : '当前请求未通过登录认证。',
            },
            { status: 401 },
          )
        }
      },
    },
  },
})
