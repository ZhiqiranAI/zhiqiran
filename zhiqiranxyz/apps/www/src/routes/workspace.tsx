import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";

import { resolveProtectedRouteRedirect } from "@/core/auth/access-control";
import { resolveIdentity } from "@/core/auth/auth-service";
import { buildPageMeta } from "@/core/config/site-meta";
import { WorkspaceShell } from "@/shared/layout/workspace-shell";

export const Route = createFileRoute("/workspace")({
  beforeLoad: async ({ location }) => {
    const identity = await resolveIdentity();
    const redirectUrl = resolveProtectedRouteRedirect(identity, location.href);
    if (redirectUrl) {
      throw redirect({ href: redirectUrl });
    }
  },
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
