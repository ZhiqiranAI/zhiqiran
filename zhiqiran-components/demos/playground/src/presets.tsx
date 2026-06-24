import { createElement, type ComponentType } from "react";

import {
  AnnotationLayer,
  AxisSystem,
  InteractionLayer,
  MathCanvas2D,
  MathViewport,
} from "@zhiqiran/canvas-core";
import { createMemoryTeachingComponentHostDependencies } from "@zhiqiran/component-kit/memory";
import { createTeachingComponentTemplate } from "@zhiqiran/component-kit";
import {
  FunctionPlotterLite,
  ParameterSliderGroup,
} from "@zhiqiran/function-algebra";
import {
  GeometryBoardLite,
  PointSet,
} from "@zhiqiran/geometry-lab";
import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  type BasicCanvasCommand,
  type FunctionAlgebraCommand,
  type GeometryCommand,
  type TeachingComponent,
} from "@zhiqiran/protocol";
import {
  basicCanvasRuntimeModule,
  defaultBasicCanvasRuntimeState,
  defaultFunctionAlgebraRuntimeState,
  defaultGeometryRuntimeState,
  functionAlgebraRuntimeModule,
  geometryRuntimeModule,
  type BasicCanvasRuntimeState,
  type FunctionAlgebraRuntimeState,
  type GeometryRuntimeState,
} from "@zhiqiran/runtime-core";

import type { PlaygroundSceneAdapter } from "./types";

function clone<TValue>(value: TValue): TValue {
  return JSON.parse(JSON.stringify(value)) as TValue;
}

function asRenderProps<TValue extends object>(value: TValue): Record<string, unknown> {
  return value as unknown as Record<string, unknown>;
}

const canvasComponentIds = {
  canvas: "demo-math-canvas",
  viewport: "demo-math-viewport",
  axis: "demo-axis-system",
  annotationLayer: "demo-annotation-layer",
} as const;

const functionComponentIds = {
  functionPlotter: "demo-function-plotter",
  sliderGroup: "demo-parameter-slider-group",
} as const;

const geometryComponentIds = {
  geometryBoard: "demo-geometry-board",
  pointSet: "demo-point-set",
  polygonLab: "demo-polygon-lab",
} as const;

const canvasSceneState: BasicCanvasRuntimeState = {
  ...clone(defaultBasicCanvasRuntimeState),
  canvas: {
    ...clone(defaultBasicCanvasRuntimeState.canvas),
    width: 760,
    height: 480,
    background: "#f8fafc",
    animationEnabled: false,
  },
  annotations: [
    {
      id: "demo-hint",
      type: "bubble",
      position: { x: 1.5, y: 2.5 },
      text: "Section 5: 画布与批注联调",
    },
  ],
};

const functionSceneState: FunctionAlgebraRuntimeState = {
  ...clone(defaultFunctionAlgebraRuntimeState),
  sliderValues: {
    ...clone(defaultFunctionAlgebraRuntimeState.sliderValues),
    "slider-a": 1.25,
    "slider-b": 0.75,
  },
  functionPlotter: {
    ...clone(defaultFunctionAlgebraRuntimeState.functionPlotter),
    showLegend: true,
    showIntercepts: true,
  },
};

const geometrySceneState: GeometryRuntimeState = {
  ...clone(defaultGeometryRuntimeState),
  geometryBoard: {
    ...clone(defaultGeometryRuntimeState.geometryBoard),
    showMeasurements: true,
    elements: [
      ...clone(defaultGeometryRuntimeState.geometryBoard.elements),
      {
        id: "segment-extra",
        type: "segment",
        from: { x: -4, y: 2 },
        to: { x: 3, y: 3 },
        label: "AB",
      },
      {
        id: "polygon-extra",
        type: "polygon",
        vertices: [
          { x: -3, y: -2 },
          { x: -1, y: -4 },
          { x: 3, y: -3 },
          { x: 2, y: -0.5 },
        ],
      },
    ],
  },
  pointSet: {
    ...clone(defaultGeometryRuntimeState.pointSet),
    constraint: "Section 7: 几何点位联调",
  },
};

