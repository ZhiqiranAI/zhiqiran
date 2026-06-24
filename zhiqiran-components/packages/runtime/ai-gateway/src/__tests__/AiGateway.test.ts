import { describe, expect, it } from "vitest";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  type TeachingActor,
} from "@zhiqiran/protocol";
import { createMemoryAuditLogger } from "@zhiqiran/observability";
import { basicCanvasRuntimeModule, createRuntimeEngine } from "@zhiqiran/runtime-core";

import {
  DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
  DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
  DEFAULT_TEACHING_GATEWAY_POLICY,
} from "@zhiqiran/component-command-metadata";
import {
  createAiCommandGateway,
  createAiCommandValidator,
  createAiGatewayDescriptor,
} from "../index";

describe("AiGateway", () => {
  it("describes the default validation policy", () => {
    expect(createAiGatewayDescriptor(DEFAULT_TEACHING_GATEWAY_POLICY)).toEqual({
      componentCount: new Set(
        DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER
          .listCommandMetadata()
          .map((item: { componentType?: string }) => item.componentType),
      ).size,
      boundedCommandCount:
        DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER.listBoundaryRules().length,
    });
  });

  it("accepts legal runtime commands and forwards them", () => {
    const engine = createRuntimeEngine(basicCanvasRuntimeModule);
    const auditLogger = createMemoryAuditLogger<TeachingActor>({
      now: () => "2026-06-17T10:00:00.000Z",
    });
    const gateway = createAiCommandGateway({
      auditLogger,
      nowMs: () => 1_000,
    });

    const decision = gateway.dispatch(
      {
        commandId: "cmd-1",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 1024, height: 540 },
        idempotencyKey: "lesson-1:cmd-1",
        ttlMs: 5_000,
      },
      (command) => {
        engine.executeCommands([command as Parameters<typeof engine.executeCommands>[0][number]]);
      },
      {
        requestId: "req-1",
        sessionId: "session-1",
        userId: "teacher-1",
      },
    );

    expect(decision.allowed).toBe(true);
    expect(engine.sceneStore.getState().canvas.width).toBe(1024);
    expect(auditLogger.list()[0]).toMatchObject({
      level: "info",
      requestId: "req-1",
      sessionId: "session-1",
      action: "dispatch",
    });
  });

  it("rejects malformed and duplicate commands", () => {
    const validator = createAiCommandValidator({
      nowMs: () => 10_000,
    });

    expect(
      validator.validate({
        commandId: "",
      }),
    ).toMatchObject({
      allowed: false,
      reason: expect.any(String),
    });

    const firstDecision = validator.validate({
      commandId: "cmd-2",
      targetComponentId: "demo-math-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 900, height: 500 },
      idempotencyKey: "lesson-1:cmd-2",
    });
    const duplicateDecision = validator.validate({
      commandId: "cmd-3",
      targetComponentId: "demo-math-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 920, height: 520 },
      idempotencyKey: "lesson-1:cmd-2",
    });

    expect(firstDecision.allowed).toBe(true);
    expect(duplicateDecision).toMatchObject({
      allowed: false,
      issues: [expect.objectContaining({ code: "idempotency_conflict" })],
    });
  });

  it("uses validate as non-consuming preview and consumes idempotency only on dispatch", () => {
    const gateway = createAiCommandGateway({
      nowMs: () => 12_000,
    });

    const previewCommand = {
      commandId: "cmd-preview-1",
      targetComponentId: "demo-math-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 960, height: 540 },
      idempotencyKey: "lesson-1:cmd-preview-1",
    };

    expect(gateway.validate(previewCommand).allowed).toBe(true);
    expect(gateway.validate(previewCommand).allowed).toBe(true);
    expect(gateway.dispatch(previewCommand, () => undefined).allowed).toBe(true);
    expect(gateway.dispatch(previewCommand, () => undefined)).toMatchObject({
      allowed: false,
      issues: [expect.objectContaining({ code: "idempotency_conflict" })],
    });
  });

  it("rejects commands outside whitelist or parameter boundaries", () => {
    const validator = createAiCommandValidator({
      nowMs: () => 20_000,
    });

    const targetRejected = validator.validate({
      commandId: "cmd-4",
      targetComponentId: "unknown-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 900, height: 500 },
      idempotencyKey: "lesson-1:cmd-4",
    });

    const boundaryRejected = validator.validate({
      commandId: "cmd-5",
      targetComponentId: "demo-math-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 10_000, height: 10 },
      idempotencyKey: "lesson-1:cmd-5",
    });

    expect(targetRejected.issues).toContainEqual(
      expect.objectContaining({ code: "target_not_allowed" }),
    );
    expect(boundaryRejected.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "width" }),
        expect.objectContaining({ path: "height" }),
      ]),
    );
  });

  it("accepts advanced function plotter commands within declared boundaries", () => {
    const validator = createAiCommandValidator({
      nowMs: () => 40_000,
    });

    const decision = validator.validate({
      commandId: "cmd-advanced-1",
      targetComponentId: "demo-function-plotter",
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
      type: FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
      params: {
        referenceLineId: "secant-1",
        functionId: "linear-main",
        x1: -2,
        x2: 3,
      },
      idempotencyKey: "lesson-1:cmd-advanced-1",
    });

    expect(decision).toMatchObject({
      allowed: true,
      issues: [],
    });
  });

  it("writes rejection audits and blocks runtime dispatch", () => {
    const engine = createRuntimeEngine(basicCanvasRuntimeModule);
    const auditLogger = createMemoryAuditLogger<TeachingActor>({
      now: () => "2026-06-17T10:00:00.000Z",
    });
    const gateway = createAiCommandGateway({
      auditLogger,
      nowMs: () => 30_000,
    });

    const decision = gateway.dispatch(
      {
        commandId: "cmd-6",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 9_999, height: 20 },
        idempotencyKey: "lesson-1:cmd-6",
      },
      (command) => {
        engine.executeCommands([command as Parameters<typeof engine.executeCommands>[0][number]]);
      },
      {
        requestId: "req-6",
        sessionId: "session-1",
      },
    );

    expect(decision.allowed).toBe(false);
    expect(engine.sceneStore.getState().canvas.width).toBe(920);
    expect(auditLogger.list()[0]).toMatchObject({
      level: "warn",
      requestId: "req-6",
      sessionId: "session-1",
      action: "reject",
    });
  });

  it("releases idempotency keys when runtime execution fails and rolls back", () => {
    const gateway = createAiCommandGateway({
      nowMs: () => 50_000,
    });

    const command = {
      commandId: "cmd-runtime-fail-1",
      targetComponentId: "demo-math-canvas",
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      params: { width: 980, height: 560 },
      idempotencyKey: "lesson-1:cmd-runtime-fail-1",
    };

    const failedDecision = gateway.dispatch(command, () => {
      throw new Error("runtime exploded");
    });
    expect(failedDecision).toMatchObject({
      allowed: false,
      issues: [expect.objectContaining({ code: "runtime_execution_failed" })],
    });

    const retryDecision = gateway.dispatch(command, () => undefined);
    expect(retryDecision.allowed).toBe(true);
  });
});
