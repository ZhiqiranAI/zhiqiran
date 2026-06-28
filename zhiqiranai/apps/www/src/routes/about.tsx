import { createFileRoute } from "@tanstack/react-router";

import { AboutPage } from "@/components/about-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/about")({
  head: () =>
    buildPageMeta(
      "关于知其然",
      "了解知其然的品牌愿景、核心价值观、教学表达方法论以及从建立认知到形成体系的发展方向。",
    ),
  component: AboutPage,
});
