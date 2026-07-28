import { describe, expect, it } from "vitest";

import { createSkillRuntime } from "@zhiqiran/skill-runtime";

import {
  registerThirdPartySkillTemplate,
  thirdPartySkillTemplateDefinition,
  thirdPartySkillTemplateManifest,
} from "./index";

describe("@zhiqiranxyz/skill-template", () => {
  it("exports a manifest aligned with the main site catalog shape", () => {
    expect(thirdPartySkillTemplateManifest).toMatchObject({
      packageName: "@zhiqiranxyz/skill-template",
      skillName: "skill-template",
      category: "planning",
      accessLevel: "authenticated",
      status: "preview",
    });
    expect(thirdPartySkillTemplateManifest.highlights.length).toBeGreaterThan(0);
  });

  it("registers into the shared skill runtime and executes successfully", async () => {
    const runtime = createSkillRuntime();
    registerThirdPartySkillTemplate(runtime);
    await runtime.initialize(thirdPartySkillTemplateDefinition.name);

    const result = await runtime.execute(thirdPartySkillTemplateDefinition.name, {
      topic: "接入第三方研究助手",
      audience: "平台管理员",
      goal: "生成上架说明和接入清单",
    });

    expect(result.skillName).toBe("skill-template");
    expect(result.result.title).toContain("接入第三方研究助手");
    expect(result.result.content).toContain("平台管理员");
    expect(result.result.suggestions).toContain(
      "将当前模板复制为新的 packages/skill-<name> 包",
    );
    expect(result.result.metadata.packagedBy).toBe(
      "@zhiqiranxyz/skill-template",
    );
  });
});
