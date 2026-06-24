import {
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  type AlgebraTilesBoardRenderProps,
  type EquationBalanceBoardRenderProps,
  type FunctionAlgebraCommand,
  type FunctionPlotterLiteRenderProps,
  type NumberLineLiteRenderProps,
  type ParameterSliderGroupRenderProps,
  type SequenceVisualizerRenderProps,
} from "@zhiqiran/protocol";
import type {
  AlgebraTileTerm,
  FunctionComparisonOverlay,
  FunctionDefinition,
  FunctionReferenceLine,
  FunctionShadedRegion,
  LinkedSliderBinding,
  NumberLineDraggablePoint,
  NumberLineElement,
  SliderDefinition,
} from "@zhiqiran/shared-types";

import type { RuntimeModule } from "../types/public-types";

export interface FunctionAlgebraRuntimeState {
  readonly functionPlotter: FunctionPlotterLiteRenderProps;
  readonly sliderGroup: ParameterSliderGroupRenderProps;
  readonly sliderValues: Record<string, number>;
  readonly equationBoard: EquationBalanceBoardRenderProps;
  readonly algebraTiles: AlgebraTilesBoardRenderProps;
  readonly numberLine: NumberLineLiteRenderProps;
  readonly sequence: SequenceVisualizerRenderProps;
}

const componentIds = {
  functionPlotter: "demo-function-plotter",
  sliderGroup: "demo-parameter-slider-group",
  equationBoard: "demo-equation-balance-board",
  algebraTiles: "demo-algebra-tiles-board",
  numberLine: "demo-number-line-lite",
  sequence: "demo-sequence-visualizer",
} as const;

function cloneState<TState>(state: TState): TState {
  return JSON.parse(JSON.stringify(state)) as TState;
}

function upsertById<TItem extends { id: string }>(
  items: readonly TItem[],
  nextItem: TItem,
): TItem[] {
  const exists = items.some((item) => item.id === nextItem.id);
  if (!exists) {
    return [...items, nextItem];
  }

  return items.map((item) => (item.id === nextItem.id ? nextItem : item));
}

function uniqueAppend(items: readonly string[] | undefined, value: string): string[] {
  return items?.includes(value) ? [...items] : [...(items ?? []), value];
}

const sampleFunctions: FunctionDefinition[] = [
  {
    id: "linear-main",
    expr: "a * x + b",
    color: "#4f7cff",
    lineWidth: 4,
    lineStyle: "solid",
    visible: true,
    label: "y = ax + b",
  },
];

const sampleSliders: SliderDefinition[] = [
  { id: "slider-a", label: "斜率 a", value: 0.5 },
  { id: "slider-b", label: "截距 b", value: 1 },
];

const sampleLinkedSliders: LinkedSliderBinding[] = [
  { sliderId: "slider-a", targetId: "a" },
  { sliderId: "slider-b", targetId: "b" },
];

const sampleTiles: AlgebraTileTerm[] = [
  { id: "tile-x2", label: "x^2", value: 1, widthUnits: 2, heightUnits: 2, x: 0, y: 0 },
  { id: "tile-one", label: "1", value: 1, widthUnits: 1, heightUnits: 1, x: 2, y: 2 },
];

const sampleElements: NumberLineElement[] = [
  {
    id: "interval-a",
    type: "interval",
    range: [-2, 3],
    color: "#78a6ff",
    leftEndpointStyle: "open",
    rightEndpointStyle: "closed",
  },
];

const draggablePoints: NumberLineDraggablePoint[] = [{ id: "drag-1", value: 1, color: "#eb5757" }];