const canvasComponents: TeachingComponent[] = [
  {
    id: canvasComponentIds.canvas,
    type: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(canvasSceneState.canvas),
  },
  {
    id: canvasComponentIds.viewport,
    type: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(canvasSceneState.viewport),
  },
  {
    id: canvasComponentIds.axis,
    type: BASIC_CANVAS_COMPONENT_TYPES.axisSystem,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(canvasSceneState.axis),
  },
  {
    id: canvasComponentIds.annotationLayer,
    type: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps({
      ...canvasSceneState.annotationLayer,
      annotations: canvasSceneState.annotations,
    }),
  },
];

const functionComponents: TeachingComponent[] = [
  {
    id: functionComponentIds.functionPlotter,
    type: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(functionSceneState.functionPlotter),
  },
  {
    id: functionComponentIds.sliderGroup,
    type: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(functionSceneState.sliderGroup),
  },
];

const geometryComponents: TeachingComponent[] = [
  {
    id: geometryComponentIds.geometryBoard,
    type: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(geometrySceneState.geometryBoard),
  },
  {
    id: geometryComponentIds.pointSet,
    type: GEOMETRY_COMPONENT_TYPES.pointSet,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(geometrySceneState.pointSet),
  },
  {
    id: geometryComponentIds.polygonLab,
    type: GEOMETRY_COMPONENT_TYPES.polygonLab,
    schemaVersion: "1.0.0",
    renderProps: asRenderProps(geometrySceneState.polygonLab),
  },
];

export function CanvasPlaygroundPreview() {
  return (
    <MathCanvas2D {...canvasSceneState.canvas} viewport={canvasSceneState.viewport}>
      <MathViewport {...canvasSceneState.viewport} />
      <AxisSystem {...canvasSceneState.axis} />
      <AnnotationLayer
        {...canvasSceneState.annotationLayer}
        annotations={canvasSceneState.annotations}
      />
      <InteractionLayer frozen={canvasSceneState.interactionFrozen} />
    </MathCanvas2D>
  );
}

export function FunctionPlaygroundPreview() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <FunctionPlotterLite
        {...functionSceneState.functionPlotter}
        parameterValues={functionSceneState.sliderValues}
        width={680}
        height={480}
      />
      <ParameterSliderGroup
        {...functionSceneState.sliderGroup}
        values={functionSceneState.sliderValues}
        onValuesChange={() => undefined}
      />
    </div>
  );
}

export function GeometryPlaygroundPreview() {
  return (
    <div style={{ display: "grid", gap: 20 }}>
      <GeometryBoardLite {...geometrySceneState.geometryBoard} />
      <PointSet {...geometrySceneState.pointSet} />
    </div>
  );
}

function createCanvasCommandTemplate(
  componentType: TeachingComponent["type"],
): readonly BasicCanvasCommand[] {
  switch (componentType) {
    case BASIC_CANVAS_COMPONENT_TYPES.annotationLayer:
      return [
        {
          commandId: "canvas-template-annotation",
          targetComponentId: canvasComponentIds.annotationLayer,
          componentType,
          type: BASIC_CANVAS_COMMAND_TYPES.showHintBubble,
          params: {
            annotation: {
              id: "canvas-template-hint",
              type: "bubble",
              position: { x: 2, y: 3 },
              text: "通过新仓 demo 验证批注链路。",
            },
          },
          idempotencyKey: "canvas-template-annotation",
        },
      ];
    case BASIC_CANVAS_COMPONENT_TYPES.axisSystem:
      return [
        {
          commandId: "canvas-template-axis",
          targetComponentId: canvasComponentIds.axis,
          componentType,
          type: BASIC_CANVAS_COMMAND_TYPES.highlightAxis,
          params: { axis: "x" },
          idempotencyKey: "canvas-template-axis",
        },
      ];
    default:
      return [
        {
          commandId: "canvas-template-resize",
          targetComponentId: canvasComponentIds.canvas,
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 880, height: 520 },
          idempotencyKey: "canvas-template-resize",
        },
      ];
  }
}

