import { describe, expect, it } from "vitest";

import { createMemoryAuditLogger } from "../observability/memory-audit-logger";

import {
  createAiCommandGateway,
  createMemoryIdempotencyStore,
  resolveGatewayPolicy,
  validateCommandAgainstPolicy,
  type AiCommandValidator,
  type GatewayDecision,
  type GatewayPolicy,
  type GatewayPolicyCommandAdapter,
} from "./index";

interface TestCommand {
  readonly commandId: string;
  readonly componentType: "graph";
  readonly type: "resize";
  readonly targetComponentId: string;
  readonly params: {
    readonly width: number;
    readonly height: number;
  };
  readonly idempotencyKey: string;
  readonly ttlMs?: number;
}

const TEST_POLICY: GatewayPolicy<"resize", "graph"> = {
  maxTtlMs: 60_000,
  metadataProvider: {
    listCommandMetadata() {
      return [
        {
          componentType: "graph",
          commandType: "resize",
          allowedTargets: ["graph-1"],
        },
      ] as const;
    },
  },
  boundaryRuleProvider: {
    listBoundaryRules() {
      return [
        {
          componentType: "graph",
          commandType: "resize",
          paramPath: "width",
          kind: "number",
          min: 200,
          max: 1200,
          required: true,
        },
        {
          componentType: "graph",
          commandType: "resize",
          paramPath: "height",
          kind: "number",
          min: 200,
          max: 800,
          required: true,
        },
      ] as const;
    },
  },
};

const TEST_POLICY_ADAPTER: GatewayPolicyCommandAdapter<
  TestCommand,
  "resize",
  "graph"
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
  issues: readonly { code: string; message: string; path?: string }[],
  command?: TestCommand,
): GatewayDecision<TestCommand> {
  return {
    allowed: issues.length === 0,
    reason: issues[0]?.message,
    issues,
    command,
  };
}

function createTestValidator(
  nowMs: () => number,
  idempotencyStore = createMemoryIdempotencyStore({ nowMs }),
): AiCommandValidator<TestCommand> {
  const policy = resolveGatewayPolicy(TEST_POLICY);

  return {
    validate(command, mode = "consume") {
      if (
        typeof command !== "object" ||
        command === null ||
        typeof (command as Record<string, unknown>).commandId !== "string"
      ) {
        return toDecision([
          {
            code: "schema_invalid",
            message: "commandId is required",
            path: "commandId",
          },
        ]);
      }

      const resolvedCommand = command as TestCommand;
      const issues = validateCommandAgainstPolicy(
        resolvedCommand,
        policy,
        TEST_POLICY_ADAPTER,
      );

      if (
        mode === "consume" &&
        idempotencyStore.has(resolvedCommand.idempotencyKey, nowMs())
      ) {
        issues.push({
          code: "idempotency_conflict",
          message: `幂等键 ${resolvedCommand.idempotencyKey} 已被消费。`,
          path: "idempotencyKey",
        });
      }

      if (issues.length > 0) {
        return toDecision(issues, resolvedCommand);
      }

      if (mode === "consume") {
        idempotencyStore.remember(
          resolvedCommand.idempotencyKey,
          resolvedCommand.ttlMs ?? TEST_POLICY.maxTtlMs,
          nowMs(),
        );
      }

      return toDecision([], resolvedCommand);
    },
  };
}

