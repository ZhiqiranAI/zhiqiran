import { createFileRoute } from "@tanstack/react-router";

import { buildPageMeta } from "@/core/config/site-meta";
import { HomePage } from "@/features/home/home-page";
import { SiteShell } from "@/shared/layout/site-shell";

export const Route = createFileRoute("/")({
  head: () =>
    buildPageMeta(
      "zhiqiran.xyz | Skill 服务主站",
      "作为 zhiqiran.xyz 的前端主站，统一承接 Skill 服务入口、权限治理与终端用户访问路径。",
    ),
  component: IndexRouteComponent,
});

function IndexRouteComponent() {
  return (
    <SiteShell>
      <HomePage />
    </SiteShell>
  );
}
