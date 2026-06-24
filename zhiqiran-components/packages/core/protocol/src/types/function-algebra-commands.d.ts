import type { AlgebraTileTerm, FunctionComparisonMode, FunctionDefinition, NumericRange } from "@zhiqiran/shared-types";
import { FUNCTION_ALGEBRA_COMMAND_TYPES } from "../constants/command-types";
import type { TeachingCommand } from "./teaching-command";
export interface SetFunctionParams {
    readonly functions: FunctionDefinition[];
}
export interface UpdateFunctionExprParams {
    readonly functionId: string;
    readonly expr: string;
}
export interface SetFunctionStyleParams {
    readonly functionId: string;
    readonly color?: string;
    readonly lineWidth?: number;
    readonly lineStyle?: "solid" | "dashed" | "dotted";
    readonly visible?: boolean;
    readonly label?: string;
}
export interface FunctionTargetParams {
    readonly functionId: string;
}
export interface AddTangentParams {
    readonly referenceLineId: string;
    readonly functionId: string;
    readonly atX: number;
    readonly color?: string;
    readonly label?: string;
}
export interface AddNormalLineParams {
    readonly referenceLineId: string;
    readonly functionId: string;
    readonly atX: number;
    readonly color?: string;
    readonly label?: string;
}
export interface AddSecantLineParams {
    readonly referenceLineId: string;
    readonly functionId: string;
    readonly x1: number;
    readonly x2: number;
    readonly color?: string;
    readonly label?: string;
}
export interface ShadeRegionParams {
    readonly regionId: string;
    readonly functionId: string;
    readonly xRange: NumericRange;
    readonly against?: "x-axis" | "function";
    readonly compareFunctionId?: string;
    readonly fillColor?: string;
    readonly opacity?: number;
    readonly label?: string;
}
export interface CompareFunctionsParams {
    readonly comparisonId: string;
    readonly baseFunctionId: string;
    readonly compareFunctionId: string;
    readonly mode?: FunctionComparisonMode;
    readonly xRange?: NumericRange;
    readonly color?: string;
    readonly label?: string;
}
export interface SetSliderValueParams {
    readonly sliderId: string;
    readonly value: number;
}
export interface SliderTargetParams {
    readonly sliderId: string;
}
export interface ReplaceExpressionParams {
    readonly expression: string;
}
export interface AppendTransformationStepParams {
    readonly step: {
        readonly id: string;
        readonly expression: string;
        readonly description?: string;
    };
}
export interface TileParams {
    readonly tile: AlgebraTileTerm;
}
export interface RemoveTileParams {
    readonly tileId: string;
}
export interface MoveTileParams {
    readonly tileId: string;
    readonly x: number;
    readonly y: number;
}
export interface PointParams {
    readonly pointId: string;
    readonly value: number;
}
export interface SetIntervalParams {
    readonly intervalId: string;
    readonly range: NumericRange;
}
export interface SetSequenceFormulaParams {
    readonly formula: string;
}
export interface RevealNextTermParams {
    readonly count?: number;
}
export interface ShowPartialSumParams {
    readonly count: number;
}
export interface SetFunctionCommand extends TeachingCommand<SetFunctionParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.setFunction;
}
export interface UpdateFunctionExprCommand extends TeachingCommand<UpdateFunctionExprParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.updateFunctionExpr;
}
export interface SetFunctionStyleCommand extends TeachingCommand<SetFunctionStyleParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.setFunctionStyle;
}
export interface HighlightFunctionCommand extends TeachingCommand<FunctionTargetParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.highlightFunction;
}
export interface TraceFunctionCommand extends TeachingCommand<FunctionTargetParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.traceFunction;
}
export interface ShowVertexCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.showVertex;
}
export interface ShowAxisOfSymmetryCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.showAxisOfSymmetry;
}
export interface AddTangentCommand extends TeachingCommand<AddTangentParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.addTangent;
}
export interface AddNormalLineCommand extends TeachingCommand<AddNormalLineParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.addNormalLine;
}
export interface AddSecantLineCommand extends TeachingCommand<AddSecantLineParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.addSecantLine;
}
export interface ShadeRegionCommand extends TeachingCommand<ShadeRegionParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.shadeRegion;
}
export interface CompareFunctionsCommand extends TeachingCommand<CompareFunctionsParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.compareFunctions;
}
export interface ShowInterceptsCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.showIntercepts;
}
export interface ResetPlotCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetPlot;
}
export interface SetSliderValueCommand extends TeachingCommand<SetSliderValueParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.setSliderValue;
}
export interface LockSliderCommand extends TeachingCommand<SliderTargetParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.lockSlider;
}
export interface UnlockSliderCommand extends TeachingCommand<SliderTargetParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.unlockSlider;
}
export interface ResetSlidersCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetSliders;
}
export interface ReplaceLeftExpressionCommand extends TeachingCommand<ReplaceExpressionParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.replaceLeftExpression;
}
export interface ReplaceRightExpressionCommand extends TeachingCommand<ReplaceExpressionParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.replaceRightExpression;
}
export interface AppendTransformationStepCommand extends TeachingCommand<AppendTransformationStepParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.appendTransformationStep;
}
export interface ResetEquationBoardCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetEquationBoard;
}
export interface AddTileCommand extends TeachingCommand<TileParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.addTile;
}
export interface RemoveTileCommand extends TeachingCommand<RemoveTileParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.removeTile;
}
export interface MoveTileCommand extends TeachingCommand<MoveTileParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.moveTile;
}
export interface ResetTilesCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetTiles;
}
export interface AddPointCommand extends TeachingCommand<PointParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.addPoint;
}
export interface MovePointCommand extends TeachingCommand<PointParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.movePoint;
}
export interface SetIntervalCommand extends TeachingCommand<SetIntervalParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.setInterval;
}
export interface ResetNumberLineCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetNumberLine;
}
export interface SetSequenceFormulaCommand extends TeachingCommand<SetSequenceFormulaParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.setSequenceFormula;
}
export interface RevealNextTermCommand extends TeachingCommand<RevealNextTermParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.revealNextTerm;
}
export interface ShowPartialSumCommand extends TeachingCommand<ShowPartialSumParams> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.showPartialSum;
}
export interface ResetSequenceCommand extends TeachingCommand<Record<string, never>> {
    readonly type: typeof FUNCTION_ALGEBRA_COMMAND_TYPES.resetSequence;
}
export type FunctionAlgebraCommand = SetFunctionCommand | UpdateFunctionExprCommand | SetFunctionStyleCommand | HighlightFunctionCommand | TraceFunctionCommand | ShowVertexCommand | ShowAxisOfSymmetryCommand | AddTangentCommand | AddNormalLineCommand | AddSecantLineCommand | ShadeRegionCommand | CompareFunctionsCommand | ShowInterceptsCommand | ResetPlotCommand | SetSliderValueCommand | LockSliderCommand | UnlockSliderCommand | ResetSlidersCommand | ReplaceLeftExpressionCommand | ReplaceRightExpressionCommand | AppendTransformationStepCommand | ResetEquationBoardCommand | AddTileCommand | RemoveTileCommand | MoveTileCommand | ResetTilesCommand | AddPointCommand | MovePointCommand | SetIntervalCommand | ResetNumberLineCommand | SetSequenceFormulaCommand | RevealNextTermCommand | ShowPartialSumCommand | ResetSequenceCommand;
//# sourceMappingURL=function-algebra-commands.d.ts.map