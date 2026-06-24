/**
 * formula-engine 运行时内部状态。
 */
export interface FormulaEngineInternalState {
  readonly parsedExpressionCount: number;
  readonly replacementCount: number;
}
