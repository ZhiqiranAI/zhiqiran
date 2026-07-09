import { createElement } from "react";
import type { EquationTransformationStep } from "@zhiqiran/shared-types";

import {
  AlgebraTilesBoard,
  DataPlotBoard,
  DerivativeExplorer,
  DistributionBoard,
  EquationBalanceBoard,
  FunctionPlotterLite,
  IntegralAreaBoard,
  LimitExplorer,
  MonotonicityBoard,
  NumberLineLite,
  ParameterSliderGroup,
  SequenceVisualizer,
  TableBoard,
} from "@zhiqiran/function-algebra";
import {
  CircleLab,
  GeometryBoardLite,
  PointSet,
  PolygonLab,
  SegmentAndAngleBoard,
  TriangleLab,
} from "@zhiqiran/geometry-lab";
import {
  FUNCTION_ALGEBRA_COMMAND_TYPES,
  FUNCTION_ALGEBRA_COMPONENT_TYPES,
  GEOMETRY_COMMAND_TYPES,
  GEOMETRY_COMPONENT_TYPES,
} from "@zhiqiran/protocol";

import {
  createCommandEnvelope,
  createLocalDescriptor,
  defineComponent,
  success,
  unknownCommand,
} from "./definition-helpers";
import type {
  AlgebraTilesDemoConfig,
  CircleLabDemoConfig,
  DataPlotDemoConfig,
  DerivativeDemoConfig,
  DistributionDemoConfig,
  EquationBalanceDemoConfig,
  FunctionPlotterDemoConfig,
  GeometryBoardDemoConfig,
  IntegralAreaDemoConfig,
  LabComponentDefinition,
  LimitDemoConfig,
  MonotonicityDemoConfig,
  NumberLineLiteDemoConfig,
  ParameterSliderDemoConfig,
  PointSetDemoConfig,
  PolygonLabDemoConfig,
  SegmentAngleDemoConfig,
  SequenceDemoConfig,
  TableDemoConfig,
  TriangleLabDemoConfig,
} from "./types";

const functionPlotterConfig: FunctionPlotterDemoConfig = {
  id: "function-plotter",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
  title: "函数绘图板",
  functions: [
    {
      id: "linear-main",
      expr: "0.5 * x + 1",
      color: "#4f7cff",
      lineWidth: 4,
      lineStyle: "solid",
      visible: true,
      label: "y = 0.5x + 1",
    },
    {
      id: "quadratic-main",
      expr: "0.2 * x^2 - 1",
      color: "#f97316",
      lineWidth: 3,
      lineStyle: "dashed",
      visible: true,
      label: "y = 0.2x^2 - 1",
    },
  ],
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
  linkedSliders: [],
  highlightedFunctionIds: [],
  tracedFunctionIds: [],
  referenceLines: [],
  shadedRegions: [],
  comparison: null,
};

const parameterSliderConfig: ParameterSliderDemoConfig = {
  id: "parameter-slider-group",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
  title: "参数滑杆组",
  sliders: [
    { id: "slider-a", label: "斜率 a", value: 0.5 },
    { id: "slider-b", label: "截距 b", value: 1 },
  ],
  min: -5,
  max: 10,
  step: 0.25,
  defaultValue: 0,
  showValue: true,
  formatValue: "0.00",
  layout: "vertical",
  bindTargets: ["a", "b"],
};

const equationBalanceConfig: EquationBalanceDemoConfig = {
  id: "equation-balance-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
  title: "等式平衡板",
  leftExpression: "x^2 + 2x + 1",
  rightExpression: "9",
  showEqualsSign: true,
  showTransformationHistory: true,
  allowTermDrag: true,
  allowStepValidation: true,
  showSimplificationHints: true,
  transformationHistory: [],
};

const algebraTilesConfig: AlgebraTilesDemoConfig = {
  id: "algebra-tiles-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard,
  title: "代数积木板",
  terms: [
    { id: "tile-x2", label: "x^2", value: 1, widthUnits: 2, heightUnits: 2, x: 0, y: 0 },
    { id: "tile-x", label: "x", value: 1, widthUnits: 2, heightUnits: 1, x: 3, y: 0 },
    { id: "tile-one", label: "1", value: 1, widthUnits: 1, heightUnits: 1, x: 2, y: 2 },
  ],
  tileTheme: "classic",
  showLabels: true,
  allowDrag: true,
  snapToGrid: true,
  showAreaValues: true,
};

const numberLineLiteConfig: NumberLineLiteDemoConfig = {
  id: "number-line-lite",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite,
  title: "数轴轻量板",
  range: [-5, 7],
  tickStep: 1,
  showTickLabels: true,
  showArrows: true,
  showZero: true,
  elements: [
    {
      id: "interval-a",
      type: "interval",
      range: [-2, 3],
      color: "#78a6ff",
      leftEndpointStyle: "open",
      rightEndpointStyle: "closed",
    },
  ],
  draggablePoints: [{ id: "drag-1", value: 1, color: "#eb5757" }],
  snapToInteger: true,
  showIntervals: true,
  showDirectionHint: true,
};

const sequenceConfig: SequenceDemoConfig = {
  id: "sequence-visualizer",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
  title: "数列可视化",
  sequenceType: "recursive",
  formula: "a_n = a_(n-1) - 2",
  initialTerms: [6, 4, 2, 0, -2, -4],
  showBars: true,
  showPoints: true,
  showPartialSum: true,
  showLimitHint: true,
  maxTerms: 4,
};

const derivativeConfig: DerivativeDemoConfig = {
  id: "derivative-explorer",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.derivativeExplorer,
  title: "导数探索板",
  expression: "x^2",
  xRange: [-5, 5],
  yRange: [-5, 5],
  initialPointX: 1,
  showDerivativeGraph: true,
};

const limitConfig: LimitDemoConfig = {
  id: "limit-explorer",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.limitExplorer,
  title: "极限探索板",
  expression: "sin(x)/x",
  xRange: [-5, 5],
  yRange: [-2, 2],
};

const monotonicityConfig: MonotonicityDemoConfig = {
  id: "monotonicity-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.monotonicityBoard,
  title: "单调性探索板",
  expression: "x^3 - 3x",
  xRange: [-3, 3],
  yRange: [-5, 5],
};

const integralAreaConfig: IntegralAreaDemoConfig = {
  id: "integral-area-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.integralAreaBoard,
  title: "定积分探索板",
  expression: "x^2",
  xRange: [0, 3],
  yRange: [0, 10],
  initialInterval: [0, 2],
  initialSubdivisions: 4,
  initialMethod: "left",
};

