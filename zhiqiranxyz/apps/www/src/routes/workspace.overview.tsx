import { createFileRoute } from "@tanstack/react-router";

import { WorkspaceOverviewPage } from "@/features/workspace/workspace-overview-page";

export const Route = createFileRoute("/workspace/overview")({
  component: WorkspaceOverviewRouteComponent,
});

function WorkspaceOverviewRouteComponent() {
  return <WorkspaceOverviewPage />;
}
