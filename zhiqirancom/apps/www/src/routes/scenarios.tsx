import { createFileRoute } from "@tanstack/react-router";

import { ScenariosPage } from "@/components/scenarios-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/scenarios")({
  head: () =>
    buildPageMeta(
      "应用场景",
      "查看知其然如何服务学生、家长、教师与机构，让问题理解、过程讲解、结果验证与内容复用形成完整链路。",
    ),
  component: ScenariosPage,
});