const dataPlotConfig: DataPlotDemoConfig = {
  id: "data-plot-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.dataPlotBoard,
  title: "统计图表面板",
  chartType: "scatter",
  series: [
    {
      id: "series-a",
      label: "A 组",
      color: "#2563eb",
      points: [
        { x: 1, y: 3 },
        { x: 2, y: 4.2 },
        { x: 3.2, y: 4.8 },
        { x: 4.1, y: 5.6 },
      ],
    },
    {
      id: "series-b",
      label: "B 组",
      color: "#f97316",
      points: [
        { x: 1.4, y: 1.8 },
        { x: 2.5, y: 3 },
        { x: 3.4, y: 4.1 },
        { x: 4.4, y: 4.9 },
      ],
    },
  ],
  xRange: [0, 6],
  yRange: [0, 7],
  filterRange: null,
  showMeanLine: true,
  showMedianLine: true,
  showTrendLine: true,
  highlightedSeriesId: null,
  highlightedPointIndex: null,
  histogramBinCount: 6,
};

const distributionConfig: DistributionDemoConfig = {
  id: "distribution-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.distributionBoard,
  title: "分布分析面板",
  data: [48, 52, 53, 55, 55, 58, 60, 61, 64, 75],
  comparisonSeries: [
    { id: "compare-b", label: "B 班", color: "#7c3aed", values: [42, 45, 46, 51, 52, 54, 57, 58, 62, 68] },
  ],
  binCount: 6,
  showOutliers: true,
  showQuartiles: true,
  highlightedBinIndex: null,
};

const tableConfig: TableDemoConfig = {
  id: "table-board",
  type: FUNCTION_ALGEBRA_COMPONENT_TYPES.tableBoard,
  title: "数据表编辑面板",
  columns: [
    { id: "x", label: "x", type: "number" },
    { id: "fx", label: "f(x)", type: "number" },
    { id: "note", label: "备注", type: "text" },
  ],
  rows: [
    { x: 0, fx: 1, note: "起点" },
    { x: 1, fx: 1.5, note: "斜率稳定" },
    { x: 2, fx: 2, note: "趋势上升" },
  ],
  editable: true,
  showRowNumbers: true,
  allowAddRow: true,
  allowDeleteRow: true,
  highlightedCell: { rowIndex: 1, columnId: "fx" },
};

const geometryBoardConfig: GeometryBoardDemoConfig = {
  id: "geometry-board-lite",
  type: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
  title: "几何画板",
  elements: [
    { id: "point-a", type: "point", position: { x: -4, y: 2 }, label: "A" },
    { id: "point-b", type: "point", position: { x: 3, y: 3 }, label: "B" },
    { id: "segment-ab", type: "segment", from: { x: -4, y: 2 }, to: { x: 3, y: 3 }, label: "AB" },
  ],
  showGrid: true,
  showCoordinates: true,
  showMeasurements: true,
  snapToGrid: true,
  snapToAngle: false,
  allowConstruction: true,
  allowDrag: true,
  theme: "classic",
};

const pointSetConfig: PointSetDemoConfig = {
  id: "point-set",
  type: GEOMETRY_COMPONENT_TYPES.pointSet,
  title: "点集板",
  points: [
    { id: "p1", label: "P", position: { x: -4, y: 2 } },
    { id: "p2", label: "Q", position: { x: -1, y: 3.5 } },
    { id: "p3", label: "R", position: { x: 2, y: 1.2 } },
  ],
  labelMode: "nameWithCoordinates",
  showCoordinates: true,
  draggable: true,
  constraint: "保持在第一象限",
  style: "soft",
};

const segmentAngleConfig: SegmentAngleDemoConfig = {
  id: "segment-angle-board",
  type: GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard,
  title: "线段与角板",
  points: [
    { id: "a", label: "A", position: { x: -4, y: -1 } },
    { id: "b", label: "B", position: { x: 3, y: -2 } },
    { id: "c", label: "C", position: { x: -1, y: 4 } },
  ],
  segments: [
    { id: "ab", startId: "a", endId: "b" },
    { id: "bc", startId: "b", endId: "c" },
  ],
  angles: [{ id: "angle-a", vertexId: "a", fromId: "b", toId: "c" }],
  showLengths: true,
  showAngleValues: true,
  showBisector: false,
  showPerpendicularMarker: false,
  showParallelMarker: false,
};

const triangleLabConfig: TriangleLabDemoConfig = {
  id: "triangle-lab",
  type: GEOMETRY_COMPONENT_TYPES.triangleLab,
  title: "三角形实验板",
  vertices: [
    { x: -4, y: -1 },
    { x: 4, y: -2 },
    { x: -1, y: 4 },
  ],
  showSideLengths: true,
  showAngles: true,
  showArea: true,
  showPerimeter: true,
  showAltitude: false,
  showMedian: false,
  showAngleBisector: false,
  showCircumcenter: false,
  showIncenter: false,
  showCentroid: true,
  showOrthocenter: false,
};

const circleLabConfig: CircleLabDemoConfig = {
  id: "circle-lab",
  type: GEOMETRY_COMPONENT_TYPES.circleLab,
  title: "圆实验板",
  center: { x: 0, y: 0 },
  radius: 3.5,
  showRadius: true,
  showDiameter: true,
  showChord: true,
  showArc: true,
  showSector: false,
  showTangent: false,
  showCentralAngle: true,
  showInscribedAngle: false,
};

const polygonLabConfig: PolygonLabDemoConfig = {
  id: "polygon-lab",
  type: GEOMETRY_COMPONENT_TYPES.polygonLab,
  title: "多边形实验板",
  polygonType: "hexagon",
  vertices: [
    { x: -4, y: 0 },
    { x: -1.5, y: 4 },
    { x: 2.5, y: 3.5 },
    { x: 4.5, y: 0.5 },
    { x: 2, y: -3.5 },
    { x: -2.5, y: -3 },
  ],
  showInteriorAngles: true,
  showExteriorAngles: false,
  showDiagonals: true,
  showArea: true,
  allowVertexDrag: true,
};

