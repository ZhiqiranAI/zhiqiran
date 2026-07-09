import {
  buildServerLoginRedirectUrl,
  buildServerLogoutRedirectUrl,
  readServerAuthSession,
} from '@zhiqiran/auth/server'

import type { AppAuthSession } from '#/lib/auth'

export async function readAppSession(request: Request): Promise<AppAuthSession> {
  return readServerAuthSession(request)
}

export function buildLoginRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  return buildServerLoginRedirectUrl(request, {
    fallbackPath: '/app',
    returnTo,
  })
}

export function buildLogoutRedirectUrl(
  request: Request,
  returnTo: string | null | undefined,
) {
  return buildServerLogoutRedirectUrl(request, {
    fallbackPath: '/app',
    returnTo,
  })
}
