import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'

import { fetchRouteAuthSession } from '#/lib/auth-queries'

export const Route = createFileRoute('/app')({
  beforeLoad: async ({
    location,
  }: {
    location: { pathname: string; searchStr?: string; hash?: string }
  }) => {
    const session = await fetchRouteAuthSession()
    if (!session.authenticated) {
      const redirectTo = `${location.pathname}${location.searchStr || ''}${location.hash || ''}` || '/app'

      throw redirect({
        to: '/login',
        search: {
          redirect: redirectTo,
          reason: 'auth',
        },
      })
    }

    return { session }
  },
  component: AppLayout,
})

function AppLayout() {
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-6 py-10">
      <Outlet />
    </main>
  )
}
