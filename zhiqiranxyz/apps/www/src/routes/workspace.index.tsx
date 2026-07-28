import { createFileRoute } from "@tanstack/react-router";

import { WorkspaceHomePage } from "@/features/workspace/workspace-home-page";

export const Route = createFileRoute("/workspace/")({
  component: WorkspaceIndexRouteComponent,
});

function WorkspaceIndexRouteComponent() {
  return <WorkspaceHomePage />;
}
