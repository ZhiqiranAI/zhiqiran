import type {
  CreateAiGatewayOptions,
  ExecutionContext,
  GatewayCommandDescriptor,
  GatewayCommandDescriptorResolver,
  GatewayDecision,
} from "../index";

function resolveDescriptor<TCommand>(
  command: TCommand,
  describeCommand: GatewayCommandDescriptorResolver<TCommand>,
): GatewayCommandDescriptor {
  return describeCommand(command);
}

function buildAuditContext<TActor>(
  descriptor: GatewayCommandDescriptor | undefined,
  context: ExecutionContext<TActor> | undefined,
  fallbackAction: string,
) {
  return {
    ...context,
    sessionId: context?.sessionId ?? descriptor?.sessionId,
    bizModule: context?.bizModule ?? "ai-command-gateway",
    action: context?.action ?? fallbackAction,
  } satisfies ExecutionContext<TActor>;
}

export function createGatewayAuditAdapter<TCommand, TActor = unknown>(
  options: CreateAiGatewayOptions<string, string, TActor, TCommand>,
  describeCommand: GatewayCommandDescriptorResolver<TCommand>,
) {
  function emit(
    level: "info" | "warn" | "error",
    message: string,
    action: string,
    input: {
      readonly command?: TCommand;
      readonly context?: ExecutionContext<TActor>;
      readonly decision?: GatewayDecision<TCommand>;
      readonly error?: Error;
      readonly extraContext?: Record<string, unknown>;
    },
  ) {
    const descriptor = input.command
      ? resolveDescriptor(input.command, describeCommand)
      : undefined;
    const auditContext = buildAuditContext(descriptor, input.context, action);
    const payload = {
      ...(auditContext.context ?? {}),
      ...(input.extraContext ?? {}),
      commandId: descriptor?.commandId,
      componentType: descriptor?.componentType,
      commandType: descriptor?.commandType,
      targetComponentId: descriptor?.targetComponentId,
      idempotencyKey: descriptor?.idempotencyKey,
      reason: input.error?.message ?? input.decision?.reason,
      issues: input.decision?.issues,
    };

    options.auditLogger?.[level](message, {
      ...auditContext,
      context: payload,
    });

    void options.gatewayAuditSink?.({
      level,
      message,
      action: auditContext.action ?? action,
      context: {
        ...auditContext,
        context: payload,
      },
      descriptor,
      decision: input.decision,
      command: input.command,
      error: input.error,
    });
  }

  return {
    accepted(command: TCommand, context?: ExecutionContext<TActor>) {
      emit("info", "accepted ai command", "dispatch", { command, context });
    },
    rejected(
      decision: GatewayDecision<TCommand>,
      context?: ExecutionContext<TActor>,
    ) {
      emit("warn", "rejected ai command", "reject", {
        command: decision.command,
        context,
        decision,
      });
    },
    executionFailed(
      command: TCommand,
      error: Error,
      context?: ExecutionContext<TActor>,
    ) {
      emit("error", "ai command execution rolled back", "rollback", {
        command,
        context,
        error,
      });
    },
  };
}
