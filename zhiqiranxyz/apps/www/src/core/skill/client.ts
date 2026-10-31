import type { GatewayValidationIssue } from "@zhiqiran/ai-command-gateway";

import { canAccessLevel } from "@/core/auth/permissions";
import { useAppStore } from "@/core/state/app-store";

import type {
  SkillAccessDecision,
  SkillClientContext,
  SkillClientEventMap,
  SkillLaunchRequest,
  SkillLaunchResult,
  SkillManifest,
} from "./types";

function getSkillManifest(skillId: string): SkillManifest | null {
  return (
    useAppStore
      .getState()
      .availableSkills.find((item) => item.id === skillId) ?? null
  );
}

function createDeniedDecision(
  request: SkillLaunchRequest,
  issue: GatewayValidationIssue,
): SkillAccessDecision {
  return {
    allowed: false,
    reason: issue.message,
    issues: [issue],
    command: request,
  };
}

export class SkillClient {
  private readonly eventTarget = new EventTarget();

  on<TKey extends keyof SkillClientEventMap>(
    type: TKey,
    listener: (payload: SkillClientEventMap[TKey]) => void,
  ) {
    const handler = (event: Event) => {
      const payload = (event as CustomEvent<SkillClientEventMap[TKey]>).detail;
      listener(payload);
    };

    this.eventTarget.addEventListener(type, handler);
    return () => this.eventTarget.removeEventListener(type, handler);
  }

  validateAccess(
    request: SkillLaunchRequest,
    context: SkillClientContext,
  ): SkillAccessDecision {
    const manifest = getSkillManifest(request.skillId);
    if (!manifest) {
      return createDeniedDecision(request, {
        code: "schema_invalid",
        message: "未找到目标 Skill 配置。",
      });
    }

    if (!canAccessLevel(context.identity, manifest.accessLevel)) {
      return createDeniedDecision(request, {
        code: "command_not_allowed",
        message: "当前身份无权访问该 Skill。",
      });
    }

    return {
      allowed: true,
      issues: [],
      command: request,
    };
  }

  async launch(
    request: SkillLaunchRequest,
    context: SkillClientContext,
  ): Promise<SkillLaunchResult> {
    const decision = this.validateAccess(request, context);
    return {
      status: "error",
      message: decision.allowed
        ? "工具执行已迁移，请从工具目录进入。"
        : decision.reason,
      issues: decision.issues,
    };
  }
}
export const skillClient = new SkillClient();
