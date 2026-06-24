import { describe, expect, it } from "vitest";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  type TeachingComponent,
} from "@zhiqiran/protocol";
import { basicCanvasRuntimeModule } from "@zhiqiran/runtime-core";
import { queryTeachingReplayRecord } from "@zhiqiran/server-core";
import { createMemoryTeachingComponentHostDependencies } from "../memory";

import {
  createComponentKitDescriptor,
  createTeachingComponentHost,
  createTeachingComponentTemplate,
} from "../index";

const components: TeachingComponent[] = [
  {
    id: "canvas-shell",
    type: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    schemaVersion: "1.0.0",
    renderProps: {
      width: 920,
      height: 520,
    },
  },
];

describe("ComponentKit", () => {
  it("enforces lifecycle constraints and executes through the shared runtime", () => {
    const dependencies = createMemoryTeachingComponentHostDependencies({
      sessionId: "lesson-1",
      requestId: "request-1",
      lessonId: "lesson-1",
      userId: "teacher-1",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
      sceneType: basicCanvasRuntimeModule.sceneType,
    });
    const host = createTeachingComponentHost({
      module: basicCanvasRuntimeModule,
      components,
      dependencies,
      sessionId: "lesson-1",
      requestId: "request-1",
      lessonId: "lesson-1",
      userId: "teacher-1",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
    });

    expect(() =>
      host.execute([
        {
          commandId: "cmd-1",
          targetComponentId: "demo-math-canvas",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 1000, height: 560 },
          idempotencyKey: "cmd-1",
        },
      ]),
    ).toThrow("组件宿主尚未挂载");

    host.mount();
    host.focus("annotation-1");

    const result = host.execute([
      {
        commandId: "cmd-1",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 1000, height: 560 },
        idempotencyKey: "cmd-1",
      },
      {
        commandId: "cmd-2",
        targetComponentId: "demo-annotation-layer",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
        type: BASIC_CANVAS_COMMAND_TYPES.showHintBubble,
        params: {
          annotation: {
            id: "hint-1",
            type: "bubble",
            position: { x: 1, y: 2 },
            text: "观察函数截距",
          },
        },
        idempotencyKey: "cmd-2",
      },
    ]);

    expect(result.state.canvas.width).toBe(1000);
    expect(result.events).toHaveLength(2);
    expect(
      result.events.every(
        (event) =>
          event.payload.requestId === "request-1" &&
          event.payload.lessonId === "lesson-1" &&
          event.payload.userId === "teacher-1",
      ),
    ).toBe(true);
    expect(host.getDependencies()).toBe(dependencies);
    expect(dependencies.eventBus.getHistory()).toHaveLength(2);
    expect(dependencies.auditLogger.list()).toHaveLength(3);
    expect(
      dependencies.auditLogger.list().every((record) => (
        record.requestId === "request-1" &&
        record.userId === "teacher-1" &&
        record.context?.lessonId === "lesson-1"
      )),
    ).toBe(true);
    expect(
      queryTeachingReplayRecord({
        eventBus: dependencies.eventBus,
        auditLogger: dependencies.auditLogger,
        sessionStore: dependencies.sessionStore,
      }, {
        sessionId: "lesson-1",
        requestId: "request-1",
        lessonId: "lesson-1",
        userId: "teacher-1",
      }),
    ).toMatchObject({
      sessions: [expect.objectContaining({ sessionId: "lesson-1", lessonId: "lesson-1" })],
      events: expect.arrayContaining([
        expect.objectContaining({
          payload: expect.objectContaining({
            requestId: "request-1",
            lessonId: "lesson-1",
            userId: "teacher-1",
          }),
        }),
      ]),
      audits: expect.arrayContaining([
        expect.objectContaining({
          requestId: "request-1",
          userId: "teacher-1",
          context: expect.objectContaining({
            lessonId: "lesson-1",
          }),
        }),
      ]),
    });
    expect(host.getFocusedElementId()).toBe("annotation-1");
    expect(createComponentKitDescriptor(host)).toEqual({
      mounted: true,
      interactive: true,
      componentCount: 1,
      eventCount: 2,
      auditCount: 3,
    });
  });

  it("validates commands before dispatch and exposes reusable templates", () => {
    const template = createTeachingComponentTemplate({
      module: basicCanvasRuntimeModule,
      components,
      createHostDependencies: createMemoryTeachingComponentHostDependencies,
    });
    const host = template.createHost({
      sessionId: "lesson-2",
    });

    host.mount();

    const decisions = host.validate([
      {
        commandId: "cmd-3",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 4097, height: 100 },
        idempotencyKey: "cmd-3",
      },
    ]);

    expect(template.sceneType).toBe("basic-canvas");
    expect(decisions[0]).toMatchObject({
      allowed: false,
      issues: expect.arrayContaining([
        expect.objectContaining({ path: "width" }),
        expect.objectContaining({ path: "height" }),
      ]),
    });
    expect(() =>
      host.execute([
        {
          commandId: "cmd-4",
          targetComponentId: "demo-math-canvas",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 4097, height: 100 },
          idempotencyKey: "cmd-4",
        },
      ]),
    ).toThrow("参数 width 超出允许范围");
  });

  it("rolls back failed host batches and allows retry with the same idempotency key", () => {
    const host = createTeachingComponentHost({
      module: basicCanvasRuntimeModule,
      components,
      dependencies: createMemoryTeachingComponentHostDependencies({
        sessionId: "lesson-rollback",
        sceneType: basicCanvasRuntimeModule.sceneType,
      }),
      sessionId: "lesson-rollback",
    });

    host.mount();

    expect(() =>
      host.execute([
        {
          commandId: "cmd-rb-1",
          targetComponentId: "demo-math-canvas",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 980, height: 560 },
          idempotencyKey: "cmd-rb-1",
        },
        {
          commandId: "cmd-rb-2",
          targetComponentId: "demo-math-viewport",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
          type: BASIC_CANVAS_COMMAND_TYPES.followElement,
          params: { elementId: "missing-element" },
          idempotencyKey: "cmd-rb-2",
        },
      ]),
    ).toThrow("已回滚");

    expect(host.getState().canvas.width).toBe(920);
    expect(
      host.getDependencies().eventBus.getHistory().map((event) => event.eventType),
    ).toEqual(["runtime.command.rolled_back"]);

    const retryResult = host.execute([
      {
        commandId: "cmd-rb-1-retry",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 980, height: 560 },
        idempotencyKey: "cmd-rb-1",
      },
    ]);

    expect(retryResult.state.canvas.width).toBe(980);
  });
});
