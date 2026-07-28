import { createFileRoute } from "@tanstack/react-router";

import { WorkspaceAdminPage } from "@/features/workspace/workspace-admin-page";

export const Route = createFileRoute("/workspace/admin")({
  component: WorkspaceAdminRouteComponent,
});

function WorkspaceAdminRouteComponent() {
  return <WorkspaceAdminPage />;
}
