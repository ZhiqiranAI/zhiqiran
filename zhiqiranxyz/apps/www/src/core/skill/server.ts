import type { SkillManifest } from "./types";
// Compatibility reads are deliberately empty: no filesystem skill discovery,
// runtime import, model proxy or credential path remains on www.
export async function discoverAgentSkillCatalog(_input?: {
  readonly searchRoots?: readonly string[];
}): Promise<readonly SkillManifest[]> {
  return [];
}
export async function executeAgentSkillLaunch(_input: unknown): Promise<never> {
  throw new Error("SKILL_EXECUTION_RETIRED");
}
export function retiredSkillLaunchResponse() {
  return Response.json(
    {
      error: {
        code: "SKILL_EXECUTION_RETIRED",
        message: "工具执行已迁移，请从工具目录进入。",
      },
    },
    {
      status: 410,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
