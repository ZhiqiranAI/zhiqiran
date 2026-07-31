import type { GatewayDecision, GatewayValidationIssue } from "@zhiqiran/ai-command-gateway";
import type { RequestIdentity } from "@zhiqiran/auth/types";
import type {
  SkillExecutionResult,
  SkillRuntimeMetadata,
  SkillStreamEvent,
} from "@zhiqiran/skill-runtime/types";

import type { SkillAccessLevel } from "@/core/auth/permissions";

export type SkillCategory =
  | "writing"
  | "reading"
  | "planning"
  | "operations";

export interface SkillManifest {
  readonly id: string;
  readonly skillName: string;
  readonly title: string;
  readonly summary: string;
  readonly category: SkillCategory;
  readonly accessLevel: SkillAccessLevel;
  readonly status: "ready" | "preview" | "restricted";
  readonly highlights: readonly string[];
  readonly tags?: readonly string[];
  readonly sourceFormat?: "builtin" | "agent-skill";
  readonly compatibility?: readonly ("claude-code" | "codex")[];
  readonly inputExample?: Record<string, unknown>;
}

export interface SkillLaunchRequest {
  readonly skillId: string;
  readonly skillName: string;
  readonly input: Record<string, unknown>;
  readonly accessLevel: SkillAccessLevel;
}

export interface SkillLaunchPayload {
  readonly manifest: SkillManifest;
  readonly content: string;
  readonly metadata: SkillRuntimeMetadata;
}

export interface SkillCatalogResponse {
  readonly skills: readonly SkillManifest[];
}

export interface SkillLaunchResult {
  readonly status: "idle" | "running" | "success" | "error";
  readonly requestId?: string;
  readonly message?: string;
  readonly data?: SkillExecutionResult<SkillLaunchPayload>;
  readonly issues?: readonly GatewayValidationIssue[];
}

export interface SkillClientEventMap {
  readonly started: SkillStreamEvent;
  readonly completed: SkillExecutionResult<SkillLaunchPayload>;
  readonly failed: {
    readonly requestId: string;
    readonly message: string;
  };
}

export interface SkillClientContext {
  readonly identity: RequestIdentity;
}

export type SkillAccessDecision = GatewayDecision<SkillLaunchRequest>;

export type {
  SkillExecutionResult,
  SkillRuntimeMetadata,
  SkillStreamEvent,
};
