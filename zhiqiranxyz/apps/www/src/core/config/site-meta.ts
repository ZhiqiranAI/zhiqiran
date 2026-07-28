import { runtimeEnv } from "./runtime-env";

export interface SiteMeta {
  readonly title: string;
  readonly description: string;
}

export const defaultSiteMeta: SiteMeta = {
  title: `${runtimeEnv.siteTitle} | Skill 服务主站`,
  description:
    "面向终端用户的 zhiqiran.xyz Skill 服务主站，提供统一入口、权限治理与运行时适配能力。",
};

export function buildPageMeta(title: string, description: string) {
  return {
    meta: [
      { title },
      { name: "description", content: description },
    ],
  };
}
