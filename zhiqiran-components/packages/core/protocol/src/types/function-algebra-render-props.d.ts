import type { AlgebraTileTerm, EquationTransformationStep, FunctionComparisonOverlay, FunctionDefinition, FunctionInteractivePoint, FunctionReferenceLine, FunctionShadedRegion, LinkedSliderBinding, NumberLineDraggablePoint, NumberLineElement, NumericRange, SequenceType, SliderDefinition } from "@zhiqiran/shared-types";
export interface FunctionPlotterLiteRenderProps {
    readonly functions: FunctionDefinition[];
    readonly xRange: NumericRange;
    readonly yRange: NumericRange;
    readonly showGrid: boolean;
    readonly showLegend: boolean;
    readonly showIntercepts: boolean;
    readonly showVertex: boolean;
    readonly showVertexCoordinates: boolean;
    readonly showAxisOfSymmetry: boolean;
    readonly showRoots: boolean;
    readonly showSamplePoints: boolean;
    readonly sampleDensity: number;
    readonly showDomainMask: boolean;
    readonly showRangeHint: boolean;
    readonly interactivePoints: FunctionInteractivePoint[];
    readonly linkedSliders: LinkedSliderBinding[];
    readonly highlightedFunctionIds?: string[];
    readonly tracedFunctionIds?: string[];
    readonly referenceLines?: FunctionReferenceLine[];
    readonly shadedRegions?: FunctionShadedRegion[];
    readonly comparison?: FunctionComparisonOverlay | null;
}
export interface ParameterSliderGroupRenderProps {
    readonly sliders: SliderDefinition[];
    readonly min: number;
    readonly max: number;
    readonly step: number;
    readonly defaultValue: number;
    readonly showValue: boolean;
    readonly formatValue: string;
    readonly layout: "horizontal" | "vertical";
    readonly bindTargets: string[];
}
export interface EquationBalanceBoardRenderProps {
    readonly leftExpression: string;
    readonly rightExpression: string;
    readonly showEqualsSign: boolean;
    readonly showTransformationHistory: boolean;
    readonly allowTermDrag: boolean;
    readonly allowStepValidation: boolean;
    readonly showSimplificationHints: boolean;
    readonly transformationHistory?: EquationTransformationStep[];
}
export interface AlgebraTilesBoardRenderProps {
    readonly terms: AlgebraTileTerm[];
    readonly tileTheme: string;
    readonly showLabels: boolean;
    readonly allowDrag: boolean;
    readonly snapToGrid: boolean;
    readonly showAreaValues: boolean;
}
export interface NumberLineLiteRenderProps {
    readonly range: NumericRange;
    readonly tickStep: number;
    readonly showTickLabels: boolean;
    readonly showArrows: boolean;
    readonly showZero: boolean;
    readonly elements: NumberLineElement[];
    readonly draggablePoints: NumberLineDraggablePoint[];
    readonly snapToInteger: boolean;
    readonly showIntervals: boolean;
    readonly showDirectionHint: boolean;
}
export interface SequenceVisualizerRenderProps {
    readonly sequenceType: SequenceType;
    readonly formula: string;
    readonly initialTerms: number[];
    readonly showBars: boolean;
    readonly showPoints: boolean;
    readonly showPartialSum: boolean;
    readonly showLimitHint: boolean;
    readonly maxTerms: number;
}
//# sourceMappingURL=function-algebra-render-props.d.ts.map