import type {
  AiCommandValidator,
  ExecutionContext,
  GatewayAuditEvent,
  GatewayCommandDescriptorResolver,
  GatewayDecision,
  GatewayValidationIssue,
  IdempotencyStore,
} from "../index";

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
    ] satisfies readonly GatewayValidationIssue[],
    command,
  };
}

function forgetAcceptedCommands<TCommand>(
  acceptedCommands: readonly TCommand[],
  idempotencyStore: IdempotencyStore,
  describeCommand: GatewayCommandDescriptorResolver<TCommand>,
): void {
  for (const acceptedCommand of acceptedCommands) {
    const descriptor = describeCommand(acceptedCommand);
    if (descriptor.idempotencyKey) {
      idempotencyStore.forget(descriptor.idempotencyKey);
    }
  }
}

export interface DispatchBatchOptions<TCommand, TActor = unknown> {
  readonly commands: readonly unknown[];
  readonly validator: AiCommandValidator<TCommand>;
  readonly forward: (commands: readonly TCommand[]) => void;
  readonly idempotencyStore: IdempotencyStore;
  readonly describeCommand: GatewayCommandDescriptorResolver<TCommand>;
  readonly context?: ExecutionContext<TActor>;
  readonly auditAccepted: (
    command: TCommand,
    context?: ExecutionContext<TActor>,
  ) => void;
  readonly auditRejected: (
    decision: GatewayDecision<TCommand>,
    context?: ExecutionContext<TActor>,
  ) => void;
  readonly auditExecutionFailed: (
    command: TCommand,
    error: Error,
    context?: ExecutionContext<TActor>,
  ) => void;
}

export function dispatchGatewayBatch<TCommand, TActor = unknown>(
  options: DispatchBatchOptions<TCommand, TActor>,
): readonly GatewayDecision<TCommand>[] {
  const decisions: GatewayDecision<TCommand>[] = [];
  const acceptedCommands: TCommand[] = [];

  for (const command of options.commands) {
    const decision = options.validator.validate(command, "consume");
    decisions.push(decision);
    if (!decision.allowed || !decision.command) {
      forgetAcceptedCommands(
        acceptedCommands,
        options.idempotencyStore,
        options.describeCommand,
      );
      options.auditRejected(decision, options.context);
      return decisions;
    }
    acceptedCommands.push(decision.command);
  }

  try {
    options.forward(acceptedCommands);
  } catch (error) {
    const runtimeError =
      error instanceof Error ? error : new Error("ai command execution failed");
    forgetAcceptedCommands(
      acceptedCommands,
      options.idempotencyStore,
      options.describeCommand,
    );
    for (const acceptedCommand of acceptedCommands) {
      options.auditExecutionFailed(acceptedCommand, runtimeError, options.context);
    }
    return acceptedCommands.map((acceptedCommand) =>
      toExecutionFailureDecision(acceptedCommand, runtimeError),
    );
  }

  for (const acceptedCommand of acceptedCommands) {
    options.auditAccepted(acceptedCommand, options.context);
  }

  return decisions;
}

export function toGatewayAuditEvent<TCommand, TActor = unknown>(
  input: Omit<GatewayAuditEvent<TCommand, TActor>, "descriptor"> & {
    readonly descriptor: ReturnType<GatewayCommandDescriptorResolver<TCommand>>;
  },
): GatewayAuditEvent<TCommand, TActor> {
  return input;
}
