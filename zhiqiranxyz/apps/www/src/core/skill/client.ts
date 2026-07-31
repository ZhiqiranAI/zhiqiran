import type { GatewayValidationIssue } from "@zhiqiran/ai-command-gateway";

import { canAccessLevel } from "@/core/auth/permissions";
import { runtimeEnv } from "@/core/config/runtime-env";
import { useAppStore } from "@/core/state/app-store";

import type {
  SkillAccessDecision,
  SkillClientContext,
  SkillClientEventMap,
  SkillExecutionResult,
  SkillLaunchPayload,
  SkillLaunchRequest,
  SkillLaunchResult,
  SkillManifest,
  SkillStreamEvent,
} from "./types";

function createRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }

  return `skill_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getSkillManifest(skillId: string): SkillManifest | null {
  return useAppStore.getState().availableSkills.find((item) => item.id === skillId) ?? null;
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

async function runMockSkill(
  manifest: SkillManifest,
  requestId: string,
): Promise<SkillExecutionResult<SkillLaunchPayload>> {
  await new Promise((resolve) => {
    window.setTimeout(resolve, 280);
  });

  return {
    requestId,
    skillName: manifest.skillName,
    attempts: 1,
    durationMs: 280,
    model: {
      provider: "openai",
      providerName: "shared-runtime-contract",
      model: "frontend-demo",
    },
    result: {
      manifest,
      content: `${manifest.title} 已通过主站基座完成一次统一调度。这里展示的是前端基座与 shared 运行时契约对齐后的模拟结果，可直接替换为真实 Skill 服务响应。`,
      metadata: {
        source: "www-skill-client",
        category: manifest.category,
      },
    },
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

  private emit<TKey extends keyof SkillClientEventMap>(
    type: TKey,
    payload: SkillClientEventMap[TKey],
  ) {
    this.eventTarget.dispatchEvent(new CustomEvent(type, { detail: payload }));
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
    if (!decision.allowed || !decision.command) {
      return {
        status: "error",
        message: decision.reason,
        issues: decision.issues,
      };
    }

    const manifest = getSkillManifest(request.skillId);
    if (!manifest) {
      return {
        status: "error",
        message: "Skill 配置缺失。",
      };
    }

    const requestId = createRequestId();
    const startedEvent: SkillStreamEvent = {
      type: "start",
      requestId,
      skillName: manifest.skillName,
      timestamp: new Date().toISOString(),
      data: {
        category: manifest.category,
        accessLevel: manifest.accessLevel,
      },
    };
    this.emit("started", startedEvent);

    try {
      let data: SkillExecutionResult<SkillLaunchPayload>;

      if (manifest.sourceFormat === "agent-skill") {
        const response = await fetch("/api/skills/launch", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            skillId: manifest.id,
            input: request.input,
          }),
        });

        if (!response.ok) {
          throw new Error("兼容 Skill 调用失败。");
        }

        data = (await response.json()) as SkillExecutionResult<SkillLaunchPayload>;
      } else if (runtimeEnv.skillApiBaseUrl) {
        const response = await fetch(`${runtimeEnv.skillApiBaseUrl}/${manifest.skillName}`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({
            input: request.input,
            requestId,
          }),
        });

        if (!response.ok) {
          throw new Error("Skill 服务调用失败。");
        }

        data = (await response.json()) as SkillExecutionResult<SkillLaunchPayload>;
      } else {
        data = await runMockSkill(manifest, requestId);
      }

      this.emit("completed", data);
      return {
        status: "success",
        requestId,
        message: "Skill 已成功启动。",
        data,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Skill 调用过程中发生未知错误。";
      this.emit("failed", {
        requestId,
        message,
      });
      return {
        status: "error",
        requestId,
        message,
      };
    }
  }
}

export const skillClient = new SkillClient();