describe("shared ai-command-gateway", () => {
  it("independently validates and dispatches accepted commands", () => {
    const auditLogger = createMemoryAuditLogger();
    const validator = createTestValidator(() => 1_000);
    const gateway = createAiCommandGateway(
      {
        auditLogger,
        describeCommand(command: TestCommand) {
          return {
            commandId: command.commandId,
            componentType: command.componentType,
            commandType: command.type,
            targetComponentId: command.targetComponentId,
            idempotencyKey: command.idempotencyKey,
          };
        },
      },
      validator,
    );

    const accepted: TestCommand[] = [];
    const decision = gateway.dispatch(
      {
        commandId: "cmd-1",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 800, height: 400 },
        idempotencyKey: "k-1",
      },
      (command) => {
        accepted.push(command);
      },
      {
        requestId: "req-1",
        sessionId: "session-1",
      },
    );

    expect(gateway.validate(accepted[0]).allowed).toBe(true);
    expect(decision.allowed).toBe(true);
    expect(accepted).toHaveLength(1);
    expect(auditLogger.list()[0]).toMatchObject({
      level: "info",
      action: "dispatch",
      sessionId: "session-1",
    });
  });

  it("does not fall back to commandId when sessionId is missing", () => {
    const auditLogger = createMemoryAuditLogger();
    const validator = createTestValidator(() => 1_500);
    const gateway = createAiCommandGateway(
      {
        auditLogger,
        describeCommand(command: TestCommand) {
          return {
            commandId: command.commandId,
            componentType: command.componentType,
            commandType: command.type,
            targetComponentId: command.targetComponentId,
            idempotencyKey: command.idempotencyKey,
          };
        },
      },
      validator,
    );

    gateway.dispatch(
      {
        commandId: "cmd-no-session",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 320, height: 200 },
        idempotencyKey: "k-no-session",
      },
      () => undefined,
    );

    expect(auditLogger.list()[0]).toMatchObject({
      level: "info",
      sessionId: undefined,
    });
  });

  it("consumes idempotency keys on success and releases them on failure", () => {
    const nowMs = () => 2_000;
    const idempotencyStore = createMemoryIdempotencyStore({ nowMs });
    const validator = createTestValidator(nowMs, idempotencyStore);
    const gateway = createAiCommandGateway(
      {
        idempotencyStore,
        describeCommand(command: TestCommand) {
          return { idempotencyKey: command.idempotencyKey };
        },
      },
      validator,
    );
    const command: TestCommand = {
      commandId: "cmd-2",
      componentType: "graph",
      type: "resize",
      targetComponentId: "graph-1",
      params: { width: 600, height: 300 },
      idempotencyKey: "k-2",
    };

    expect(gateway.dispatch(command, () => undefined).allowed).toBe(true);
    expect(gateway.dispatch(command, () => undefined)).toMatchObject({
      allowed: false,
      issues: [expect.objectContaining({ code: "idempotency_conflict" })],
    });

    const failedCommand: TestCommand = {
      ...command,
      commandId: "cmd-3",
      idempotencyKey: "k-3",
    };
    expect(
      gateway.dispatch(failedCommand, () => {
        throw new Error("boom");
      }),
    ).toMatchObject({
      allowed: false,
      issues: [expect.objectContaining({ code: "runtime_execution_failed" })],
    });
    expect(gateway.dispatch(failedCommand, () => undefined).allowed).toBe(true);
  });

  it("produces unified audits for rejection, execution failure and duplicate commands", () => {
    const auditLogger = createMemoryAuditLogger();
    const validator = createTestValidator(() => 3_000);
    const gateway = createAiCommandGateway(
      {
        auditLogger,
        describeCommand(command: TestCommand) {
          return {
            commandId: command.commandId,
            componentType: command.componentType,
            commandType: command.type,
            targetComponentId: command.targetComponentId,
            idempotencyKey: command.idempotencyKey,
          };
        },
      },
      validator,
    );

    gateway.dispatch(
      {
        commandId: "cmd-bad",
        componentType: "graph",
        type: "resize",
        targetComponentId: "unknown",
        params: { width: 100, height: 100 },
        idempotencyKey: "k-bad",
      },
      () => undefined,
    );
    gateway.dispatch(
      {
        commandId: "cmd-fail",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 500, height: 300 },
        idempotencyKey: "k-fail",
      },
      () => {
        throw new Error("runtime failed");
      },
    );
    gateway.dispatch(
      {
        commandId: "cmd-dup-1",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 500, height: 300 },
        idempotencyKey: "k-dup",
      },
      () => undefined,
    );
    gateway.dispatch(
      {
        commandId: "cmd-dup-2",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 500, height: 300 },
        idempotencyKey: "k-dup",
      },
      () => undefined,
    );

    expect(auditLogger.list().map((record) => record.level)).toEqual([
      "warn",
      "error",
      "info",
      "warn",
    ]);
  });

  it("dispatches batches and releases previously consumed keys when batch execution fails", () => {
    const nowMs = () => 4_000;
    const idempotencyStore = createMemoryIdempotencyStore({ nowMs });
    const validator = createTestValidator(nowMs, idempotencyStore);
    const gateway = createAiCommandGateway(
      {
        idempotencyStore,
        describeCommand(command: TestCommand) {
          return { idempotencyKey: command.idempotencyKey };
        },
      },
      validator,
    );
    const batch = [
      {
        commandId: "cmd-b1",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 500, height: 300 },
        idempotencyKey: "k-b1",
      },
      {
        commandId: "cmd-b2",
        componentType: "graph",
        type: "resize",
        targetComponentId: "graph-1",
        params: { width: 600, height: 300 },
        idempotencyKey: "k-b2",
      },
    ] satisfies readonly TestCommand[];

    expect(
      gateway.dispatchBatch(batch, () => {
        throw new Error("batch failed");
      }),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ allowed: false }),
        expect.objectContaining({ allowed: false }),
      ]),
    );

    expect(
      gateway.dispatchBatch(batch, () => undefined).every((decision) => decision.allowed),
    ).toBe(true);
  });
});
