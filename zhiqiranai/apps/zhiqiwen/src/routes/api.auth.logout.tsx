import { createFileRoute } from '@tanstack/react-router'

import { buildLogoutRedirectUrl } from '#/server/auth'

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

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) =>
        redirectTo(buildLogoutRedirectUrl(request, readReturnToFromRequest(request))),
      POST: async ({ request }: { request: Request }) =>
        Response.json({
          redirectUrl: buildLogoutRedirectUrl(
            request,
            await readReturnToFromBody(request),
          ),
        }),
    },
  },
})
