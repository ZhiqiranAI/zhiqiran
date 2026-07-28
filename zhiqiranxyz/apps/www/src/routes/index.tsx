import { createFileRoute } from "@tanstack/react-router";

import { HomePage } from "@/components/home-page";
import { buildPageMeta } from "@/lib/site-meta";

export const Route = createFileRoute("/")({
  head: () =>
    buildPageMeta(
      "zhiqiranxyz www | TanStack Start 应用入口",
      "用于承接 zhiqiranxyz 的前端工程入口，展示当前 Monorepo 接入状态与后续扩展方向。",
    ),
  component: HomePage,
});