function createFunctionCommandTemplate(
  componentType: TeachingComponent["type"],
): readonly FunctionAlgebraCommand[] {
  switch (componentType) {
    case FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup:
      return [
        {
          commandId: "function-template-slider",
          targetComponentId: functionComponentIds.sliderGroup,
          componentType,
          type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
          params: { sliderId: "slider-a", value: 2 },
          idempotencyKey: "function-template-slider",
        },
      ];
    default:
      return [
        {
          commandId: "function-template-tangent",
          targetComponentId: functionComponentIds.functionPlotter,
          componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
          type: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
          params: {
            referenceLineId: "function-template-tangent",
            functionId: "linear-main",
            atX: 2,
          },
          idempotencyKey: "function-template-tangent",
        },
      ];
  }
}

function createGeometryCommandTemplate(
  componentType: TeachingComponent["type"],
): readonly GeometryCommand[] {
  switch (componentType) {
    case GEOMETRY_COMPONENT_TYPES.pointSet:
      return [
        {
          commandId: "geometry-template-rename",
          targetComponentId: geometryComponentIds.pointSet,
          componentType,
          type: GEOMETRY_COMMAND_TYPES.renamePoint,
          params: { pointId: "p1", label: "P*" },
          idempotencyKey: "geometry-template-rename",
        },
      ];
    case GEOMETRY_COMPONENT_TYPES.polygonLab:
      return [
        {
          commandId: "geometry-template-polygon",
          targetComponentId: geometryComponentIds.polygonLab,
          componentType,
          type: GEOMETRY_COMMAND_TYPES.regularizePolygon,
          params: {},
          idempotencyKey: "geometry-template-polygon",
        },
      ];
    default:
      return [
        {
          commandId: "geometry-template-point",
          targetComponentId: geometryComponentIds.geometryBoard,
          componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
          type: GEOMETRY_COMMAND_TYPES.addPoint,
          params: { id: "point-c", label: "C", x: 2, y: 4 },
          idempotencyKey: "geometry-template-point",
        },
      ];
  }
}

export const canvasSceneAdapter: PlaygroundSceneAdapter<
  BasicCanvasRuntimeState,
  BasicCanvasCommand
> = {
  sceneId: "section5-canvas-playground",
  title: "Section 5 Canvas Playground",
  template: createTeachingComponentTemplate({
    module: basicCanvasRuntimeModule,
    components: canvasComponents,
    createHostDependencies: createMemoryTeachingComponentHostDependencies,
  }),
  componentOrder: [
    BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    BASIC_CANVAS_COMPONENT_TYPES.axisSystem,
    BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
  ],
  fixtures: [
    {
      fixtureId: "fixture-canvas-scene",
      title: "canvas fixture",
      sceneType: basicCanvasRuntimeModule.sceneType,
      sessionId: "fixture-canvas-session",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
      commands: [
        {
          commandId: "fixture-canvas-resize",
          targetComponentId: canvasComponentIds.canvas,
          componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
          type: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
          params: { width: 840, height: 500 },
          idempotencyKey: "fixture-canvas-resize",
        },
      ],
    },
  ],
  createCommandTemplate: createCanvasCommandTemplate,
};

export const functionSceneAdapter: PlaygroundSceneAdapter<
  FunctionAlgebraRuntimeState,
  FunctionAlgebraCommand
