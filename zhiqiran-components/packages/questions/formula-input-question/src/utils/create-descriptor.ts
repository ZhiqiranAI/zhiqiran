import type { FormulaInputQuestionDescriptor, FormulaInputQuestionProps } from "../types/public-types";

export function createFormulaInputQuestionDescriptor(
  props: FormulaInputQuestionProps,
): FormulaInputQuestionDescriptor {
  return {
    expectedExpression: props.expectedExpression,
    equivalenceRuleCount: props.equivalenceRules.length,
    showStructureHint: props.showStructureHint,
    allowSymbolPalette: props.allowSymbolPalette,
  };
}
