import { z } from "zod";

import type {
  SkillDefinition,
  SkillInputSchema,
} from "@zhiqiran/skill-runtime/types";

export type ThirdPartySkillCategory =
  | "writing"
  | "reading"
  | "planning"
  | "operations";

export type ThirdPartySkillAccessLevel =
  | "public"
  | "authenticated"
  | "admin";

export type ThirdPartySkillStatus =
  | "ready"
  | "preview"
  | "restricted";

export interface ThirdPartySkillPackageManifest {
  readonly packageName: string;
  readonly version: string;
  readonly id: string;
  readonly skillName: string;
  readonly title: string;
  readonly summary: string;
  readonly description: string;
  readonly category: ThirdPartySkillCategory;
  readonly accessLevel: ThirdPartySkillAccessLevel;
  readonly status: ThirdPartySkillStatus;
  readonly highlights: readonly string[];
  readonly tags: readonly string[];
  readonly inputExample: Record<string, unknown>;
}

export const thirdPartySkillTemplateManifest: ThirdPartySkillPackageManifest = {
  packageName: "@zhiqiranxyz/skill-template",
  version: "0.1.0",
  id: "skill-template",
  skillName: "skill-template",
  title: "第三方 Skill 模板",
  summary: "用于演示第三方 Skill 在 zhiqiranxyz 中的标准接入方式。",
  description:
    "该模板包含主站登记元数据、输入 Schema、运行时定义、注册入口与测试基座。",
  category: "planning",
  accessLevel: "authenticated",
  status: "preview",
  highlights: ["标准包结构", "运行时校验", "可直接复制扩展"],
  tags: ["template", "third-party", "skill"],
  inputExample: {
    topic: "为新接入的 Notion Skill 生成上架说明",
    audience: "平台运营同学",
    goal: "给出可发布的 Skill 卡片文案与后续接入建议",
  },
};

export const thirdPartySkillTemplateInputSchema = z.object({
  topic: z.string().min(1, "topic 不能为空"),
  audience: z.string().min(1, "audience 不能为空"),
  goal: z.string().min(1, "goal 不能为空"),
});

export type ThirdPartySkillTemplateInput = z.infer<
  typeof thirdPartySkillTemplateInputSchema
>;

export interface ThirdPartySkillTemplateResult {
  readonly title: string;
  readonly content: string;
  readonly suggestions: readonly string[];
  readonly metadata: {
    readonly packagedBy: string;
    readonly packageVersion: string;
    readonly audience: string;
  };
}

export const thirdPartySkillTemplateDefinition: SkillDefinition<
  typeof thirdPartySkillTemplateInputSchema,
  ThirdPartySkillTemplateResult
> = {
  name: thirdPartySkillTemplateManifest.skillName,
  description: thirdPartySkillTemplateManifest.summary,
  inputSchema: thirdPartySkillTemplateInputSchema,
  async execute({ input }) {
    return {
      title: `${input.topic} - Skill 交付草案`,
      content: [
        `面向 ${input.audience}，建议将 ${input.topic} 作为独立 Skill 包接入 zhiqiranxyz。`,
        `当前目标是：${input.goal}。`,
        "优先完成 manifest 注册、输入校验、权限映射与主站入口联动。",
      ].join("\n"),
      suggestions: [
        "将当前模板复制为新的 packages/skill-<name> 包",
        "补充真实 execute 逻辑，并接入共享运行时 Provider",
        "在 apps/www 中登记 catalog 和交互入口",
      ],
      metadata: {
        packagedBy: thirdPartySkillTemplateManifest.packageName,
        packageVersion: thirdPartySkillTemplateManifest.version,
        audience: input.audience,
      },
    };
  },
};

export interface SkillRuntimeRegistrar {
  register<TSchema extends SkillInputSchema, TResult>(
    definition: SkillDefinition<TSchema, TResult>,
  ): SkillDefinition<TSchema, TResult>;
}

export function registerThirdPartySkillTemplate(
  registrar: SkillRuntimeRegistrar,
) {
  return registrar.register(thirdPartySkillTemplateDefinition);
}
