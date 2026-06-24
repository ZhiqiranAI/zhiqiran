import {
  createAiCommandGateway as createSharedAiCommandGateway,
  createMemoryIdempotencyStore,
  resolveGatewayPolicy,
  validateCommandAgainstPolicy,
  type GatewayPolicyCommandAdapter,
  type GatewayCommandDescriptor,
  type ResolvedGatewayPolicy,
} from "@zhiqiran/ai-command-gateway";
import {
  teachingCommandEnvelopeSchema,
  type TeachingCommandEnvelope,
  type TeachingCommandType,
  type TeachingComponentType,
} from "@zhiqiran/protocol";

import type {
  AiCommandGateway,
  AiCommandValidator,
  CreateAiGatewayOptions,
  GatewayDecision,
  GatewayValidationMode,
  GatewayValidationIssue,
} from "../types/public-types";

import { DEFAULT_GATEWAY_POLICY } from "./validator";

function toDecision(
  issues: readonly GatewayValidationIssue[],
  command?: TeachingCommandEnvelope,
): GatewayDecision<TeachingCommandEnvelope> {
  return {
    allowed: issues.length === 0,
    reason: issues[0]?.message,
    issues,
    command,
  };
}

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

function describeTeachingCommand(
  command: TeachingCommandEnvelope,
): GatewayCommandDescriptor {
  return {
    commandId: command.commandId,
    componentType: command.componentType,
    commandType: command.type,
    targetComponentId: command.targetComponentId,
    idempotencyKey: command.idempotencyKey,
    auditTargetType: "teaching-command",
  };
}

export function createAiCommandValidator(
  options: CreateAiGatewayOptions = {},
): AiCommandValidator {
  const policy = resolveGatewayPolicy(
    options.policy ?? DEFAULT_GATEWAY_POLICY,
  ) as ResolvedGatewayPolicy<TeachingCommandType, TeachingComponentType>;
  const nowMs = options.nowMs ?? Date.now;
  const idempotencyStore =
    options.idempotencyStore ?? createMemoryIdempotencyStore({ nowMs });

  return {
    validate(input, mode: GatewayValidationMode = "consume") {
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
}

export function createAiCommandGateway(
  options: CreateAiGatewayOptions = {},
  validator?: AiCommandValidator,
): AiCommandGateway {
  const nowMs = options.nowMs ?? Date.now;
  const idempotencyStore =
    options.idempotencyStore ?? createMemoryIdempotencyStore({ nowMs });
  const resolvedOptions: CreateAiGatewayOptions = {
    ...options,
    nowMs,
    idempotencyStore,
  };
  const resolvedValidator = validator ?? createAiCommandValidator(resolvedOptions);

  return createSharedAiCommandGateway(
    {
      ...resolvedOptions,
      describeCommand: describeTeachingCommand,
    },
    resolvedValidator,
  );
}

export const createMemoryAiCommandGateway = createAiCommandGateway;
