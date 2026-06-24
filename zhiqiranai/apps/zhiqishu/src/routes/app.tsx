import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'

import { AppShell } from '#/components/app-shell'
import { AuthGuard } from '#/components/auth-guard'
import { sanitizeRedirectPath } from '#/lib/auth'
import { fetchRouteAuthSession } from '#/lib/auth-queries'

export const Route = createFileRoute('/app')({
  beforeLoad: async ({ location }) => {
    const session = await fetchRouteAuthSession()
    if (!session.authenticated) {
      const redirectTo = sanitizeRedirectPath(
        `${location.pathname}${location.searchStr || ''}${location.hash || ''}`,
      )

      throw redirect({
        to: '/login',
        search: {
          redirect: redirectTo,
          reason: 'auth',
        },
      })
    }

    return {
      session,
    }
  },
  component: AppLayoutRoute,
})

function AppLayoutRoute() {
  return (
    <AuthGuard>
      <AppShell>
        <Outlet />
      </AppShell>
    </AuthGuard>
  )
}
