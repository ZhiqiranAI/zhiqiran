import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/components/home-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/")({
  head: () =>
    buildPageMeta(
      "把答案讲明白的多模态 AI 教育助手",
      "知其然官网首页展示品牌定位、多模态能力、教学流程、学科矩阵、演示案例与合作入口。",
    ),
  component: HomePage,
});
