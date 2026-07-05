import { createFileRoute } from '@tanstack/react-router'

import { buildLoginRedirectUrl, readAppSession } from '#/server/auth'

function readReturnToFromRequest(request: Request) {
  const url = new URL(request.url)
  return url.searchParams.get('returnTo')
}

async function readReturnToFromBody(request: Request) {
  const payload = (await request.json().catch(() => null)) as {
    returnTo?: string
  } | null

  return payload?.returnTo ?? null
}

function redirectTo(location: string) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
    },
  })
}

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        const returnTo = readReturnToFromRequest(request)
        const session = await readAppSession(request)

        return redirectTo(
          session.authenticated
            ? returnTo || '/app'
            : buildLoginRedirectUrl(request, returnTo),
        )
      },
      POST: async ({ request }: { request: Request }) => {
        const returnTo = await readReturnToFromBody(request)
        const session = await readAppSession(request)

        return Response.json({
          redirectUrl: session.authenticated
            ? returnTo || '/app'
            : buildLoginRedirectUrl(request, returnTo),
          session,
        })
      },
    },
  },
})
