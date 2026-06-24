import { describe, expect, it } from "vitest";

import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import {
  basicCanvasRuntimeModule,
  createMemorySceneStore,
  createRuntimeEngine,
  createRuntimeModuleDescriptor,
  functionAlgebraRuntimeModule,
  geometryRuntimeModule,
} from "../index";

describe("RuntimeCore", () => {
  it("creates an isolated memory scene store", () => {
    const store = createMemorySceneStore(
      { count: 1, nested: { value: 2 } },
      (state) => JSON.parse(JSON.stringify(state)) as { count: number; nested: { value: number } },
    );

    const snapshot = store.getState();
    snapshot.nested.value = 99;

    expect(store.getState()).toEqual({ count: 1, nested: { value: 2 } });

    store.replaceState({ count: 5, nested: { value: 6 } });
    expect(store.getState()).toEqual({ count: 5, nested: { value: 6 } });

    store.reset();
    expect(store.getState()).toEqual({ count: 1, nested: { value: 2 } });
  });

  it("describes exported runtime modules", () => {
    expect(createRuntimeModuleDescriptor(basicCanvasRuntimeModule)).toEqual({
      sceneType: "basic-canvas",
      adapterCount: 4,
      componentTypes: [
        BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
        BASIC_CANVAS_COMPONENT_TYPES.axisSystem,
        BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
      ],
    });
  });

  it("executes basic canvas commands through the shared engine", () => {
    const emittedEventIds: string[] = [];
    const engine = createRuntimeEngine(basicCanvasRuntimeModule, {
      eventContext: {
        sessionId: "session-basic-canvas",
        actor: {
          actorId: "teacher-1",
          actorType: "teacher",
        },
      },
      eventSink(event) {
        emittedEventIds.push(event.eventId);
      },
    });

    const result = engine.executeCommands([
      {
        commandId: "cmd-canvas-1",
        targetComponentId: "demo-math-canvas",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
        type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
        params: { width: 1024, height: 540 },
        idempotencyKey: "cmd-canvas-1",
      },
      {
        commandId: "cmd-canvas-2",
        targetComponentId: "demo-annotation-layer",
        componentType: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
        type: BASIC_CANVAS_COMMAND_TYPES.showHintBubble,
        params: {
          annotation: {
            id: "hint-1",
            type: "bubble",
            position: { x: 1, y: 2 },
            text: "检查截距",
          },
        },
        idempotencyKey: "cmd-canvas-2",
      },
    ]);

    expect(result.message).toContain("已执行 2 条 basic-canvas 指令");
    expect(result.success).toBe(true);
    expect(result.executedCommandIds).toEqual(["cmd-canvas-1", "cmd-canvas-2"]);
    expect(result.state.canvas.width).toBe(1024);
    expect(result.state.canvas.height).toBe(540);
    expect(result.events).toHaveLength(2);
    expect(result.events[0]).toMatchObject({
      sessionId: "session-basic-canvas",
      eventType: "runtime.command.executed",
    });
    expect(result.state.annotations).toHaveLength(1);
    expect(result.state.annotations[0]).toMatchObject({
      id: "hint-1",
      temporary: true,
    });

    const resetResult = engine.resetComponent(BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D);
    expect(resetResult.state.canvas.width).toBe(920);

    const exported = engine.exportComponentConfig(BASIC_CANVAS_COMPONENT_TYPES.annotationLayer) as {
      annotations: Array<{ id: string }>;
    };
    expect(exported.annotations[0]?.id).toBe("hint-1");
    expect(emittedEventIds).toHaveLength(2);
  });

  it("rolls back the whole batch and emits only rollback events on runtime failure", () => {
    const emittedEventTypes: string[] = [];
    const engine = createRuntimeEngine(basicCanvasRuntimeModule, {
      eventSink(event) {
        emittedEventTypes.push(event.eventType);
      },
    });

    expect(() =>
      engine.executeCommands([
        {
          commandId: "cmd-batch-1",
          targetComponentId: "demo-math-canvas",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 1200, height: 600 },
          idempotencyKey: "cmd-batch-1",
        },
        {
          commandId: "cmd-batch-2",
          targetComponentId: "demo-math-viewport",
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
          type: BASIC_CANVAS_COMMAND_TYPES.followElement,
          params: { elementId: "missing-element" },
          idempotencyKey: "cmd-batch-2",
        },
      ]),
    ).toThrow("已回滚");

    expect(engine.sceneStore.getState().canvas.width).toBe(920);
    expect(emittedEventTypes).toEqual(["runtime.command.rolled_back"]);
  });

  it("executes function algebra commands through the shared engine", () => {
    const engine = createRuntimeEngine(functionAlgebraRuntimeModule);

    engine.executeCommands([
      {
        commandId: "cmd-fa-1",
        targetComponentId: "demo-parameter-slider-group",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
        params: { sliderId: "slider-a", value: 2.5 },
        idempotencyKey: "cmd-fa-1",
      },
      {
        commandId: "cmd-fa-2",
        targetComponentId: "demo-equation-balance-board",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression,
        params: { expression: "x + 3" },
        idempotencyKey: "cmd-fa-2",
      },
      {
        commandId: "cmd-fa-3",
        targetComponentId: "demo-function-plotter",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
        params: {
          referenceLineId: "tan-1",
          functionId: "linear-main",
          atX: 2,
        },
        idempotencyKey: "cmd-fa-3",
      },
      {
        commandId: "cmd-fa-4",
        targetComponentId: "demo-function-plotter",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.shadeRegion,
        params: {
          regionId: "region-1",
          functionId: "linear-main",
          xRange: [-1, 3],
          opacity: 0.4,
        },
        idempotencyKey: "cmd-fa-4",
      },
      {
        commandId: "cmd-fa-5",
        targetComponentId: "demo-function-plotter",
        componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
        type: FUNCTION_ALGEBRA_COMMAND_TYPES.compareFunctions,
        params: {
          comparisonId: "compare-1",
          baseFunctionId: "linear-main",
          compareFunctionId: "linear-main",
          mode: "difference",
        },
        idempotencyKey: "cmd-fa-5",
      },
    ]);

    expect(engine.sceneStore.getState().sliderValues["slider-a"]).toBe(2.5);
    expect(engine.sceneStore.getState().equationBoard.leftExpression).toBe("x + 3");
    expect(engine.sceneStore.getState().functionPlotter.referenceLines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "tan-1",
          kind: "tangent",
        }),
      ]),
    );
    expect(engine.sceneStore.getState().functionPlotter.shadedRegions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "region-1",
          opacity: 0.4,
        }),
      ]),
    );
    expect(engine.sceneStore.getState().functionPlotter.comparison).toMatchObject({
      id: "compare-1",
      mode: "difference",
    });

    const importResult = engine.importComponentConfig(
      FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
      { formula: "a_n = 2n - 1", maxTerms: 6 },
    );
    expect(importResult.state.sequence.formula).toBe("a_n = 2n - 1");
    expect(importResult.state.sequence.maxTerms).toBe(6);
  });

  it("executes geometry commands through the shared engine", () => {
    const engine = createRuntimeEngine(geometryRuntimeModule);

    engine.executeCommands([
      {
        commandId: "cmd-geo-1",
        targetComponentId: "demo-geometry-board",
        componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
        type: GEOMETRY_COMMAND_TYPES.addPoint,
        params: { id: "point-c", label: "C", x: 5, y: -1 },
        idempotencyKey: "cmd-geo-1",
      },
      {
        commandId: "cmd-geo-2",
        targetComponentId: "demo-polygon-lab",
        componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
        type: GEOMETRY_COMMAND_TYPES.regularizePolygon,
        params: {},
        idempotencyKey: "cmd-geo-2",
      },
    ]);

    expect(
      engine.sceneStore.getState().geometryBoard.elements.some((item) => item.id === "point-c"),
    ).toBe(true);
    expect(engine.sceneStore.getState().polygonLab.vertices).toHaveLength(6);

    expect(() =>
      engine.executeCommands([
        {
          commandId: "cmd-geo-3",
          targetComponentId: "wrong-target",
          componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
          type: GEOMETRY_COMMAND_TYPES.highlightPoint,
          params: { pointId: "p1" },
          idempotencyKey: "cmd-geo-3",
        },
      ]),
    ).toThrow("不支持目标实例");
  });
});
