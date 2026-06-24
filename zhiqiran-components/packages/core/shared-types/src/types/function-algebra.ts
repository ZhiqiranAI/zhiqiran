import type { NumericRange, Point2D } from "./geometry";

/**
 * 函数线型。
 */
export type FunctionLineStyle = "solid" | "dashed" | "dotted";

/**
 * 函数定义。
 */
export interface FunctionDefinition {
  readonly id: string;
  readonly expr: string;
  readonly color: string;
  readonly lineWidth: number;
  readonly lineStyle: FunctionLineStyle;
  readonly visible: boolean;
  readonly label?: string;
}

/**
 * 函数交互点。
 */
export interface FunctionInteractivePoint {
  readonly id: string;
  readonly position: Point2D;
  readonly label?: string;
  readonly color?: string;
  readonly draggable?: boolean;
}

/**
 * 滑块与目标绑定关系。
 */
export interface LinkedSliderBinding {
  readonly sliderId: string;
  readonly targetId: string;
}

/**
 * 函数参考线类型。
 */
export type FunctionReferenceLineKind = "tangent" | "normal" | "secant";

/**
 * 函数参考线。
 */
export interface FunctionReferenceLine {
  readonly id: string;
  readonly functionId: string;
  readonly kind: FunctionReferenceLineKind;
  readonly atX?: number;
  readonly start?: Point2D;
  readonly end?: Point2D;
  readonly color?: string;
  readonly lineStyle?: FunctionLineStyle;
  readonly label?: string;
}

/**
 * 函数区域填充定义。
 */
export interface FunctionShadedRegion {
  readonly id: string;
  readonly functionId: string;
  readonly xRange: NumericRange;
  readonly against: "x-axis" | "function";
  readonly compareFunctionId?: string;
  readonly fillColor?: string;
  readonly opacity?: number;
  readonly label?: string;
}

/**
 * 函数比较模式。
 */
export type FunctionComparisonMode = "difference" | "intersection" | "dominance";

/**
 * 函数比较覆盖层。
 */
export interface FunctionComparisonOverlay {
  readonly id: string;
  readonly baseFunctionId: string;
  readonly compareFunctionId: string;
  readonly mode: FunctionComparisonMode;
  readonly xRange?: NumericRange;
  readonly label?: string;
  readonly color?: string;
}

/**
 * 滑块定义。
 */
export interface SliderDefinition {
  readonly id: string;
  readonly label: string;
  readonly value?: number;
  readonly locked?: boolean;
  readonly hint?: string;
}

/**
 * 方程变换步骤。
 */
export interface EquationTransformationStep {
  readonly id: string;
  readonly expression: string;
  readonly description?: string;
}

/**
 * 代数块项。
 */
export interface AlgebraTileTerm {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly widthUnits: number;
  readonly heightUnits: number;
  readonly x: number;
  readonly y: number;
  readonly color?: string;
  readonly groupId?: string;
}

/**
 * 数轴点。
 */
export interface NumberLinePoint {
  readonly id: string;
  readonly type: "point";
  readonly value: number;
  readonly label?: string;
  readonly color?: string;
  readonly endpointStyle?: "open" | "closed";
}

/**
 * 数轴区间。
 */
export interface NumberLineInterval {
  readonly id: string;
  readonly type: "interval";
  readonly range: NumericRange;
  readonly color?: string;
  readonly leftEndpointStyle?: "open" | "closed";
  readonly rightEndpointStyle?: "open" | "closed";
}

/**
 * 数轴元素。
 */
export type NumberLineElement = NumberLinePoint | NumberLineInterval;

/**
 * 可拖拽数轴点。
 */
export interface NumberLineDraggablePoint {
  readonly id: string;
  readonly value: number;
  readonly color?: string;
}

/**
 * 数列类型。
 */
export type SequenceType = "arithmetic" | "geometric" | "recursive" | "custom";

/**
 * 数据图表类型。
 */
export type DataPlotChartType = "scatter" | "line" | "bar" | "histogram";

/**
 * 数据点。
 */
export interface DataPoint {
  readonly x: number;
  readonly y: number;
  readonly label?: string;
}

/**
 * 数据序列。
 */
export interface DataSeries {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly points: DataPoint[];
}

/**
 * 分布对比序列。
 */
export interface DistributionComparisonSeries {
  readonly id: string;
  readonly label: string;
  readonly color: string;
  readonly values: number[];
}

/**
 * 表格单元格值。
 */
export type TableCellValue = string | number;

/**
 * 表格列定义。
 */
export interface TableColumnDefinition {
  readonly id: string;
  readonly label: string;
  readonly type?: "text" | "number";
  readonly readonly?: boolean;
  readonly width?: number;
}

/**
 * 表格行。
 */
export type TableBoardRow = Record<string, TableCellValue>;

/**
 * 高亮单元格。
 */
export interface TableHighlightCell {
  readonly rowIndex: number;
  readonly columnId: string;
}
