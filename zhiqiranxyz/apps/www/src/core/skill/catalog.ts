import type { SkillManifest } from "./types";

export const fallbackSkillCatalog: readonly SkillManifest[] = [
  {
    id: "skill-writing-mentor",
    skillName: "writing-mentor",
    title: "写作精炼",
    summary: "面向作文与表达类任务，提供结构拆解、语言润色与修改建议。",
    category: "writing",
    accessLevel: "public",
    status: "ready",
    highlights: ["公开演示", "结构化反馈", "适合首次体验"],
    sourceFormat: "builtin",
  },
  {
    id: "skill-reading-coach",
    skillName: "reading-coach",
    title: "阅读讲解",
    summary: "围绕文本理解、信息提取与题型分析提供分阶段讲解服务。",
    category: "reading",
    accessLevel: "authenticated",
    status: "ready",
    highlights: ["登录可用", "课堂式讲解", "支持继续追问"],
    sourceFormat: "builtin",
  },
  {
    id: "skill-study-planner",
    skillName: "study-planner",
    title: "学习路径规划",
    summary: "根据目标与阶段生成学习计划、任务节奏和复盘建议。",
    category: "planning",
    accessLevel: "authenticated",
    status: "preview",
    highlights: ["登录可用", "任务拆解", "适合阶段性规划"],
    sourceFormat: "builtin",
  },
  {
    id: "skill-ops-console",
    skillName: "ops-console",
    title: "运行治理台",
    summary: "面向高权限角色的 Skill 调度、策略校验与运行治理入口。",
    category: "operations",
    accessLevel: "admin",
    status: "restricted",
    highlights: ["管理员可见", "治理视角", "策略校验"],
    sourceFormat: "builtin",
  },
];

export function mergeSkillCatalogs(
  ...catalogs: ReadonlyArray<readonly SkillManifest[]>
) {
  const registry = new Map<string, SkillManifest>();

  for (const catalog of catalogs) {
    for (const manifest of catalog) {
      registry.set(manifest.id, manifest);
    }
  }

  return [...registry.values()];
}
