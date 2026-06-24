import { FUNCTION_ALGEBRA_COMPONENT_TYPES } from "../constants/component-types";
import type { TeachingComponent } from "./teaching-component";
import type { AlgebraTilesBoardRenderProps, EquationBalanceBoardRenderProps, FunctionPlotterLiteRenderProps, NumberLineLiteRenderProps, ParameterSliderGroupRenderProps, SequenceVisualizerRenderProps } from "./function-algebra-render-props";
export interface FunctionPlotterLiteComponent extends TeachingComponent<FunctionPlotterLiteRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.functionPlotterLite;
}
export interface ParameterSliderGroupComponent extends TeachingComponent<ParameterSliderGroupRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.parameterSliderGroup;
}
export interface EquationBalanceBoardComponent extends TeachingComponent<EquationBalanceBoardRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.equationBalanceBoard;
}
export interface AlgebraTilesBoardComponent extends TeachingComponent<AlgebraTilesBoardRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.algebraTilesBoard;
}
export interface NumberLineLiteComponent extends TeachingComponent<NumberLineLiteRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.numberLineLite;
}
export interface SequenceVisualizerComponent extends TeachingComponent<SequenceVisualizerRenderProps> {
    readonly type: typeof FUNCTION_ALGEBRA_COMPONENT_TYPES.sequenceVisualizer;
}
export type FunctionAlgebraComponent = FunctionPlotterLiteComponent | ParameterSliderGroupComponent | EquationBalanceBoardComponent | AlgebraTilesBoardComponent | NumberLineLiteComponent | SequenceVisualizerComponent;
//# sourceMappingURL=function-algebra-components.d.ts.map