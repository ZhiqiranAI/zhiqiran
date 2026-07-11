import { Outlet, createFileRoute, useRouterState } from '@tanstack/react-router'
import { WorkspacePage } from '../features/shared/WorkspacePage'

export const Route = createFileRoute('/workspace/shu')({
  component: ShuWorkspaceRoute,
})

function ShuWorkspaceRoute() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  if (pathname === '/workspace/shu') {
    return <WorkspacePage subject="shu" />
  }

  return <Outlet />
}
