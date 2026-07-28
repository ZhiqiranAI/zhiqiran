export interface SiteMeta {
  readonly title: string;
  readonly description: string;
}

export const defaultSiteMeta: SiteMeta = {
  title: "zhiqiranxyz www | TanStack Start 工作台",
  description:
    "基于 TanStack Start 构建的 zhiqiranxyz 前端应用入口，用于展示 Workspace Monorepo 接入状态与后续扩展方向。",
};

export function buildPageMeta(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
    ],
  };
}
