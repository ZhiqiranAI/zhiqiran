import type {
  AiCommandGateway,
  AiCommandValidator,
  CreateAiGatewayOptions,
  GatewayCommandDescriptor,
  GatewayCommandDescriptorResolver,
  GatewayDecision,
} from "../index";

import { createGatewayAuditAdapter } from "./audit-adapter";
import { dispatchGatewayBatch } from "./dispatch-batch";
import { createMemoryIdempotencyStore } from "./idempotency-store";

function fallbackDescribeCommand<TCommand>(command: TCommand): GatewayCommandDescriptor {
  if (typeof command !== "object" || command === null) {
    return {};
  }

  const value = command as Record<string, unknown>;
  return {
    commandId: typeof value.commandId === "string" ? value.commandId : undefined,
    sessionId: typeof value.sessionId === "string" ? value.sessionId : undefined,
    componentType:
      typeof value.componentType === "string" ? value.componentType : undefined,
    commandType:
      typeof value.type === "string"
        ? value.type
        : typeof value.commandType === "string"
          ? value.commandType
          : undefined,
    targetComponentId:
      typeof value.targetComponentId === "string"
        ? value.targetComponentId
        : undefined,
    idempotencyKey:
      typeof value.idempotencyKey === "string" ? value.idempotencyKey : undefined,
  };
}

function toExecutionFailureDecision<TCommand>(
  command: TCommand,
  error: Error,
): GatewayDecision<TCommand> {
  return {
    allowed: false,
    reason: error.message,
    issues: [
      {
        code: "runtime_execution_failed",
        message: `执行失败，已回滚：${error.message}`,
      },
    ],
    command,
  };
}

export function createAiCommandGateway<TCommand, TActor = unknown>(
  options: CreateAiGatewayOptions<string, string, TActor, TCommand> = {},
  validator?: AiCommandValidator<TCommand>,
): AiCommandGateway<TCommand, TActor> {
  if (!validator) {
    throw new Error("createAiCommandGateway requires a validator.");
  }

  const nowMs = options.nowMs ?? Date.now;
  const idempotencyStore =
    options.idempotencyStore ?? createMemoryIdempotencyStore({ nowMs });
  const describeCommand =
    options.describeCommand ??
    (fallbackDescribeCommand as GatewayCommandDescriptorResolver<TCommand>);
  const audit = createGatewayAuditAdapter(options, describeCommand);

  return {
    validate(command) {
      return validator.validate(command, "check");
    },
    dispatch(command, forward, context) {
      const decision = validator.validate(command, "consume");

      if (!decision.allowed || !decision.command) {
        audit.rejected(decision, context);
        return decision;
      }

      try {
        forward(decision.command);
      } catch (error) {
        const runtimeError =
          error instanceof Error ? error : new Error("ai command execution failed");
        const descriptor = describeCommand(decision.command);
        if (descriptor.idempotencyKey) {
          idempotencyStore.forget(descriptor.idempotencyKey);
        }
        const failureDecision = toExecutionFailureDecision(
          decision.command,
          runtimeError,
        );
        audit.executionFailed(decision.command, runtimeError, context);
        return failureDecision;
      }

      audit.accepted(decision.command, context);
      return decision;
    },
    dispatchBatch(commands, forward, context) {
      return dispatchGatewayBatch({
        commands,
        validator,
        forward,
        idempotencyStore,
        describeCommand,
        context,
        auditAccepted: audit.accepted,
        auditRejected: audit.rejected,
        auditExecutionFailed: audit.executionFailed,
      });
    },
  };
}

export const createMemoryAiCommandGateway = createAiCommandGateway;
