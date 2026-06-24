import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  type AnnotationLayerRenderProps,
  type AxisSystemRenderProps,
  type BasicCanvasCommand,
  type MathCanvas2DRenderProps,
  type MathViewportRenderProps,
} from "@zhiqiran/protocol";

import type { CanvasAnnotation, Point2D } from "@zhiqiran/shared-types";

import type { RuntimeModule } from "../types/public-types";

export interface BasicCanvasRuntimeState {
  readonly canvas: MathCanvas2DRenderProps;
  readonly viewport: MathViewportRenderProps;
  readonly axis: AxisSystemRenderProps;
  readonly annotationLayer: AnnotationLayerRenderProps;
  readonly annotations: CanvasAnnotation[];
  readonly interactionFrozen: boolean;
  readonly snapshotText: string;
}

const componentIds = {
  canvas: "demo-math-canvas",
  viewport: "demo-math-viewport",
  axis: "demo-axis-system",
  annotationLayer: "demo-annotation-layer",
} as const;

const sampleAnchors: Record<string, Point2D> = {
  origin: { x: 0, y: 0 },
  "sample-curve": { x: 2, y: 3 },
};

function cloneState<TState>(state: TState): TState {
  return JSON.parse(JSON.stringify(state)) as TState;
}

function replaceAnnotation(
  annotations: CanvasAnnotation[],
  nextAnnotation: CanvasAnnotation,
): CanvasAnnotation[] {
  const index = annotations.findIndex((item) => item.id === nextAnnotation.id);
  if (index < 0) {
    return [...annotations, nextAnnotation];
  }

  return annotations.map((item) => (item.id === nextAnnotation.id ? nextAnnotation : item));
}

function moveViewportCenter(
  viewport: MathViewportRenderProps,
  center: Point2D,
): MathViewportRenderProps {
  const width = viewport.xRange[1] - viewport.xRange[0];
  const height = viewport.yRange[1] - viewport.yRange[0];
  return {
    ...viewport,
    xRange: [center.x - width / 2, center.x + width / 2],
    yRange: [center.y - height / 2, center.y + height / 2],
  };
}

export const defaultBasicCanvasRuntimeState: BasicCanvasRuntimeState = {
  canvas: {
    width: 920,
    height: 620,
    background: "#ffffff",
    animationEnabled: true,
    preserveUnitAspectRatio: true,
  },
  viewport: {
    xRange: [-10, 10],
    yRange: [-6, 10],
    zoomable: true,
    panable: true,
  },
  axis: {
    showXAxis: true,
    showYAxis: true,
    showGrid: true,
    gridStepX: 1,
    gridStepY: 1,
    showTickLabels: true,
    axisLabels: { x: "x", y: "y" },
    originStyle: "crosshair",
    highlightAxes: [],
  },
  annotationLayer: {
    allowAiAnnotations: true,
    allowTeacherAnnotations: true,
    stackingOrder: 10,
    collisionAvoidance: true,
  },
  annotations: [],
  interactionFrozen: false,
  snapshotText: "",
};

export const basicCanvasRuntimeModule: RuntimeModule<
  BasicCanvasRuntimeState,
  BasicCanvasCommand
