import { createFileRoute } from '@tanstack/react-router'
import { WorkspacePage } from '../features/shared/WorkspacePage'

export const Route = createFileRoute('/workspace/wen')({
  component: WenWorkspaceRoute,
})

function WenWorkspaceRoute() {
  return <WorkspacePage subject="wen" />
}
