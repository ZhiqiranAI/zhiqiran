import {
  createAiCommandGateway,
  createMemoryIdempotencyStore,
  resolveGatewayPolicy,
  validateCommandAgainstPolicy,
  type GatewayPolicyCommandAdapter,
  type GatewayValidationIssue,
  type GatewayValidationMode,
  type ResolvedGatewayPolicy,
} from "@zhiqiran/ai-command-gateway";
import { DEFAULT_TEACHING_GATEWAY_POLICY } from "@zhiqiran/component-command-metadata";
import {
  teachingCommandEnvelopeSchema,
  type TeachingCommandEnvelope,
  type TeachingCommandType,
  type TeachingComponentType,
} from "@zhiqiran/protocol";
import { createMemoryTeachingRuntime } from "@zhiqiran/runtime-session";

import type {
  TeachingComponentHostDependencies,
  TeachingComponentHostDependencyFactoryOptions,
} from "./types/public-types";

const TEACHING_POLICY_ADAPTER: GatewayPolicyCommandAdapter<
  TeachingCommandEnvelope,
  TeachingCommandType,
  TeachingComponentType
> = {
  getComponentType(command) {
    return command.componentType;
  },
  getCommandType(command) {
    return command.type;
  },
  getTargetComponentId(command) {
    return command.targetComponentId;
  },
  getParams(command) {
    return command.params;
  },
  getTtlMs(command) {
    return command.ttlMs;
  },
};

function toDecision(
  issues: readonly GatewayValidationIssue[],
  command?: TeachingCommandEnvelope,
) {
  return {
    allowed: issues.length === 0,
    reason: issues[0]?.message,
    issues,
    command,
  };
}

function describeTeachingCommand(command: TeachingCommandEnvelope) {
  return {
    commandId: command.commandId,
    componentType: command.componentType,
    commandType: command.type,
    targetComponentId: command.targetComponentId,
    idempotencyKey: command.idempotencyKey,
    auditTargetType: "teaching-command",
    auditTargetId: command.targetComponentId,
  };
}

export function createMemoryTeachingComponentHostDependencies(
  options: TeachingComponentHostDependencyFactoryOptions,
): TeachingComponentHostDependencies {
  const runtimeSession = createMemoryTeachingRuntime({ now: options.now });
  const nowMs =
    options.gatewayOptions?.nowMs ??
    (() => Date.parse(options.now?.() ?? new Date().toISOString()));
  const idempotencyStore =
    options.gatewayOptions?.idempotencyStore ??
    createMemoryIdempotencyStore({ nowMs });
  const policy = resolveGatewayPolicy(
    options.gatewayOptions?.policy ?? DEFAULT_TEACHING_GATEWAY_POLICY,
  ) as ResolvedGatewayPolicy<TeachingCommandType, TeachingComponentType>;
  const validator = {
    validate(input: unknown, mode: GatewayValidationMode = "consume") {
      const parsed = teachingCommandEnvelopeSchema.safeParse(input);
      if (!parsed.success) {
        return toDecision(
          parsed.error.issues.map((issue) => ({
            code: "schema_invalid",
            path: issue.path.join("."),
            message: issue.message,
          })),
        );
      }

      const command = parsed.data as TeachingCommandEnvelope;
      const issues = validateCommandAgainstPolicy(
        command,
        policy,
        TEACHING_POLICY_ADAPTER,
      );

      if (mode === "consume" && idempotencyStore.has(command.idempotencyKey, nowMs())) {
        issues.push({
          code: "idempotency_conflict",
          path: "idempotencyKey",
          message: `幂等键 ${command.idempotencyKey} 已被消费。`,
        });
      }

      if (issues.length > 0) {
        return toDecision(issues, command);
      }

      if (mode === "consume") {
        idempotencyStore.remember(
          command.idempotencyKey,
          command.ttlMs ?? policy.maxTtlMs,
          nowMs(),
        );
      }

      return toDecision([], command);
    },
  };
  const gateway = createAiCommandGateway({
    ...options.gatewayOptions,
    policy: options.gatewayOptions?.policy ?? DEFAULT_TEACHING_GATEWAY_POLICY,
    auditLogger: options.gatewayOptions?.auditLogger ?? runtimeSession.auditLogger,
    nowMs,
    idempotencyStore,
    describeCommand: describeTeachingCommand,
  }, validator);

  return {
    gateway,
    auditLogger: runtimeSession.auditLogger,
    eventBus: runtimeSession.eventBus,
    sessionStore: runtimeSession.sessionStore,
  };
}