export const defaultFunctionAlgebraRuntimeState: FunctionAlgebraRuntimeState = {
  functionPlotter: {
    functions: sampleFunctions,
    xRange: [-6, 8],
    yRange: [-4, 8],
    showGrid: true,
    showLegend: true,
    showIntercepts: true,
    showVertex: false,
    showVertexCoordinates: false,
    showAxisOfSymmetry: false,
    showRoots: false,
    showSamplePoints: false,
    sampleDensity: 8,
    showDomainMask: false,
    showRangeHint: true,
    interactivePoints: [],
    linkedSliders: sampleLinkedSliders,
    highlightedFunctionIds: [],
    tracedFunctionIds: [],
    referenceLines: [],
    shadedRegions: [],
    comparison: null,
  },
  sliderGroup: {
    sliders: sampleSliders,
    min: -5,
    max: 10,
    step: 0.25,
    defaultValue: 0,
    showValue: true,
    formatValue: "0.00",
    layout: "vertical",
    bindTargets: ["a", "b"],
  },
  sliderValues: {
    "slider-a": 0.5,
    "slider-b": 1,
  },
  equationBoard: {
    leftExpression: "x^2 + 2x + 1",
    rightExpression: "9",
    showEqualsSign: true,
    showTransformationHistory: true,
    allowTermDrag: true,
    allowStepValidation: true,
    showSimplificationHints: true,
    transformationHistory: [],
  },
  algebraTiles: {
    terms: sampleTiles,
    tileTheme: "classic",
    showLabels: true,
    allowDrag: true,
    snapToGrid: true,
    showAreaValues: true,
  },
  numberLine: {
    range: [-5, 7],
    tickStep: 1,
    showTickLabels: true,
    showArrows: true,
    showZero: true,
    elements: sampleElements,
    draggablePoints,
    snapToInteger: true,
    showIntervals: true,
    showDirectionHint: true,
  },
  sequence: {
    sequenceType: "recursive",
    formula: "a_n = a_(n-1) - 2",
    initialTerms: [6, 4, 2, 0, -2, -4],
    showBars: true,
    showPoints: true,
    showPartialSum: true,
    showLimitHint: true,
    maxTerms: 4,
  },
};

export const functionAlgebraRuntimeModule: RuntimeModule<
  FunctionAlgebraRuntimeState,
  FunctionAlgebraCommand
