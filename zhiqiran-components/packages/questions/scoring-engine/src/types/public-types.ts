import type { ScoreResult } from "@zhiqiran/protocol";

import type { ExpressionNode } from "@zhiqiran/formula-engine";

export type QuestionErrorType =
  | "empty_answer"
  | "response_too_long"
  | "invalid_number"
  | "exact_mismatch"
  | "tolerance_exceeded"
  | "choice_unselected"
  | "choice_mismatch"
  | "multiple_choice_mismatch"
  | "max_selections_exceeded"
  | "drag_order_mismatch"
  | "equation_build_mismatch"
  | "fraction_build_mismatch"
  | "geometry_construction_mismatch"
  | "free_response_mismatch"
  | "stepwise_solution_mismatch"
  | "formula_parse_error"
  | "formula_not_equivalent"
  | "formula_structure_mismatch"
  | "number_line_mismatch"
  | "graph_plot_mismatch"
  | "attempts_exhausted";

export type QuestionHintLevel = "none" | "light" | "guided" | "reveal";

export interface FormulaStructureIssue {
  readonly kind:
    | "parse_error"
    | "node_kind_mismatch"
    | "operator_mismatch"
    | "literal_mismatch"
    | "missing_node";
  readonly message: string;
  readonly expected?: string;
  readonly actual?: string;
}

export interface FormulaComparisonResult {
  readonly isEquivalent: boolean;
  readonly normalizedExpected: string;
  readonly normalizedActual: string;
  readonly parsedExpected?: ExpressionNode;
  readonly parsedActual?: ExpressionNode;
  readonly errorType?: QuestionErrorType;
  readonly issues: readonly FormulaStructureIssue[];
  readonly hint?: string;
}

export interface ScoringEvaluationContext<TDefinition, TPayload> {
  readonly definition: TDefinition;
  readonly payload: TPayload;
  readonly attemptCount: number;
  readonly maxAttempts?: number;
}

export interface ExtendedScoreResult extends ScoreResult {
  readonly errorType?: QuestionErrorType;
  readonly hintLevel?: QuestionHintLevel;
}

export abstract class AbstractScoringStrategy<
  TDefinition = Record<string, unknown>,
  TPayload = Record<string, unknown>,
> {
  public abstract evaluate(
    input: ScoringEvaluationContext<TDefinition, TPayload>,
  ): Promise<ExtendedScoreResult>;
}