const functionPlotterDefinition = defineComponent<FunctionPlotterDemoConfig>({
  id: "function-plotter",
  title: "函数绘图板",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
  description: "展示多函数绘制、参考线、高亮和图像属性变化。",
  focus: "函数图像与参考线",
  coverage: ["functions", "showIntercepts", "showLegend", "referenceLines"],
  planReference: "6.1",
  tags: ["函数绘图", "参考线", "代数"],
  defaultConfig: functionPlotterConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-plot-highlight",
    targetComponentId: functionPlotterConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction,
    params: { functionId: "quadratic-main" },
  }),
  configFields: [
    { path: "functions.0.expr", label: "函数 A 表达式", description: "第一条函数表达式。", kind: "text" },
    { path: "functions.1.expr", label: "函数 B 表达式", description: "第二条函数表达式。", kind: "text" },
    { path: "showIntercepts", label: "显示截距", description: "切换截距展示。", kind: "switch" },
    { path: "showLegend", label: "显示图例", description: "切换图例展示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "函数图像类动作。", kind: "select", options: [
      { label: "高亮函数", value: FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction },
      { label: "显示顶点", value: FUNCTION_ALGEBRA_COMMAND_TYPES.showVertex },
      { label: "重置图像", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetPlot },
    ] },
    { path: "params.functionId", label: "函数 ID", description: "目标函数标识。", kind: "text" },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(FunctionPlotterLite, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { functionCount: config.functions.length });
  },
  createSummary(config) {
    return [
      { label: "函数数量", value: String(config.functions.length) },
      { label: "截距展示", value: config.showIntercepts ? "开启" : "关闭" },
      { label: "图例", value: config.showLegend ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction) {
      const functionId = String((command.params as { functionId?: string }).functionId ?? "");
      return success(
        { ...config, highlightedFunctionIds: [functionId].filter(Boolean) },
        "函数已高亮",
        "目标函数已被高亮标记。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.showVertex) {
      return success(
        { ...config, showVertex: true, showVertexCoordinates: true },
        "顶点已显示",
        "顶点与坐标标注已经开启。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetPlot) {
      return success(config, "图像已重置", "函数绘图组件重新挂载。", true);
    }
    return unknownCommand(config, "函数绘图板", String(command.type ?? ""));
  },
});

function createSimpleMathDefinition<TConfig extends EquationBalanceDemoConfig | AlgebraTilesDemoConfig | NumberLineLiteDemoConfig | SequenceDemoConfig | DerivativeDemoConfig | LimitDemoConfig | MonotonicityDemoConfig | IntegralAreaDemoConfig | DataPlotDemoConfig | DistributionDemoConfig | TableDemoConfig | GeometryBoardDemoConfig | PointSetDemoConfig | SegmentAngleDemoConfig | TriangleLabDemoConfig | CircleLabDemoConfig | PolygonLabDemoConfig | ParameterSliderDemoConfig>(
  definition: LabComponentDefinition<TConfig>,
): LabComponentDefinition<TConfig> {
  return defineComponent(definition);
}

const parameterSliderDefinition = createSimpleMathDefinition<ParameterSliderDemoConfig>({
  id: "parameter-slider-group",
  title: "参数滑杆组",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
  description: "调节参数值并观察格式化输出与布局变化。",
  focus: "参数联动与布局",
  coverage: ["sliders", "formatValue", "layout"],
  planReference: "6.2",
  tags: ["滑杆", "参数联动"],
  defaultConfig: parameterSliderConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-slider",
    targetComponentId: parameterSliderConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue,
    params: { sliderId: "slider-a", value: 2 },
  }),
  configFields: [
    { path: "sliders.0.value", label: "滑杆 A 值", description: "第一个滑杆值。", kind: "number", min: -5, max: 10, step: 0.25 },
    { path: "sliders.1.value", label: "滑杆 B 值", description: "第二个滑杆值。", kind: "number", min: -5, max: 10, step: 0.25 },
    { path: "layout", label: "布局方向", description: "滑杆布局方式。", kind: "select", options: [
      { label: "纵向排列", value: "vertical" },
      { label: "横向排列", value: "horizontal" },
    ] },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "滑杆类动作。", kind: "select", options: [
      { label: "设置值", value: FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue },
      { label: "锁定滑杆", value: FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider },
      { label: "重置滑杆", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetSliders },
    ] },
    { path: "params.sliderId", label: "滑杆 ID", description: "目标滑杆标识。", kind: "text" },
    { path: "params.value", label: "目标值", description: "写入的新值。", kind: "number", min: -5, max: 10, step: 0.25 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(ParameterSliderGroup, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { sliderCount: config.sliders.length });
  },
  createSummary(config) {
    return [
      { label: "滑杆数量", value: String(config.sliders.length) },
      { label: "布局", value: config.layout },
      { label: "显示值", value: config.showValue ? "是" : "否" },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { sliderId?: string; value?: number };
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue) {
      return success(
        {
          ...config,
          sliders: config.sliders.map((slider) =>
            slider.id === params.sliderId ? { ...slider, value: Number(params.value ?? slider.value) } : slider,
          ),
        },
        "滑杆值已更新",
        "目标滑杆已写入新的参数值。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider) {
      return success(
        {
          ...config,
          sliders: config.sliders.map((slider) =>
            slider.id === params.sliderId ? { ...slider, locked: true } : slider,
          ),
        },
        "滑杆已锁定",
        "目标滑杆已进入锁定状态。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetSliders) {
      return success(config, "滑杆已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return unknownCommand(config, "参数滑杆组", String(command.type ?? ""));
  },
});

const equationBalanceDefinition = createSimpleMathDefinition<EquationBalanceDemoConfig>({
  id: "equation-balance-board",
  title: "等式平衡板",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
  description: "用于观察左右式替换、变形历史和提示能力。",
  focus: "变形历史与等式平衡",
  coverage: ["leftExpression", "rightExpression", "transformationHistory"],
  planReference: "6.3",
  tags: ["等式平衡", "变形"],
  defaultConfig: equationBalanceConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-balance",
    targetComponentId: equationBalanceConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep,
    params: { step: "两边同时减 1" },
  }),
  configFields: [
    { path: "leftExpression", label: "左侧表达式", description: "等号左边内容。", kind: "text" },
    { path: "rightExpression", label: "右侧表达式", description: "等号右边内容。", kind: "text" },
    { path: "showSimplificationHints", label: "化简提示", description: "切换化简提示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "平衡板类动作。", kind: "select", options: [
      { label: "替换左式", value: FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression },
      { label: "追加变形步骤", value: FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep },
      { label: "重置平衡板", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetEquationBoard },
    ] },
    { path: "params.expression", label: "表达式", description: "替换写入的新表达式。", kind: "text" },
    { path: "params.step", label: "步骤", description: "追加的变形步骤。", kind: "text" },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(EquationBalanceBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "左式", value: config.leftExpression },
      { label: "右式", value: config.rightExpression },
      { label: "历史步骤", value: String(config.transformationHistory?.length ?? 0) },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { expression?: string; step?: string };
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression) {
      return success<EquationBalanceDemoConfig>(
        { ...config, leftExpression: String(params.expression ?? config.leftExpression) },
        "左式已替换",
        "左侧表达式已更新。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep) {
      const nextStep: EquationTransformationStep = {
        id: `step-${(config.transformationHistory?.length ?? 0) + 1}`,
        expression: String(params.step ?? "新增步骤"),
      };
      return success(
        { ...config, transformationHistory: [...(config.transformationHistory ?? []), nextStep] },
        "变形步骤已追加",
        "新的变形记录已加入历史区。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetEquationBoard) {
      return success(config, "平衡板已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return unknownCommand(config, "等式平衡板", String(command.type ?? ""));
  },
});

const algebraTilesDefinition = createSimpleMathDefinition<AlgebraTilesDemoConfig>({
  id: "algebra-tiles-board",
  title: "代数积木板",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard,
  description: "用于观察积木拖拽、格点吸附和面积数值。",
  focus: "积木摆放与面积关系",
  coverage: ["terms", "snapToGrid", "showAreaValues"],
  planReference: "6.4",
  tags: ["代数积木", "面积"],
  defaultConfig: algebraTilesConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-tiles",
    targetComponentId: algebraTilesConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile,
    params: { tileId: "tile-x", x: 4, y: 1 },
  }),
  configFields: [
    { path: "showLabels", label: "显示标签", description: "切换积木标签。", kind: "switch" },
    { path: "snapToGrid", label: "网格吸附", description: "切换网格吸附。", kind: "switch" },
    { path: "showAreaValues", label: "面积数值", description: "切换面积值展示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "积木类动作。", kind: "select", options: [
      { label: "移动积木", value: FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile },
      { label: "添加积木", value: FUNCTION_ALGEBRA_COMMAND_TYPES.addTile },
      { label: "重置积木", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetTiles },
    ] },
    { path: "params.tileId", label: "积木 ID", description: "目标积木标识。", kind: "text" },
    { path: "params.x", label: "X", description: "目标 X 坐标。", kind: "number", step: 1 },
    { path: "params.y", label: "Y", description: "目标 Y 坐标。", kind: "number", step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(AlgebraTilesBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { tileCount: config.terms.length });
  },
  createSummary(config) {
    return [
      { label: "积木数量", value: String(config.terms.length) },
      { label: "网格吸附", value: config.snapToGrid ? "开启" : "关闭" },
      { label: "面积数值", value: config.showAreaValues ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { tileId?: string; x?: number; y?: number };
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile) {
      return success(
        {
          ...config,
          terms: config.terms.map((item) =>
            item.id === params.tileId
              ? { ...item, x: Number(params.x ?? item.x), y: Number(params.y ?? item.y) }
              : item,
          ),
        },
        "积木已移动",
        "目标积木位置已更新。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetTiles) {
      return success(config, "积木板已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return success(config, "积木指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const numberLineLiteDefinition = createSimpleMathDefinition<NumberLineLiteDemoConfig>({
  id: "number-line-lite",
  title: "数轴轻量板",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite,
  description: "用于演示数轴区间、拖拽点和方向提示。",
  focus: "区间与点位",
  coverage: ["range", "elements", "draggablePoints"],
  planReference: "6.5",
  tags: ["数轴", "区间"],
  defaultConfig: numberLineLiteConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-number-line-lite",
    targetComponentId: numberLineLiteConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint,
    params: { pointId: "drag-1", value: 3 },
  }),
  configFields: [
    { path: "range.0", label: "范围起点", description: "数轴最小值。", kind: "number", step: 1 },
    { path: "range.1", label: "范围终点", description: "数轴最大值。", kind: "number", step: 1 },
    { path: "showDirectionHint", label: "方向提示", description: "切换方向提示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "数轴轻量板动作。", kind: "select", options: [
      { label: "移动点", value: FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint },
      { label: "设置区间", value: FUNCTION_ALGEBRA_COMMAND_TYPES.setInterval },
      { label: "重置数轴", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetNumberLine },
    ] },
    { path: "params.pointId", label: "点 ID", description: "需要移动的点。", kind: "text" },
    { path: "params.value", label: "值", description: "点的新值。", kind: "number", step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(NumberLineLite, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "范围", value: `${config.range[0]} ~ ${config.range[1]}` },
      { label: "区间数", value: String(config.elements.length) },
      { label: "拖拽点数", value: String(config.draggablePoints.length) },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { pointId?: string; value?: number; intervalId?: string; range?: [number, number] };
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint) {
      return success(
        {
          ...config,
          draggablePoints: config.draggablePoints.map((item) =>
            item.id === params.pointId ? { ...item, value: Number(params.value ?? item.value) } : item,
          ),
        },
        "数轴点已移动",
        "目标点位已写入新值。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetNumberLine) {
      return success(config, "数轴已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return success(config, "数轴指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const sequenceDefinition = createSimpleMathDefinition<SequenceDemoConfig>({
  id: "sequence-visualizer",
  title: "数列可视化",
  group: "函数代数",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
  description: "同时展示柱状、点图、部分和与极限提示。",
  focus: "数列项增长与部分和",
  coverage: ["initialTerms", "showBars", "showPartialSum"],
  planReference: "6.6",
  tags: ["数列", "部分和"],
  defaultConfig: sequenceConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-sequence",
    targetComponentId: sequenceConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm,
    params: { count: 1 },
  }),
  configFields: [
    { path: "formula", label: "递推公式", description: "数列公式文本。", kind: "text" },
    { path: "maxTerms", label: "最大项数", description: "当前展示的项数。", kind: "number", min: 1, max: 10, step: 1 },
    { path: "showPartialSum", label: "部分和", description: "切换部分和展示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "数列类动作。", kind: "select", options: [
      { label: "揭示下一项", value: FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm },
      { label: "显示部分和", value: FUNCTION_ALGEBRA_COMMAND_TYPES.showPartialSum },
      { label: "重置数列", value: FUNCTION_ALGEBRA_COMMAND_TYPES.resetSequence },
    ] },
    { path: "params.count", label: "数量", description: "需要新增展示的项数。", kind: "number", min: 1, max: 5, step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(SequenceVisualizer, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "公式", value: config.formula },
      { label: "可见项数", value: String(config.maxTerms) },
      { label: "部分和", value: config.showPartialSum ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const count = Number((command.params as { count?: number }).count ?? 1);
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm) {
      return success(
        { ...config, maxTerms: Math.min(config.initialTerms.length, config.maxTerms + count) },
        "数列项已展开",
        "可见项数已经增加。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.showPartialSum) {
      return success(
        { ...config, showPartialSum: true, maxTerms: Math.max(config.maxTerms, count) },
        "部分和已显示",
        "部分和分析已开启。",
      );
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.resetSequence) {
      return success(config, "数列已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return unknownCommand(config, "数列可视化", String(command.type ?? ""));
  },
});

const derivativeDefinition = createSimpleMathDefinition<DerivativeDemoConfig>({
  id: "derivative-explorer",
  title: "导数探索板",
  group: "微积分",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.derivativeExplorer,
  description: "观察切点、切线与导函数图像联动。",
  focus: "切点与导函数",
  coverage: ["expression", "initialPointX", "showDerivativeGraph"],
  planReference: "8.2",
  tags: ["导数", "切线"],
  defaultConfig: derivativeConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-de",
    targetComponentId: derivativeConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.derivativeExplorer,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.setX,
    params: { x: 2 },
  }),
  configFields: [
    { path: "expression", label: "表达式", description: "函数表达式。", kind: "text" },
    { path: "initialPointX", label: "初始切点 X", description: "切点横坐标。", kind: "number", min: -5, max: 5, step: 0.5 },
    { path: "showDerivativeGraph", label: "导函数图像", description: "切换导函数图像显示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "导数板动作。", kind: "select", options: [
      { label: "设置切点", value: FUNCTION_ALGEBRA_COMMAND_TYPES.setX },
      { label: "显示切线", value: FUNCTION_ALGEBRA_COMMAND_TYPES.showTangent },
    ] },
    { path: "params.x", label: "X", description: "新的切点横坐标。", kind: "number", min: -5, max: 5, step: 0.5 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(DerivativeExplorer, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "表达式", value: config.expression },
      { label: "切点 X", value: String(config.initialPointX) },
      { label: "导函数图像", value: config.showDerivativeGraph ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const x = Number((command.params as { x?: number }).x ?? config.initialPointX);
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.setX) {
      return success({ ...config, initialPointX: x }, "切点已更新", "新的切点位置已同步到预览。");
    }
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.showTangent) {
      return success({ ...config, showDerivativeGraph: true }, "切线模式已启用", "导数分析相关辅助线已开启。");
    }
    return unknownCommand(config, "导数探索板", String(command.type ?? ""));
  },
});

const limitDefinition = createSimpleMathDefinition<LimitDemoConfig>({
  id: "limit-explorer",
  title: "极限探索板",
  group: "微积分",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.limitExplorer,
  description: "观察逼近值变化与局部邻域响应。",
  focus: "逼近过程",
  coverage: ["expression", "xRange", "yRange"],
  planReference: "8.1",
  tags: ["极限", "逼近"],
  defaultConfig: limitConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-limit",
    targetComponentId: limitConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.limitExplorer,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.setApproachValue,
    params: { value: 0 },
  }),
  configFields: [{ path: "expression", label: "表达式", description: "函数表达式。", kind: "text" }],
  commandFields: [
    { path: "type", label: "指令类型", description: "极限板动作。", kind: "select", options: [
      { label: "设置逼近值", value: FUNCTION_ALGEBRA_COMMAND_TYPES.setApproachValue },
    ] },
    { path: "params.value", label: "逼近值", description: "新的逼近点。", kind: "number", min: -5, max: 5, step: 0.5 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(LimitExplorer, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "表达式", value: config.expression },
      { label: "X 范围", value: `${config.xRange[0]} ~ ${config.xRange[1]}` },
      { label: "Y 范围", value: `${config.yRange[0]} ~ ${config.yRange[1]}` },
    ];
  },
  executeCommand(command, config) {
    return success(config, "极限指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const monotonicityDefinition = createSimpleMathDefinition<MonotonicityDemoConfig>({
  id: "monotonicity-board",
  title: "单调性探索板",
  group: "微积分",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.monotonicityBoard,
  description: "高亮单调区间并观察函数变化趋势。",
  focus: "单调区间与关键点",
  coverage: ["expression", "xRange", "yRange"],
  planReference: "8.3",
  tags: ["单调性", "区间"],
  defaultConfig: monotonicityConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-monotonicity",
    targetComponentId: monotonicityConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.monotonicityBoard,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.highlightIncreasingInterval,
    params: {},
  }),
  configFields: [{ path: "expression", label: "表达式", description: "函数表达式。", kind: "text" }],
  commandFields: [{ path: "type", label: "指令类型", description: "单调性动作。", kind: "select", options: [
    { label: "高亮增区间", value: FUNCTION_ALGEBRA_COMMAND_TYPES.highlightIncreasingInterval },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(MonotonicityBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "表达式", value: config.expression },
      { label: "X 范围", value: `${config.xRange[0]} ~ ${config.xRange[1]}` },
      { label: "Y 范围", value: `${config.yRange[0]} ~ ${config.yRange[1]}` },
    ];
  },
  executeCommand(command, config) {
    return success(config, "单调性指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const integralAreaDefinition = createSimpleMathDefinition<IntegralAreaDemoConfig>({
  id: "integral-area-board",
  title: "定积分探索板",
  group: "微积分",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.integralAreaBoard,
  description: "观察积分区间、细分数量与黎曼和变化。",
  focus: "积分区间与细分",
  coverage: ["expression", "initialInterval", "initialSubdivisions"],
  planReference: "8.4",
  tags: ["定积分", "黎曼和"],
  defaultConfig: integralAreaConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-integral",
    targetComponentId: integralAreaConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.integralAreaBoard,
    type: FUNCTION_ALGEBRA_COMMAND_TYPES.setSubdivisionCount,
    params: { count: 10 },
  }),
  configFields: [
    { path: "expression", label: "表达式", description: "函数表达式。", kind: "text" },
    { path: "initialSubdivisions", label: "细分数量", description: "黎曼和细分数。", kind: "number", min: 1, max: 24, step: 1 },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "积分板动作。", kind: "select", options: [
      { label: "设置细分", value: FUNCTION_ALGEBRA_COMMAND_TYPES.setSubdivisionCount },
    ] },
    { path: "params.count", label: "数量", description: "新的细分数量。", kind: "number", min: 1, max: 24, step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(IntegralAreaBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "表达式", value: config.expression },
      { label: "积分区间", value: `${config.initialInterval?.[0] ?? 0} ~ ${config.initialInterval?.[1] ?? 0}` },
      { label: "细分数量", value: String(config.initialSubdivisions ?? 0) },
    ];
  },
  executeCommand(command, config) {
    const count = Number((command.params as { count?: number }).count ?? config.initialSubdivisions ?? 0);
    if (command.type === FUNCTION_ALGEBRA_COMMAND_TYPES.setSubdivisionCount) {
      return success({ ...config, initialSubdivisions: count }, "细分数量已更新", "积分近似精度已经改变。");
    }
    return unknownCommand(config, "定积分探索板", String(command.type ?? ""));
  },
});

const dataPlotDefinition = createSimpleMathDefinition<DataPlotDemoConfig>({
  id: "data-plot-board",
  title: "统计图表面板",
  group: "统计数据",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.dataPlotBoard,
  description: "支持散点、折线、柱状和直方图切换。",
  focus: "图表类型与统计线",
  coverage: ["chartType", "series", "showMeanLine", "showTrendLine"],
  planReference: "9.1",
  tags: ["数据图", "统计"],
  defaultConfig: dataPlotConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-data-plot",
    targetComponentId: dataPlotConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.dataPlotBoard,
    type: "set_chart_type",
    params: { chartType: "line" },
  }),
  configFields: [
    { path: "chartType", label: "图表类型", description: "切换图表表现。", kind: "select", options: [
      { label: "散点图", value: "scatter" },
      { label: "折线图", value: "line" },
      { label: "柱状图", value: "bar" },
      { label: "直方图", value: "histogram" },
    ] },
    { path: "showMeanLine", label: "均值线", description: "切换均值线。", kind: "switch" },
    { path: "showTrendLine", label: "趋势线", description: "切换趋势线。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "统计图动作。", kind: "select", options: [
      { label: "切换图表类型", value: "set_chart_type" },
      { label: "高亮数据组", value: "highlight_series" },
    ] },
    { path: "params.chartType", label: "图表类型", description: "新的图表类型。", kind: "text" },
    { path: "params.seriesId", label: "数据组 ID", description: "需要高亮的数据组。", kind: "text" },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(DataPlotBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { seriesCount: config.series.length });
  },
  createSummary(config) {
    return [
      { label: "图表类型", value: config.chartType },
      { label: "数据组数", value: String(config.series.length) },
      { label: "趋势线", value: config.showTrendLine ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { chartType?: DataPlotDemoConfig["chartType"]; seriesId?: string };
    if (command.type === "set_chart_type") {
      return success(
        { ...config, chartType: params.chartType ?? config.chartType },
        "图表类型已切换",
        "统计图表已切换展示模式。",
      );
    }
    if (command.type === "highlight_series") {
      return success(
        { ...config, highlightedSeriesId: params.seriesId ?? null },
        "数据组已高亮",
        "目标数据组已被高亮标记。",
      );
    }
    return unknownCommand(config, "统计图表面板", String(command.type ?? ""));
  },
});

const distributionDefinition = createSimpleMathDefinition<DistributionDemoConfig>({
  id: "distribution-board",
  title: "分布分析面板",
  group: "统计数据",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.distributionBoard,
  description: "支持分箱调整、四分位展示和离群值可视化。",
  focus: "分布特征与分箱",
  coverage: ["data", "binCount", "showOutliers", "showQuartiles"],
  planReference: "9.2",
  tags: ["分布图", "四分位"],
  defaultConfig: distributionConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-distribution",
    targetComponentId: distributionConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.distributionBoard,
    type: "set_bin_count",
    params: { count: 10 },
  }),
  configFields: [
    { path: "binCount", label: "分箱数量", description: "直方图分箱数。", kind: "number", min: 3, max: 16, step: 1 },
    { path: "showOutliers", label: "显示离群值", description: "切换离群值。", kind: "switch" },
    { path: "showQuartiles", label: "显示四分位", description: "切换四分位线。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "分布图动作。", kind: "select", options: [
      { label: "设置分箱数", value: "set_bin_count" },
      { label: "切换离群值", value: "toggle_outliers" },
    ] },
    { path: "params.count", label: "数量", description: "新的分箱数量。", kind: "number", min: 3, max: 16, step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(DistributionBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "样本数量", value: String(config.data.length) },
      { label: "分箱数量", value: String(config.binCount) },
      { label: "离群值", value: config.showOutliers ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    const count = Number((command.params as { count?: number }).count ?? config.binCount);
    if (command.type === "set_bin_count") {
      return success({ ...config, binCount: count }, "分箱数量已更新", "分布图的分箱设置已经改变。");
    }
    if (command.type === "toggle_outliers") {
      return success({ ...config, showOutliers: !config.showOutliers }, "离群值显示已切换", "离群值展示状态已经更新。");
    }
    return unknownCommand(config, "分布分析面板", String(command.type ?? ""));
  },
});

const tableDefinition = createSimpleMathDefinition<TableDemoConfig>({
  id: "table-board",
  title: "数据表编辑面板",
  group: "统计数据",
  packageName: "@zhiqiran/function-algebra",
  componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.tableBoard,
  description: "支持单元格编辑、增删行和高亮单元格。",
  focus: "可编辑表格与数据承载",
  coverage: ["columns", "rows", "editable", "highlightedCell"],
  planReference: "9.3",
  tags: ["表格", "编辑"],
  defaultConfig: tableConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-table",
    targetComponentId: tableConfig.id,
    componentType: FUNCTION_ALGEBRA_COMPONENT_TYPES.tableBoard,
    type: "highlight_cell",
    params: { rowIndex: 0, columnId: "fx" },
  }),
  configFields: [
    { path: "editable", label: "允许编辑", description: "切换编辑能力。", kind: "switch" },
    { path: "showRowNumbers", label: "显示行号", description: "切换行号显示。", kind: "switch" },
    { path: "allowAddRow", label: "允许新增行", description: "切换新增行能力。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "表格动作。", kind: "select", options: [
      { label: "高亮单元格", value: "highlight_cell" },
      { label: "切换编辑态", value: "toggle_editable" },
    ] },
    { path: "params.rowIndex", label: "行索引", description: "目标行。", kind: "number", min: 0, max: 10, step: 1 },
    { path: "params.columnId", label: "列 ID", description: "目标列。", kind: "text" },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(TableBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { rowCount: config.rows.length });
  },
  createSummary(config) {
    return [
      { label: "列数", value: String(config.columns.length) },
      { label: "行数", value: String(config.rows.length) },
      { label: "编辑态", value: config.editable ? "可编辑" : "只读" },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { rowIndex?: number; columnId?: string };
    if (command.type === "highlight_cell") {
      return success(
        { ...config, highlightedCell: { rowIndex: Number(params.rowIndex ?? 0), columnId: String(params.columnId ?? "x") } },
        "单元格已高亮",
        "目标单元格已高亮展示。",
      );
    }
    if (command.type === "toggle_editable") {
      return success({ ...config, editable: !config.editable }, "编辑态已切换", "表格编辑状态已经更新。");
    }
    return unknownCommand(config, "数据表编辑面板", String(command.type ?? ""));
  },
});

const geometryBoardDefinition = createSimpleMathDefinition<GeometryBoardDemoConfig>({
  id: "geometry-board-lite",
  title: "几何画板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
  description: "综合展示点、线段与构造控制。",
  focus: "基础几何构造",
  coverage: ["elements", "showGrid", "allowConstruction", "allowDrag"],
  planReference: "7.1",
  tags: ["几何画板", "构造"],
  defaultConfig: geometryBoardConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-geo-board",
    targetComponentId: geometryBoardConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.geometryBoardLite,
    type: GEOMETRY_COMMAND_TYPES.addPoint,
    params: { id: "point-c", label: "C", x: 1, y: -2 },
  }),
  configFields: [
    { path: "showGrid", label: "显示网格", description: "切换背景网格。", kind: "switch" },
    { path: "showCoordinates", label: "显示坐标", description: "切换坐标展示。", kind: "switch" },
    { path: "allowConstruction", label: "允许构造", description: "切换构造能力。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "几何画板动作。", kind: "select", options: [
      { label: "新增点", value: GEOMETRY_COMMAND_TYPES.addPoint },
      { label: "高亮图形", value: GEOMETRY_COMMAND_TYPES.highlightShape },
      { label: "重置画板", value: GEOMETRY_COMMAND_TYPES.resetGeometryBoard },
    ] },
    { path: "params.id", label: "元素 ID", description: "新增元素或高亮目标。", kind: "text" },
    { path: "params.label", label: "标签", description: "新增点标签。", kind: "text" },
    { path: "params.x", label: "X", description: "目标 X 坐标。", kind: "number", step: 1 },
    { path: "params.y", label: "Y", description: "目标 Y 坐标。", kind: "number", step: 1 },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(GeometryBoardLite, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config, { elementCount: config.elements.length });
  },
  createSummary(config) {
    return [
      { label: "元素数量", value: String(config.elements.length) },
      { label: "显示网格", value: config.showGrid ? "开启" : "关闭" },
      { label: "允许构造", value: config.allowConstruction ? "是" : "否" },
    ];
  },
  executeCommand(command, config) {
    const params = command.params as { id?: string; label?: string; x?: number; y?: number; elementId?: string };
    if (command.type === GEOMETRY_COMMAND_TYPES.addPoint) {
      return success(
        {
          ...config,
          elements: [
            ...config.elements,
            {
              id: String(params.id ?? `point-${config.elements.length + 1}`),
              type: "point",
              label: String(params.label ?? "N"),
              position: { x: Number(params.x ?? 0), y: Number(params.y ?? 0) },
            },
          ],
        },
        "点已加入",
        "新的几何点已加入画板。",
      );
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.resetGeometryBoard) {
      return success(config, "几何画板已重置", "组件重新挂载以恢复默认状态。", true);
    }
    return success(config, "几何画板指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const pointSetDefinition = createSimpleMathDefinition<PointSetDemoConfig>({
  id: "point-set",
  title: "点集板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
  description: "显示点集、标签模式和坐标约束。",
  focus: "点位与坐标",
  coverage: ["points", "labelMode", "constraint"],
  planReference: "7.2",
  tags: ["点集", "坐标"],
  defaultConfig: pointSetConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-point-set",
    targetComponentId: pointSetConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.pointSet,
    type: GEOMETRY_COMMAND_TYPES.highlightPoint,
    params: { pointId: "p2" },
  }),
  configFields: [
    { path: "labelMode", label: "标签模式", description: "切换标签展示方式。", kind: "select", options: [
      { label: "仅名称", value: "name" },
      { label: "名称加坐标", value: "nameWithCoordinates" },
      { label: "仅坐标", value: "coordinates" },
    ] },
    { path: "showCoordinates", label: "显示坐标", description: "切换坐标显示。", kind: "switch" },
  ],
  commandFields: [
    { path: "type", label: "指令类型", description: "点集动作。", kind: "select", options: [
      { label: "高亮点", value: GEOMETRY_COMMAND_TYPES.highlightPoint },
      { label: "显示坐标", value: GEOMETRY_COMMAND_TYPES.showPointCoordinates },
      { label: "隐藏坐标", value: GEOMETRY_COMMAND_TYPES.hidePointCoordinates },
    ] },
    { path: "params.pointId", label: "点 ID", description: "目标点标识。", kind: "text" },
  ],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(PointSet, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "点数", value: String(config.points.length) },
      { label: "标签模式", value: config.labelMode },
      { label: "显示坐标", value: config.showCoordinates ? "是" : "否" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === GEOMETRY_COMMAND_TYPES.showPointCoordinates) {
      return success({ ...config, showCoordinates: true }, "坐标已显示", "点集坐标标签已显示。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.hidePointCoordinates) {
      return success({ ...config, showCoordinates: false }, "坐标已隐藏", "点集坐标标签已隐藏。");
    }
    return success(config, "点集指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const segmentAngleDefinition = createSimpleMathDefinition<SegmentAngleDemoConfig>({
  id: "segment-angle-board",
  title: "线段与角板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard,
  description: "观察角平分线、垂直和平行标记。",
  focus: "角度与线段关系",
  coverage: ["segments", "angles", "showBisector"],
  planReference: "7.3",
  tags: ["角度", "线段"],
  defaultConfig: segmentAngleConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-segment-angle",
    targetComponentId: segmentAngleConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.segmentAndAngleBoard,
    type: GEOMETRY_COMMAND_TYPES.drawBisector,
    params: {},
  }),
  configFields: [
    { path: "showLengths", label: "显示长度", description: "切换线段长度。", kind: "switch" },
    { path: "showAngleValues", label: "显示角度值", description: "切换角度标注。", kind: "switch" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "线段与角板动作。", kind: "select", options: [
    { label: "绘制角平分线", value: GEOMETRY_COMMAND_TYPES.drawBisector },
    { label: "绘制垂直标记", value: GEOMETRY_COMMAND_TYPES.drawPerpendicular },
    { label: "绘制平行标记", value: GEOMETRY_COMMAND_TYPES.drawParallel },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(SegmentAndAngleBoard, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "点数", value: String(config.points.length) },
      { label: "线段数", value: String(config.segments.length) },
      { label: "角数", value: String(config.angles.length) },
    ];
  },
  executeCommand(command, config) {
    if (command.type === GEOMETRY_COMMAND_TYPES.drawBisector) {
      return success({ ...config, showBisector: true }, "角平分线已显示", "角平分线辅助标记已经开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.drawPerpendicular) {
      return success({ ...config, showPerpendicularMarker: true }, "垂直标记已显示", "垂直辅助标记已经开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.drawParallel) {
      return success({ ...config, showParallelMarker: true }, "平行标记已显示", "平行辅助标记已经开启。");
    }
    return unknownCommand(config, "线段与角板", String(command.type ?? ""));
  },
});

const triangleDefinition = createSimpleMathDefinition<TriangleLabDemoConfig>({
  id: "triangle-lab",
  title: "三角形实验板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.triangleLab,
  description: "观察面积、周长以及中线、高、中心点的变化。",
  focus: "三角形特征",
  coverage: ["vertices", "showArea", "showCentroid"],
  planReference: "7.4",
  tags: ["三角形", "中心"],
  defaultConfig: triangleLabConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-triangle",
    targetComponentId: triangleLabConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.triangleLab,
    type: GEOMETRY_COMMAND_TYPES.showTriangleCenter,
    params: { center: "circumcenter" },
  }),
  configFields: [
    { path: "showArea", label: "显示面积", description: "切换面积。", kind: "switch" },
    { path: "showPerimeter", label: "显示周长", description: "切换周长。", kind: "switch" },
    { path: "showCentroid", label: "显示重心", description: "切换重心。", kind: "switch" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "三角形动作。", kind: "select", options: [
    { label: "显示中心", value: GEOMETRY_COMMAND_TYPES.showTriangleCenter },
    { label: "绘制高", value: GEOMETRY_COMMAND_TYPES.drawAltitude },
    { label: "绘制中线", value: GEOMETRY_COMMAND_TYPES.drawMedian },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(TriangleLab, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "显示面积", value: config.showArea ? "是" : "否" },
      { label: "显示周长", value: config.showPerimeter ? "是" : "否" },
      { label: "重心", value: config.showCentroid ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === GEOMETRY_COMMAND_TYPES.drawAltitude) {
      return success({ ...config, showAltitude: true }, "高已显示", "三角形高线已经开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.drawMedian) {
      return success({ ...config, showMedian: true }, "中线已显示", "三角形中线已经开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.showTriangleCenter) {
      return success(
        { ...config, showCentroid: false, showCircumcenter: true, showIncenter: false, showOrthocenter: false },
        "中心已切换",
        "当前展示切换为外心。",
      );
    }
    return unknownCommand(config, "三角形实验板", String(command.type ?? ""));
  },
});

const circleDefinition = createSimpleMathDefinition<CircleLabDemoConfig>({
  id: "circle-lab",
  title: "圆实验板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
  description: "展示半径、直径、弧、扇形和切线。",
  focus: "圆的组成元素",
  coverage: ["radius", "showArc", "showTangent"],
  planReference: "7.5",
  tags: ["圆", "弧"],
  defaultConfig: circleLabConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-circle",
    targetComponentId: circleLabConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.circleLab,
    type: GEOMETRY_COMMAND_TYPES.drawTangent,
    params: {},
  }),
  configFields: [
    { path: "radius", label: "半径", description: "圆半径。", kind: "number", min: 1, max: 8, step: 0.5 },
    { path: "showArc", label: "显示弧", description: "切换弧线。", kind: "switch" },
    { path: "showSector", label: "显示扇形", description: "切换扇形。", kind: "switch" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "圆实验板动作。", kind: "select", options: [
    { label: "设置半径", value: GEOMETRY_COMMAND_TYPES.setRadius },
    { label: "绘制切线", value: GEOMETRY_COMMAND_TYPES.drawTangent },
    { label: "高亮弧", value: GEOMETRY_COMMAND_TYPES.highlightArc },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(CircleLab, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "半径", value: String(config.radius) },
      { label: "弧线", value: config.showArc ? "开启" : "关闭" },
      { label: "切线", value: config.showTangent ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === GEOMETRY_COMMAND_TYPES.drawTangent) {
      return success({ ...config, showTangent: true }, "切线已显示", "圆的切线辅助展示已开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.highlightArc) {
      return success({ ...config, showArc: true, showSector: true }, "弧与扇形已显示", "圆弧相关区域已经高亮。");
    }
    return success(config, "圆实验板指令已执行", `已执行 ${String(command.type)}。`);
  },
});

const polygonDefinition = createSimpleMathDefinition<PolygonLabDemoConfig>({
  id: "polygon-lab",
  title: "多边形实验板",
  group: "几何实验",
  packageName: "@zhiqiran/geometry-lab",
  componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
  description: "观察内角、对角线、面积和规则化结果。",
  focus: "多边形结构",
  coverage: ["polygonType", "vertices", "showDiagonals"],
  planReference: "7.6",
  tags: ["多边形", "对角线"],
  defaultConfig: polygonLabConfig,
  defaultCommand: createCommandEnvelope({
    commandId: "cmd-polygon",
    targetComponentId: polygonLabConfig.id,
    componentType: GEOMETRY_COMPONENT_TYPES.polygonLab,
    type: GEOMETRY_COMMAND_TYPES.regularizePolygon,
    params: {},
  }),
  configFields: [
    { path: "polygonType", label: "多边形类型", description: "切换多边形类型。", kind: "select", options: [
      { label: "三角形", value: "triangle" },
      { label: "四边形", value: "quadrilateral" },
      { label: "五边形", value: "pentagon" },
      { label: "六边形", value: "hexagon" },
    ] },
    { path: "showDiagonals", label: "显示对角线", description: "切换对角线展示。", kind: "switch" },
    { path: "showArea", label: "显示面积", description: "切换面积展示。", kind: "switch" },
  ],
  commandFields: [{ path: "type", label: "指令类型", description: "多边形动作。", kind: "select", options: [
    { label: "规则化多边形", value: GEOMETRY_COMMAND_TYPES.regularizePolygon },
    { label: "显示对角线", value: GEOMETRY_COMMAND_TYPES.addDiagonals },
    { label: "显示面积分解", value: GEOMETRY_COMMAND_TYPES.showAreaDecomposition },
  ] }],
  commandTemplates: [],
  renderPreview(config, seed) {
    return createElement(PolygonLab, { ...config, key: `${config.id}-${seed}` });
  },
  createDescriptor(config) {
    return createLocalDescriptor(config.type, config);
  },
  createSummary(config) {
    return [
      { label: "多边形类型", value: config.polygonType },
      { label: "顶点数", value: String(config.vertices.length) },
      { label: "对角线", value: config.showDiagonals ? "开启" : "关闭" },
    ];
  },
  executeCommand(command, config) {
    if (command.type === GEOMETRY_COMMAND_TYPES.addDiagonals) {
      return success({ ...config, showDiagonals: true }, "对角线已显示", "多边形对角线展示已开启。");
    }
    if (command.type === GEOMETRY_COMMAND_TYPES.showAreaDecomposition) {
      return success({ ...config, showArea: true }, "面积展示已开启", "多边形面积分解已显示。");
    }
    return success(config, "多边形指令已执行", `已执行 ${String(command.type)}。`);
  },
});

export const MATH_LAB_COMPONENTS = [
  functionPlotterDefinition,
  parameterSliderDefinition,
  equationBalanceDefinition,
  algebraTilesDefinition,
  numberLineLiteDefinition,
  sequenceDefinition,
  derivativeDefinition,
  limitDefinition,
  monotonicityDefinition,
  integralAreaDefinition,
  dataPlotDefinition,
  distributionDefinition,
  tableDefinition,
  geometryBoardDefinition,
  pointSetDefinition,
  segmentAngleDefinition,
  triangleDefinition,
  circleDefinition,
  polygonDefinition,
] as const satisfies readonly LabComponentDefinition[];
