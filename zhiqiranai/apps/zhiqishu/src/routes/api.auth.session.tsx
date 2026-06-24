import { createFileRoute } from '@tanstack/react-router'

import { buildSessionResponse, readAppSession } from '#/server/auth'

export const Route = createFileRoute('/api/auth/session')({
  server: {
    handlers: {
      GET: async ({ request }) =>
        Response.json(buildSessionResponse(await readAppSession(request))),
    },
  },
})
