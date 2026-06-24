import type {
  BoundaryRuleProvider,
  CommandBoundaryRule,
  CommandMetadata,
  CommandMetadataProvider,
  GatewayPolicy,
} from "@zhiqiran/ai-command-gateway";
import {
  BASIC_CANVAS_COMMAND_TYPES,
  BASIC_CANVAS_COMPONENT_TYPES,
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
  type TeachingCommandType,
  type TeachingComponentType,
} from "@zhiqiran/protocol";

interface TeachingComponentCommandCatalogItem {
  readonly componentType: TeachingComponentType;
  readonly allowedTargets: readonly string[];
  readonly commandTypes: readonly TeachingCommandType[];
}

export const DEFAULT_TEACHING_COMPONENT_COMMAND_CATALOG = [
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    allowedTargets: ["demo-math-canvas"],
    commandTypes: [
      BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
      BASIC_CANVAS_COMMAND_TYPES.setBackground,
      BASIC_CANVAS_COMMAND_TYPES.freezeInteraction,
      BASIC_CANVAS_COMMAND_TYPES.resumeInteraction,
      BASIC_CANVAS_COMMAND_TYPES.exportSnapshot,
    ],
  },
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
    allowedTargets: ["demo-math-viewport"],
    commandTypes: [
      BASIC_CANVAS_COMMAND_TYPES.fitViewport,
      BASIC_CANVAS_COMMAND_TYPES.panTo,
      BASIC_CANVAS_COMMAND_TYPES.zoomTo,
      BASIC_CANVAS_COMMAND_TYPES.resetViewport,
      BASIC_CANVAS_COMMAND_TYPES.followElement,
    ],
  },
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.axisSystem,
    allowedTargets: ["demo-axis-system"],
    commandTypes: [
      BASIC_CANVAS_COMMAND_TYPES.toggleGrid,
      BASIC_CANVAS_COMMAND_TYPES.setAxisLabels,
      BASIC_CANVAS_COMMAND_TYPES.highlightAxis,
      BASIC_CANVAS_COMMAND_TYPES.setTickDensity,
    ],
  },
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.annotationLayer,
    allowedTargets: ["demo-annotation-layer"],
    commandTypes: [
      BASIC_CANVAS_COMMAND_TYPES.addAnnotation,
      BASIC_CANVAS_COMMAND_TYPES.updateAnnotation,
      BASIC_CANVAS_COMMAND_TYPES.removeAnnotation,
      BASIC_CANVAS_COMMAND_TYPES.highlightElement,
      BASIC_CANVAS_COMMAND_TYPES.circleElement,
      BASIC_CANVAS_COMMAND_TYPES.showHintBubble,
      BASIC_CANVAS_COMMAND_TYPES.clearTemporaryAnnotations,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    allowedTargets: ["demo-function-plotter"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.setFunction,
      FUNCTION_ALGEBRA_COMMAND_TYPES.updateFunctionExpr,
      FUNCTION_ALGEBRA_COMMAND_TYPES.setFunctionStyle,
      FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction,
      FUNCTION_ALGEBRA_COMMAND_TYPES.traceFunction,
      FUNCTION_ALGEBRA_COMMAND_TYPES.showVertex,
      FUNCTION_ALGEBRA_COMMAND_TYPES.showIntercepts,
      FUNCTION_ALGEBRA_COMMAND_TYPES.showAxisOfSymmetry,
      FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
      FUNCTION_ALGEBRA_COMMAND_TYPES.addNormalLine,
      FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
      FUNCTION_ALGEBRA_COMMAND_TYPES.shadeRegion,
      FUNCTION_ALGEBRA_COMMAND_TYPES.compareFunctions,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetPlot,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
    allowedTargets: ["demo-parameter-slider-group"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
      FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider,
      FUNCTION_ALGEBRA_COMMAND_TYPES.unlockSlider,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetSliders,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
    allowedTargets: ["demo-equation-balance-board"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression,
      FUNCTION_ALGEBRA_COMMAND_TYPES.replaceRightExpression,
      FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetEquationBoard,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard,
    allowedTargets: ["demo-algebra-tiles-board"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.addTile,
      FUNCTION_ALGEBRA_COMMAND_TYPES.removeTile,
      FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetTiles,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite,
    allowedTargets: ["demo-number-line-lite"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.addPoint,
      FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint,
      FUNCTION_ALGEBRA_COMMAND_TYPES.setInterval,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetNumberLine,
    ],
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
    allowedTargets: ["demo-sequence-visualizer"],
    commandTypes: [
      FUNCTION_ALGEBRA_COMMAND_TYPES.setSequenceFormula,
      FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm,
      FUNCTION_ALGEBRA_COMMAND_TYPES.showPartialSum,
      FUNCTION_ALGEBRA_COMMAND_TYPES.resetSequence,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
    allowedTargets: ["demo-geometry-board"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.addPoint,
      GEOMETRY_COMMAND_TYPES.addSegment,
      GEOMETRY_COMMAND_TYPES.addCircle,
      GEOMETRY_COMMAND_TYPES.highlightShape,
      GEOMETRY_COMMAND_TYPES.resetGeometryBoard,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
    allowedTargets: ["demo-point-set"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.movePoint,
      GEOMETRY_COMMAND_TYPES.setPointPosition,
      GEOMETRY_COMMAND_TYPES.renamePoint,
      GEOMETRY_COMMAND_TYPES.highlightPoint,
      GEOMETRY_COMMAND_TYPES.showPointCoordinates,
      GEOMETRY_COMMAND_TYPES.hidePointCoordinates,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard,
    allowedTargets: ["demo-segment-angle-board"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.highlightAngle,
      GEOMETRY_COMMAND_TYPES.drawBisector,
      GEOMETRY_COMMAND_TYPES.drawPerpendicular,
      GEOMETRY_COMMAND_TYPES.drawParallel,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.triangleLab,
    allowedTargets: ["demo-triangle-lab"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.moveVertex,
      GEOMETRY_COMMAND_TYPES.showTriangleCenter,
      GEOMETRY_COMMAND_TYPES.drawAltitude,
      GEOMETRY_COMMAND_TYPES.drawMedian,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
    allowedTargets: ["demo-circle-lab"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.setRadius,
      GEOMETRY_COMMAND_TYPES.drawTangent,
      GEOMETRY_COMMAND_TYPES.highlightArc,
    ],
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
    allowedTargets: ["demo-polygon-lab"],
    commandTypes: [
      GEOMETRY_COMMAND_TYPES.moveVertex,
      GEOMETRY_COMMAND_TYPES.addDiagonals,
      GEOMETRY_COMMAND_TYPES.showAreaDecomposition,
      GEOMETRY_COMMAND_TYPES.regularizePolygon,
    ],
  },
] as const satisfies readonly TeachingComponentCommandCatalogItem[];

function toCommandMetadata(
  item: TeachingComponentCommandCatalogItem,
): readonly CommandMetadata<TeachingCommandType, TeachingComponentType>[] {
  return item.commandTypes.map((commandType) => ({
    commandType,
    componentType: item.componentType,
    allowedTargets: item.allowedTargets,
  }));
}

export const DEFAULT_TEACHING_COMMAND_METADATA =
  DEFAULT_TEACHING_COMPONENT_COMMAND_CATALOG.flatMap(toCommandMetadata);

export const DEFAULT_TEACHING_BOUNDARY_RULES: readonly CommandBoundaryRule<
  TeachingCommandType,
  TeachingComponentType
>[] = [
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    commandType: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
    paramPath: "width",
    kind: "number",
    required: true,
    min: 200,
    max: 4096,
  },
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathCanvas2D,
    commandType: BASIC_CANVAS_COMMAND_TYPES.resizeCanvas,
    paramPath: "height",
    kind: "number",
    required: true,
    min: 200,
    max: 2160,
  },
  {
    componentType: BASIC_CANVAS_COMPONENT_TYPES.mathViewport,
    commandType: BASIC_CANVAS_COMMAND_TYPES.zoomTo,
    paramPath: "zoomFactor",
    kind: "number",
    min: 0.1,
    max: 10,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
    paramPath: "value",
    kind: "number",
    required: true,
    min: -20,
    max: 20,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent,
    paramPath: "atX",
    kind: "number",
    required: true,
    min: -100,
    max: 100,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addNormalLine,
    paramPath: "atX",
    kind: "number",
    required: true,
    min: -100,
    max: 100,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
    paramPath: "x1",
    kind: "number",
    required: true,
    min: -100,
    max: 100,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine,
    paramPath: "x2",
    kind: "number",
    required: true,
    min: -100,
    max: 100,
  },
  {
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    commandType: FUNCTION_ALGEBRA_COMMAND_TYPES.shadeRegion,
    paramPath: "opacity",
    kind: "number",
    min: 0,
    max: 1,
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
    commandType: GEOMETRY_COMMAND_TYPES.setRadius,
    paramPath: "radius",
    kind: "number",
    required: true,
    min: 0.1,
    max: 100,
  },
  {
    componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
    commandType: GEOMETRY_COMMAND_TYPES.addPoint,
    paramPath: "label",
    kind: "string",
    maxLength: 16,
  },
];

export const DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER: CommandMetadataProvider<
  TeachingCommandType,
  TeachingComponentType
> = {
  listCommandMetadata() {
    return DEFAULT_TEACHING_COMMAND_METADATA;
  },
};

export const DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER: BoundaryRuleProvider<
  TeachingCommandType,
  TeachingComponentType
> = {
  listBoundaryRules() {
    return DEFAULT_TEACHING_BOUNDARY_RULES;
  },
};

export const DEFAULT_TEACHING_GATEWAY_POLICY: GatewayPolicy<
  TeachingCommandType,
  TeachingComponentType
> = {
  maxTtlMs: 60_000,
  metadataProvider: DEFAULT_TEACHING_COMMAND_METADATA_PROVIDER,
  boundaryRuleProvider: DEFAULT_TEACHING_BOUNDARY_RULE_PROVIDER,
};