> = {
  sceneType: "basic-canvas",
  defaultState: defaultBasicCanvasRuntimeState,
  cloneState,
  adapters: [
    {
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
      componentIds: [componentIds.canvas],
      executeCommand(state, command) {
        switch (command.type) {
          case BASIC_CANVAS_COMMAND_TYPES.resizeCanvas:
            return {
              ...state,
              canvas: {
                ...state.canvas,
                width: command.params.width ?? state.canvas.width,
                height: command.params.height ?? state.canvas.height,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.setBackground:
            return {
              ...state,
              canvas: {
                ...state.canvas,
                background: command.params.background,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.freezeInteraction:
            return { ...state, interactionFrozen: true };
          case BASIC_CANVAS_COMMAND_TYPES.resumeInteraction:
            return { ...state, interactionFrozen: false };
          case BASIC_CANVAS_COMMAND_TYPES.exportSnapshot:
            return {
              ...state,
              snapshotText: JSON.stringify(
                {
                  canvas: state.canvas,
                  viewport: state.viewport,
                  axis: state.axis,
                  annotationLayer: state.annotationLayer,
                  annotations: state.annotations,
                },
                null,
                2,
              ),
            };
          default:
            throw new Error(`画布适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.canvas;
      },
      importConfig(state, config) {
        return { ...state, canvas: { ...state.canvas, ...(config as Partial<MathCanvas2DRenderProps>) } };
      },
      reset(state) {
        return { ...state, canvas: cloneState(defaultBasicCanvasRuntimeState.canvas) };
      },
    },
    {
      componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
      componentIds: [componentIds.viewport],
      executeCommand(state, command) {
        switch (command.type) {
          case BASIC_CANVAS_COMMAND_TYPES.fitViewport:
          case BASIC_CANVAS_COMMAND_TYPES.panTo:
            return {
              ...state,
              viewport: {
                ...state.viewport,
                xRange: command.params.xRange ?? state.viewport.xRange,
                yRange: command.params.yRange ?? state.viewport.yRange,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.zoomTo:
            if (command.params.zoomFactor) {
              const center = {
                x: (state.viewport.xRange[0] + state.viewport.xRange[1]) / 2,
                y: (state.viewport.yRange[0] + state.viewport.yRange[1]) / 2,
              };
              const width = state.viewport.xRange[1] - state.viewport.xRange[0];
              const height = state.viewport.yRange[1] - state.viewport.yRange[0];
              return {
                ...state,
                viewport: {
                  ...state.viewport,
                  xRange: [
                    center.x - width / (2 * command.params.zoomFactor),
                    center.x + width / (2 * command.params.zoomFactor),
                  ],
                  yRange: [
                    center.y - height / (2 * command.params.zoomFactor),
                    center.y + height / (2 * command.params.zoomFactor),
                  ],
                },
              };
            }

            return {
              ...state,
              viewport: {
                ...state.viewport,
                xRange: command.params.xRange ?? state.viewport.xRange,
                yRange: command.params.yRange ?? state.viewport.yRange,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.resetViewport:
            return { ...state, viewport: cloneState(defaultBasicCanvasRuntimeState.viewport) };
          case BASIC_CANVAS_COMMAND_TYPES.followElement: {
            const anchor = sampleAnchors[command.params.elementId];
            if (!anchor) {
              throw new Error(`未找到可跟随元素：${command.params.elementId}`);
            }
            return {
              ...state,
              viewport: moveViewportCenter(state.viewport, anchor),
            };
          }
          default:
            throw new Error(`视口适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.viewport;
      },
      importConfig(state, config) {
        return { ...state, viewport: { ...state.viewport, ...(config as Partial<MathViewportRenderProps>) } };
      },
      reset(state) {
        return { ...state, viewport: cloneState(defaultBasicCanvasRuntimeState.viewport) };
      },
    },
    {
      componentType: BASIC_CANVAS_COMPONENT_TYPES.axisSystem,
      componentIds: [componentIds.axis],
      executeCommand(state, command) {
        switch (command.type) {
          case BASIC_CANVAS_COMMAND_TYPES.toggleGrid:
            return {
              ...state,
              axis: {
                ...state.axis,
                showGrid: command.params.visible ?? !state.axis.showGrid,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.setAxisLabels:
            return {
              ...state,
              axis: {
                ...state.axis,
                axisLabels: command.params.axisLabels,
              },
            };
          case BASIC_CANVAS_COMMAND_TYPES.highlightAxis: {
            const highlightAxes = new Set(state.axis.highlightAxes ?? []);
            highlightAxes.add(command.params.axis);
            return {
              ...state,
              axis: {
                ...state.axis,
                highlightAxes: Array.from(highlightAxes),
              },
            };
          }
          case BASIC_CANVAS_COMMAND_TYPES.setTickDensity:
            return {
              ...state,
              axis: {
                ...state.axis,
                gridStepX: command.params.gridStepX ?? state.axis.gridStepX,
                gridStepY: command.params.gridStepY ?? state.axis.gridStepY,
              },
            };
          default:
            throw new Error(`坐标系适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.axis;
      },
      importConfig(state, config) {
        return { ...state, axis: { ...state.axis, ...(config as Partial<AxisSystemRenderProps>) } };
      },
      reset(state) {
        return { ...state, axis: cloneState(defaultBasicCanvasRuntimeState.axis) };
      },
    },
    {
      componentType: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
      componentIds: [componentIds.annotationLayer],
      executeCommand(state, command) {
        switch (command.type) {
          case BASIC_CANVAS_COMMAND_TYPES.addAnnotation:
          case BASIC_CANVAS_COMMAND_TYPES.updateAnnotation:
            return {
              ...state,
              annotations: replaceAnnotation(state.annotations, command.params.annotation),
            };
          case BASIC_CANVAS_COMMAND_TYPES.removeAnnotation:
            return {
              ...state,
              annotations: state.annotations.filter(
                (annotation) => annotation.id !== command.params.annotationId,
              ),
            };
          case BASIC_CANVAS_COMMAND_TYPES.highlightElement: {
            const anchor = sampleAnchors[command.params.elementId];
            if (!anchor) {
              throw new Error(`未找到可高亮元素：${command.params.elementId}`);
            }
            return {
              ...state,
              annotations: replaceAnnotation(state.annotations, {
                id: `highlight-${command.params.elementId}`,
                type: "label",
                position: { x: anchor.x + 1, y: anchor.y + 1 },
                text: command.params.text ?? `高亮 ${command.params.elementId}`,
                temporary: true,
              }),
            };
          }
          case BASIC_CANVAS_COMMAND_TYPES.circleElement: {
            const anchor = sampleAnchors[command.params.elementId];
            if (!anchor) {
              throw new Error(`未找到可圈选元素：${command.params.elementId}`);
            }
            return {
              ...state,
              annotations: replaceAnnotation(state.annotations, {
                id: `circle-${command.params.elementId}`,
                type: "circle",
                center: anchor,
                radius: command.params.radius ?? 0.8,
                radiusUnit: "math",
                temporary: true,
              }),
            };
          }
          case BASIC_CANVAS_COMMAND_TYPES.showHintBubble:
            return {
              ...state,
              annotations: replaceAnnotation(state.annotations, {
                ...command.params.annotation,
                temporary: true,
              }),
            };
          case BASIC_CANVAS_COMMAND_TYPES.clearTemporaryAnnotations:
            return {
              ...state,
              annotations: state.annotations.filter((annotation) => !annotation.temporary),
            };
          default:
            throw new Error(`批注层适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return {
          annotationLayer: state.annotationLayer,
          annotations: state.annotations,
        };
      },
      importConfig(state, config) {
        const nextConfig = config as {
          annotationLayer?: Partial<AnnotationLayerRenderProps>;
          annotations?: CanvasAnnotation[];
        };
        return {
          ...state,
          annotationLayer: {
            ...state.annotationLayer,
            ...nextConfig.annotationLayer,
          },
          annotations: nextConfig.annotations ?? state.annotations,
        };
      },
      reset(state) {
        return {
          ...state,
          annotationLayer: cloneState(defaultBasicCanvasRuntimeState.annotationLayer),
          annotations: cloneState(defaultBasicCanvasRuntimeState.annotations),
        };
      },
    },
  ],
};