> = {
  sceneType: "function-algebra",
  defaultState: defaultFunctionAlgebraRuntimeState,
  cloneState,
  adapters: [
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
      componentIds: [componentIds.functionPlotter],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.setFunction:
            return { ...state, functionPlotter: { ...state.functionPlotter, functions: command.params.functions } };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.updateFunctionExpr:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                functions: state.functionPlotter.functions.map((item) =>
                  item.id === command.params.functionId ? { ...item, expr: command.params.expr } : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.setFunctionStyle:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                functions: state.functionPlotter.functions.map((item) =>
                  item.id === command.params.functionId
                    ? {
                        ...item,
                        color: command.params.color ?? item.color,
                        lineWidth: command.params.lineWidth ?? item.lineWidth,
                        lineStyle: command.params.lineStyle ?? item.lineStyle,
                        visible: command.params.visible ?? item.visible,
                        label: command.params.label ?? item.label,
                      }
                    : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                highlightedFunctionIds: uniqueAppend(
                  state.functionPlotter.highlightedFunctionIds,
                  command.params.functionId,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.traceFunction:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                tracedFunctionIds: uniqueAppend(
                  state.functionPlotter.tracedFunctionIds,
                  command.params.functionId,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.showVertex:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                showVertex: true,
                showVertexCoordinates: true,
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.showIntercepts:
            return {
              ...state,
              functionPlotter: { ...state.functionPlotter, showIntercepts: true },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.showAxisOfSymmetry:
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                showAxisOfSymmetry: true,
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent: {
            const referenceLine: FunctionReferenceLine = {
              id: command.params.referenceLineId,
              functionId: command.params.functionId,
              kind: "tangent",
              atX: command.params.atX,
              color: command.params.color ?? "#f59e0b",
              lineStyle: "dashed",
              label: command.params.label ?? `tangent@${command.params.atX}`,
            };
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                referenceLines: upsertById(
                  state.functionPlotter.referenceLines ?? [],
                  referenceLine,
                ),
              },
            };
          }
          case FUNCTION_ALGEBRA_COMMAND_TYPES.addNormalLine: {
            const referenceLine: FunctionReferenceLine = {
              id: command.params.referenceLineId,
              functionId: command.params.functionId,
              kind: "normal",
              atX: command.params.atX,
              color: command.params.color ?? "#10b981",
              lineStyle: "dotted",
              label: command.params.label ?? `normal@${command.params.atX}`,
            };
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                referenceLines: upsertById(
                  state.functionPlotter.referenceLines ?? [],
                  referenceLine,
                ),
              },
            };
          }
          case FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine: {
            const referenceLine: FunctionReferenceLine = {
              id: command.params.referenceLineId,
              functionId: command.params.functionId,
              kind: "secant",
              start: { x: command.params.x1, y: 0 },
              end: { x: command.params.x2, y: 0 },
              color: command.params.color ?? "#8b5cf6",
              lineStyle: "solid",
              label: command.params.label ?? `secant(${command.params.x1},${command.params.x2})`,
            };
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                referenceLines: upsertById(
                  state.functionPlotter.referenceLines ?? [],
                  referenceLine,
                ),
              },
            };
          }
          case FUNCTION_ALGEBRA_COMMAND_TYPES.shadeRegion: {
            const shadedRegion: FunctionShadedRegion = {
              id: command.params.regionId,
              functionId: command.params.functionId,
              xRange: command.params.xRange,
              against: command.params.against ?? "x-axis",
              compareFunctionId: command.params.compareFunctionId,
              fillColor: command.params.fillColor ?? "rgba(79, 124, 255, 0.24)",
              opacity: command.params.opacity ?? 0.24,
              label: command.params.label,
            };
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                shadedRegions: upsertById(
                  state.functionPlotter.shadedRegions ?? [],
                  shadedRegion,
                ),
              },
            };
          }
          case FUNCTION_ALGEBRA_COMMAND_TYPES.compareFunctions: {
            const comparison: FunctionComparisonOverlay = {
              id: command.params.comparisonId,
              baseFunctionId: command.params.baseFunctionId,
              compareFunctionId: command.params.compareFunctionId,
              mode: command.params.mode ?? "difference",
              xRange: command.params.xRange,
              color: command.params.color ?? "#ef4444",
              label: command.params.label ?? "function comparison",
            };
            return {
              ...state,
              functionPlotter: {
                ...state.functionPlotter,
                comparison,
              },
            };
          }
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetPlot:
            return {
              ...state,
              functionPlotter: cloneState(defaultFunctionAlgebraRuntimeState.functionPlotter),
            };
          default:
            throw new Error(`函数绘图适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.functionPlotter;
      },
      importConfig(state, config) {
        return {
          ...state,
          functionPlotter: {
            ...state.functionPlotter,
            ...(config as Partial<FunctionPlotterLiteRenderProps>),
          },
        };
      },
      reset(state) {
        return {
          ...state,
          functionPlotter: cloneState(defaultFunctionAlgebraRuntimeState.functionPlotter),
        };
      },
    },
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
      componentIds: [componentIds.sliderGroup],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue:
            return {
              ...state,
              sliderValues: {
                ...state.sliderValues,
                [command.params.sliderId]: command.params.value,
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider:
          case FUNCTION_ALGEBRA_COMMAND_TYPES.unlockSlider:
            return {
              ...state,
              sliderGroup: {
                ...state.sliderGroup,
                sliders: state.sliderGroup.sliders.map((item) =>
                  item.id === command.params.sliderId
                    ? { ...item, locked: command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider }
                    : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetSliders:
            return {
              ...state,
              sliderGroup: cloneState(defaultFunctionAlgebraRuntimeState.sliderGroup),
              sliderValues: cloneState(defaultFunctionAlgebraRuntimeState.sliderValues),
            };
          default:
            throw new Error(`滑块组适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return {
          sliderGroup: state.sliderGroup,
          sliderValues: state.sliderValues,
        };
      },
      importConfig(state, config) {
        const nextConfig = config as {
          sliderGroup?: Partial<ParameterSliderGroupRenderProps>;
          sliderValues?: Record<string, number>;
        };
        return {
          ...state,
          sliderGroup: { ...state.sliderGroup, ...nextConfig.sliderGroup },
          sliderValues: nextConfig.sliderValues ?? state.sliderValues,
        };
      },
      reset(state) {
        return {
          ...state,
          sliderGroup: cloneState(defaultFunctionAlgebraRuntimeState.sliderGroup),
          sliderValues: cloneState(defaultFunctionAlgebraRuntimeState.sliderValues),
        };
      },
    },
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
      componentIds: [componentIds.equationBoard],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression:
            return {
              ...state,
              equationBoard: { ...state.equationBoard, leftExpression: command.params.expression },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.replaceRightExpression:
            return {
              ...state,
              equationBoard: { ...state.equationBoard, rightExpression: command.params.expression },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep:
            return {
              ...state,
              equationBoard: {
                ...state.equationBoard,
                transformationHistory: [
                  ...(state.equationBoard.transformationHistory ?? []),
                  command.params.step,
                ],
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetEquationBoard:
            return {
              ...state,
              equationBoard: cloneState(defaultFunctionAlgebraRuntimeState.equationBoard),
            };
          default:
            throw new Error(`方程板适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.equationBoard;
      },
      importConfig(state, config) {
        return {
          ...state,
          equationBoard: {
            ...state.equationBoard,
            ...(config as Partial<EquationBalanceBoardRenderProps>),
          },
        };
      },
      reset(state) {
        return {
          ...state,
          equationBoard: cloneState(defaultFunctionAlgebraRuntimeState.equationBoard),
        };
      },
    },
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard,
      componentIds: [componentIds.algebraTiles],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.addTile:
            return {
              ...state,
              algebraTiles: {
                ...state.algebraTiles,
                terms: [...state.algebraTiles.terms, command.params.tile],
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.removeTile:
            return {
              ...state,
              algebraTiles: {
                ...state.algebraTiles,
                terms: state.algebraTiles.terms.filter((item) => item.id !== command.params.tileId),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile:
            return {
              ...state,
              algebraTiles: {
                ...state.algebraTiles,
                terms: state.algebraTiles.terms.map((item) =>
                  item.id === command.params.tileId
                    ? { ...item, x: command.params.x, y: command.params.y }
                    : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetTiles:
            return {
              ...state,
              algebraTiles: cloneState(defaultFunctionAlgebraRuntimeState.algebraTiles),
            };
          default:
            throw new Error(`代数块适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.algebraTiles;
      },
      importConfig(state, config) {
        return {
          ...state,
          algebraTiles: {
            ...state.algebraTiles,
            ...(config as Partial<AlgebraTilesBoardRenderProps>),
          },
        };
      },
      reset(state) {
        return {
          ...state,
          algebraTiles: cloneState(defaultFunctionAlgebraRuntimeState.algebraTiles),
        };
      },
    },
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite,
      componentIds: [componentIds.numberLine],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.addPoint:
            return {
              ...state,
              numberLine: {
                ...state.numberLine,
                draggablePoints: [
                  ...state.numberLine.draggablePoints,
                  { id: command.params.pointId, value: command.params.value, color: "#4f7cff" },
                ],
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint:
            return {
              ...state,
              numberLine: {
                ...state.numberLine,
                draggablePoints: state.numberLine.draggablePoints.map((item) =>
                  item.id === command.params.pointId
                    ? { ...item, value: command.params.value }
                    : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.setInterval:
            return {
              ...state,
              numberLine: {
                ...state.numberLine,
                elements: state.numberLine.elements.map((item) =>
                  item.type === "interval" && item.id === command.params.intervalId
                    ? { ...item, range: command.params.range }
                    : item,
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetNumberLine:
            return {
              ...state,
              numberLine: cloneState(defaultFunctionAlgebraRuntimeState.numberLine),
            };
          default:
            throw new Error(`数轴适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.numberLine;
      },
      importConfig(state, config) {
        return {
          ...state,
          numberLine: { ...state.numberLine, ...(config as Partial<NumberLineLiteRenderProps>) },
        };
      },
      reset(state) {
        return {
          ...state,
          numberLine: cloneState(defaultFunctionAlgebraRuntimeState.numberLine),
        };
      },
    },
    {
      componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
      componentIds: [componentIds.sequence],
      executeCommand(state, command) {
        switch (command.type) {
          case FUNCTION_ALGEBRA_COMMAND_TYPES.setSequenceFormula:
            return {
              ...state,
              sequence: { ...state.sequence, formula: command.params.formula },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm:
            return {
              ...state,
              sequence: {
                ...state.sequence,
                maxTerms: Math.min(
                  state.sequence.initialTerms.length,
                  state.sequence.maxTerms + (command.params.count ?? 1),
                ),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.showPartialSum:
            return {
              ...state,
              sequence: {
                ...state.sequence,
                showPartialSum: command.params.count > 0,
                maxTerms: Math.max(state.sequence.maxTerms, command.params.count),
              },
            };
          case FUNCTION_ALGEBRA_COMMAND_TYPES.resetSequence:
            return {
              ...state,
              sequence: cloneState(defaultFunctionAlgebraRuntimeState.sequence),
            };
          default:
            throw new Error(`数列适配器不支持指令：${command.type}`);
        }
      },
      exportConfig(state) {
        return state.sequence;
      },
      importConfig(state, config) {
        return {
          ...state,
          sequence: { ...state.sequence, ...(config as Partial<SequenceVisualizerRenderProps>) },
        };
      },
      reset(state) {
        return {
          ...state,
          sequence: cloneState(defaultFunctionAlgebraRuntimeState.sequence),
        };
      },
    },
  ],
};
