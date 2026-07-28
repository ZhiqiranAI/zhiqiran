import { createFileRoute } from "@tanstack/react-router";

import { buildPageMeta } from "@/core/config/site-meta";
import { SkillsPage } from "@/features/skills/skills-page";
import { SiteShell } from "@/shared/layout/site-shell";

export const Route = createFileRoute("/skills")({
  head: () =>
    buildPageMeta(
      "Skill 工作台 | zhiqiran.xyz",
      "浏览、筛选并统一启动 zhiqiran.xyz 主站承接的 Skill 服务入口。",
    ),
  component: SkillsRouteComponent,
});

function SkillsRouteComponent() {
  return (
    <SiteShell>
      <SkillsPage />
    </SiteShell>
  );
}
