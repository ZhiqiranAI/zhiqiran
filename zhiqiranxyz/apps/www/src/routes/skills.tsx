import { createFileRoute } from "@tanstack/react-router";

import { buildPageMeta } from "@/core/config/site-meta";
import { SkillsPage } from "@/features/skills/skills-page";
import { SiteShell } from "@/shared/layout/site-shell";

export const Route = createFileRoute("/skills")({
  head: () =>
    buildPageMeta(
      "工具目录 | zhiqiran.xyz",
      "从主站导航进入独立工具应用；主站不执行工具。",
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