> = {
  sceneId: "section6-function-playground",
  title: "Section 6 Function Playground",
  template: createTeachingComponentTemplate({
    module: functionAlgebraRuntimeModule,
    components: functionComponents,
    createHostDependencies: createMemoryTeachingComponentHostDependencies,
  }),
  componentOrder: [
    FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
  ],
  fixtures: [
    {
      fixtureId: "fixture-function-scene",
      title: "function fixture",
      sceneType: functionAlgebraRuntimeModule.sceneType,
      sessionId: "fixture-function-session",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
      commands: [
        {
          commandId: "fixture-function-slider",
          targetComponentId: functionComponentIds.sliderGroup,
          componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
          type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
          params: { sliderId: "slider-a", value: 2.5 },
          idempotencyKey: "fixture-function-slider",
        },
        {
          commandId: "fixture-function-tangent",
          targetComponentId: functionComponentIds.functionPlotter,
          componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
          type: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
          params: {
            referenceLineId: "fixture-function-tangent",
            functionId: "linear-main",
            atX: 1.5,
          },
          idempotencyKey: "fixture-function-tangent",
        },
      ],
    },
  ],
  createCommandTemplate: createFunctionCommandTemplate,
};

export const geometrySceneAdapter: PlaygroundSceneAdapter<
  GeometryRuntimeState,
  GeometryCommand
> = {
  sceneId: "section7-geometry-playground",
  title: "Section 7 Geometry Playground",
  template: createTeachingComponentTemplate({
    module: geometryRuntimeModule,
    components: geometryComponents,
    createHostDependencies: createMemoryTeachingComponentHostDependencies,
  }),
  componentOrder: [
    GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
    GEOMETRY_COMPONENT_TYPES.pointSet,
    GEOMETRY_COMPONENT_TYPES.polygonLab,
  ],
  fixtures: [
    {
      fixtureId: "fixture-geometry-scene",
      title: "geometry fixture",
      sceneType: geometryRuntimeModule.sceneType,
      sessionId: "fixture-geometry-session",
      actor: {
        actorId: "teacher-1",
        actorType: "teacher",
      },
      commands: [
        {
          commandId: "fixture-geometry-point",
          targetComponentId: geometryComponentIds.geometryBoard,
          componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
          type: GEOMETRY_COMMAND_TYPES.addPoint,
          params: { id: "point-c", label: "C", x: 1, y: 4 },
          idempotencyKey: "fixture-geometry-point",
        },
        {
          commandId: "fixture-geometry-polygon",
          targetComponentId: geometryComponentIds.polygonLab,
          componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
          type: GEOMETRY_COMMAND_TYPES.regularizePolygon,
          params: {},
          idempotencyKey: "fixture-geometry-polygon",
        },
      ],
    },
  ],
  createCommandTemplate: createGeometryCommandTemplate,
};

export const playgroundScenePresets = {
  canvas: canvasSceneAdapter,
  function: functionSceneAdapter,
  geometry: geometrySceneAdapter,
} as const;

export interface PlaygroundSceneCatalogItem<
  TState,
  TCommand extends BasicCanvasCommand | FunctionAlgebraCommand | GeometryCommand,
> {
  readonly sceneId: string;
  readonly title: string;
  readonly section: "Section5" | "Section6" | "Section7";
  readonly preview: ComponentType;
  readonly adapter: PlaygroundSceneAdapter<TState, TCommand>;
}

export const playgroundSceneCatalog: readonly PlaygroundSceneCatalogItem<
  BasicCanvasRuntimeState | FunctionAlgebraRuntimeState | GeometryRuntimeState,
  BasicCanvasCommand | FunctionAlgebraCommand | GeometryCommand
>[] = [
  {
    sceneId: canvasSceneAdapter.sceneId,
    title: "基础画布",
    section: "Section5",
    preview: CanvasPlaygroundPreview,
    adapter: canvasSceneAdapter,
  },
  {
    sceneId: functionSceneAdapter.sceneId,
    title: "函数与代数",
    section: "Section6",
    preview: FunctionPlaygroundPreview,
    adapter: functionSceneAdapter,
  },
  {
    sceneId: geometrySceneAdapter.sceneId,
    title: "几何",
    section: "Section7",
    preview: GeometryPlaygroundPreview,
    adapter: geometrySceneAdapter,
  },
];

export function renderPlaygroundScenePreview(sceneId: string) {
  const scene = playgroundSceneCatalog.find((item) => item.sceneId === sceneId);
  if (!scene) {
    throw new Error(`未知 playground scene: ${sceneId}`);
  }

  return createElement(scene.preview);
}
