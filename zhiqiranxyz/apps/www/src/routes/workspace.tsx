import { Outlet, createFileRoute } from "@tanstack/react-router";

import { buildPageMeta } from "@/core/config/site-meta";
import { WorkspaceShell } from "@/shared/layout/workspace-shell";

export const Route = createFileRoute("/workspace")({
  head: () =>
    buildPageMeta(
      "工作台 | zhiqiran.xyz",
      "承接登录后能力、权限页面和管理型 Skill 的工作台骨架。",
    ),
  component: WorkspaceRouteComponent,
});

function WorkspaceRouteComponent() {
  return (
    <WorkspaceShell>
      <Outlet />
    </WorkspaceShell>
  );
}
