import { Navigate, createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/app/')({ component: AppIndexRedirect })

function AppIndexRedirect() {
  return <Navigate to="/app/sessions" />
}
