import { afterEach, describe, expect, it } from "vitest";
import { createElement } from "react";
import { cleanup, render } from "@testing-library/react";

import { createTeachingComponentTemplate } from "@zhiqiran/component-kit";
import { createMemoryTeachingComponentHostDependencies } from "@zhiqiran/component-kit/memory";
import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  type TeachingComponent,
} from "@zhiqiran/protocol";
import { basicCanvasRuntimeModule } from "@zhiqiran/runtime-core";

import {
  CanvasPlaygroundPreview,
  FunctionPlaygroundPreview,
  GeometryPlaygroundPreview,
  createPlaygroundAppRuntime,
  createPlaygroundController,
  playgroundScenePresets,
} from "../src";
import type { RuntimeCommandLike } from "@zhiqiran/runtime-core";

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
  {
    id: "annotation-shell",
    type: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
    schemaVersion: "1.0.0",
    renderProps: {
      annotations: [],
    },
  },
];

afterEach(() => {
  cleanup();
});

describe("Playground base", () => {
  it("runs command json, exports config and replays fixtures through the shared host", () => {
    const template = createTeachingComponentTemplate({
      module: basicCanvasRuntimeModule,
      components,
      createHostDependencies: createMemoryTeachingComponentHostDependencies,
    });
    const controller = createPlaygroundController({
      sceneId: "basic-canvas-playground",
      title: "Basic Canvas Playground",
      template,
      componentOrder: [
        BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
      ],
      createCommandTemplate(componentType) {
        if (componentType === BASIC_CANVAS_COMPONENT_TYPES.annotationLayer) {
          return [
            {
              commandId: "template-annotation",
              targetComponentId: "demo-annotation-layer",
              componentType,
              type: BASIC_CANVAS_COMMAND_TYPES.showHintBubble,
              params: {
                annotation: {
                  id: "hint-template",
                  type: "bubble",
                  position: { x: 1, y: 2 },
                  text: "模板命令",
                },
              },
              idempotencyKey: "template-annotation",
            },
          ] as const;
        }

        return [
          {
            commandId: "template-canvas",
            targetComponentId: "demo-math-canvas",
            componentType,
            type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
            params: { width: 960, height: 540 },
            idempotencyKey: "template-canvas",
          },
        ] as const;
      },
      fixtures: [
        {
          fixtureId: "fixture-canvas",
          title: "canvas fixture",
          sceneType: "basic-canvas",
          sessionId: "fixture-session",
          actor: {
            actorId: "teacher-1",
            actorType: "teacher",
          },
          commands: [
            {
              commandId: "fixture-canvas-1",
              targetComponentId: "demo-math-canvas",
              componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
              type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
              params: { width: 1100, height: 600 },
              idempotencyKey: "fixture-canvas-1",
            },
          ],
        },
      ],
    });

    controller.mount();
    controller.setCommandJson(
      JSON.stringify(
        [
          {
            commandId: "playground-cmd-1",
            targetComponentId: "demo-math-canvas",
            componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
            type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
            params: { width: 1000, height: 560 },
            idempotencyKey: "playground-cmd-1",
          },
        ],
        null,
        2,
      ),
    );

    const afterCommand = controller.runCommandJson();
    controller.setActiveComponent(BASIC_CANVAS_COMPONENT_TYPES.annotationLayer);
    const annotationTemplate = controller.getState().commandPanel.commandJson;
    const exportedConfig = controller.exportActiveConfig();
    const afterFixture = controller.runFixture("fixture-canvas");

    expect(afterCommand.runtimeState.canvas.width).toBe(1000);
    expect(afterCommand.snapshotPanel.eventCount).toBeGreaterThanOrEqual(1);
    expect(afterCommand.commandPanel.lastValidationMessage).toBe("validated");
    expect(annotationTemplate).toContain("template-annotation");
    expect(exportedConfig).toContain("\"annotations\"");
    expect(afterFixture.runtimeState.canvas.width).toBe(1100);
    expect(afterFixture.fixturePanel.selectedFixtureId).toBe("fixture-canvas");
  });

  it("routes commands through shared gateway and exposes timeline query plus replay", () => {
    const template = createTeachingComponentTemplate({
      module: basicCanvasRuntimeModule,
      components,
      createHostDependencies: createMemoryTeachingComponentHostDependencies,
    });
    const appRuntime = createPlaygroundAppRuntime({
      adapter: {
        sceneId: "basic-canvas-playground",
        title: "Basic Canvas Playground",
        template,
      },
      executionContext: {
        sessionId: "session-app-1",
        lessonId: "lesson-app-1",
        requestId: "request-app-1",
        userId: "teacher-1",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
    });

    appRuntime.mount();
    const result = appRuntime.dispatchCommands([
      {
        commandId: "playground-service-cmd-1",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 1040, height: 580 },
        idempotencyKey: "playground-service-cmd-1",
      },
    ]);
    const timeline = appRuntime.queryTimeline({
      sessionId: "session-app-1",
      requestId: "request-app-1",
      lessonId: "lesson-app-1",
      userId: "teacher-1",
    });
    const learningRecord = appRuntime.queryLearningRecord({
      sessionId: "session-app-1",
      requestId: "request-app-1",
    });
    const replay = appRuntime.replayTimeline({
      requestId: "request-app-1",
    });

    expect(result.executionResult?.state.canvas.width).toBe(1040);
    expect(timeline.events).toHaveLength(1);
    expect(timeline.entries).toHaveLength(3);
    expect(timeline.sessionId).toBe("session-app-1");
    expect(timeline.audits.some((record) => record.requestId === "request-app-1")).toBe(true);
    expect(
      timeline.events.every((event) => event.payload.requestId === "request-app-1"),
    ).toBe(true);
    expect(
      timeline.events.every(
        (event) =>
          event.payload.lessonId === "lesson-app-1" &&
          event.payload.userId === "teacher-1",
      ),
    ).toBe(true);
    expect(
      timeline.audits.every(
        (record) =>
          record.requestId === "request-app-1" &&
          record.userId === "teacher-1" &&
          record.context?.lessonId === "lesson-app-1",
      ),
    ).toBe(true);
    expect(learningRecord.commandCount).toBe(1);
    expect(learningRecord.lastActivityAt).toBeTruthy();
    expect(replay.replayedCount).toBe(1);
  });

  it("rejects invalid commands before runtime execution and releases idempotency keys after failure", () => {
    const template = createTeachingComponentTemplate({
      module: basicCanvasRuntimeModule,
      components,
      createHostDependencies: createMemoryTeachingComponentHostDependencies,
    });
    const appRuntime = createPlaygroundAppRuntime({
      adapter: {
        sceneId: "basic-canvas-playground",
        title: "Basic Canvas Playground",
        template,
      },
      executionContext: {
        sessionId: "session-app-2",
        lessonId: "lesson-app-2",
        requestId: "request-app-2",
        userId: "teacher-1",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
    });

    appRuntime.mount();
    const rejected = appRuntime.dispatchCommands([
      {
        commandId: "rejected-command",
        targetComponentId: "unknown-component-id",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 800, height: 500 },
        idempotencyKey: "rejected-command",
      },
    ]);
    const afterRejectedState = appRuntime.getHost().getState();
    const failed = appRuntime.dispatchCommands([
      {
        commandId: "retryable-command",
        targetComponentId: "demo-math-viewport",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
        type: BASIC_CANVAS_COMMAND_TYPES.followElement,
        params: { elementId: "missing-element" },
        idempotencyKey: "retryable-command",
      },
    ]);
    const retried = appRuntime.dispatchCommands([
      {
        commandId: "retryable-command-retry",
        targetComponentId: "demo-math-viewport",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
        type: BASIC_CANVAS_COMMAND_TYPES.followElement,
        params: { elementId: "missing-element" },
        idempotencyKey: "retryable-command",
      },
    ]);

    expect(rejected.decisions[0]?.allowed).toBe(false);
    expect(rejected.executionResult).toBeUndefined();
    expect(afterRejectedState.canvas.width).toBe(920);
    expect(failed.decisions[0]?.issues[0]?.code).toBe("runtime_execution_failed");
    expect(retried.decisions[0]?.allowed).toBe(false);
    expect(retried.decisions[0]?.issues[0]?.code).toBe("runtime_execution_failed");
  });

  it("covers section5/6/7 preview scenes through the new formal package entries", () => {
    const canvasPreview = render(createElement(CanvasPlaygroundPreview));
    expect(canvasPreview.container.querySelector("svg")).toBeTruthy();

    cleanup();

    const functionPreview = render(createElement(FunctionPlaygroundPreview));
    expect(functionPreview.container.querySelector("svg")).toBeTruthy();

    cleanup();

    const geometryPreview = render(createElement(GeometryPlaygroundPreview));
    expect(geometryPreview.container.querySelector("svg")).toBeTruthy();
  });

  it("replays fixtures across canvas, function and geometry playground presets", () => {
    const runFixture = <TState, TCommand extends RuntimeCommandLike>(
      preset: Parameters<typeof createPlaygroundController<TState, TCommand>>[0],
    ) => {
      const controller = createPlaygroundController(preset);
      controller.mount();

      const fixtureId = preset.fixtures?.[0]?.fixtureId;
      expect(fixtureId).toBeTruthy();

      const afterFixture = controller.runFixture(fixtureId!);

      expect(afterFixture.fixturePanel.selectedFixtureId).toBe(fixtureId);
      expect(afterFixture.snapshotPanel.eventCount).toBeGreaterThan(0);
      expect(afterFixture.snapshotPanel.auditCount).toBeGreaterThan(0);

      controller.unmount();
    };

    runFixture(playgroundScenePresets.canvas);
    runFixture(playgroundScenePresets.function);
    runFixture(playgroundScenePresets.geometry);
  });

  it("keeps replay and failure paths reproducible in function and geometry scenes", () => {
    const functionRuntime = createPlaygroundAppRuntime({
      adapter: playgroundScenePresets.function,
      executionContext: {
        sessionId: "session-function-1",
        lessonId: "lesson-function-1",
        requestId: "request-function-1",
        userId: "teacher-1",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
    });

    functionRuntime.mount();
    const functionResult = functionRuntime.dispatchCommands([
      {
        commandId: "function-command-1",
        targetComponentId: "demo-parameter-slider-group",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
        params: { sliderId: "slider-a", value: 3 },
        idempotencyKey: "function-command-1",
      },
    ]);
    const functionReplay = functionRuntime.replayTimeline({ requestId: "request-function-1" });
    const rejectedFunction = functionRuntime.dispatchCommands([
      {
        commandId: "function-command-rejected",
        targetComponentId: "missing-function-target",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
        params: {
          referenceLineId: "missing-function-tangent",
          functionId: "linear-main",
          atX: 1,
        },
        idempotencyKey: "function-command-rejected",
      },
    ]);

    expect(functionResult.executionResult?.state.sliderValues["slider-a"]).toBe(3);
    expect(functionReplay.replayedCount).toBe(1);
    expect(rejectedFunction.decisions[0]?.allowed).toBe(false);

    functionRuntime.unmount();

    const geometryRuntime = createPlaygroundAppRuntime({
      adapter: playgroundScenePresets.geometry,
      executionContext: {
        sessionId: "session-geometry-1",
        lessonId: "lesson-geometry-1",
        requestId: "request-geometry-1",
        userId: "teacher-1",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
    });

    geometryRuntime.mount();
    const geometryResult = geometryRuntime.dispatchCommands([
      {
        commandId: "geometry-command-1",
        targetComponentId: "demo-geometry-board",
        componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
        type: GEOMETRY_COMMAND_TYPES.addPoint,
        params: { id: "point-d", label: "D", x: 2, y: 5 },
        idempotencyKey: "geometry-command-1",
      },
    ]);
    const geometryReplay = geometryRuntime.replayTimeline({ requestId: "request-geometry-1" });
    const rejectedGeometry = geometryRuntime.dispatchCommands([
      {
        commandId: "geometry-command-rejected",
        targetComponentId: "missing-geometry-target",
        componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
        type: GEOMETRY_COMMAND_TYPES.renamePoint,
        params: { pointId: "p1", label: "P!" },
        idempotencyKey: "geometry-command-rejected",
      },
    ]);

    expect(
      geometryResult.executionResult?.state.geometryBoard.elements.some((item) => item.id === "point-d"),
    ).toBe(true);
    expect(geometryReplay.replayedCount).toBe(1);
    expect(rejectedGeometry.decisions[0]?.allowed).toBe(false);

    geometryRuntime.unmount();
  });
});
